
'use server';
/**
 * @fileOverview Extracts key information from a property sale agreement (primary or resale).
 * 
 * - extractAgreementInfo - A function that handles the agreement info extraction.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { toTitleCase } from '@/lib/utils';
import {
    ExtractAgreementInfoInput,
    ExtractAgreementInfoInputSchema,
    ExtractAgreementInfoOutput,
    ExtractAgreementInfoOutputSchema
} from '@/lib/ai-types';


export async function extractAgreementInfo(input: ExtractAgreementInfoInput): Promise<ExtractAgreementInfoOutput> {
  return extractAgreementInfoFlow(input);
}

const prompt = ai.definePrompt({
  name: 'extractAgreementInfoPrompt',
  input: { schema: ExtractAgreementInfoInputSchema },
  output: { schema: ExtractAgreementInfoOutputSchema },
  prompt: `You are an expert real estate document analyst. Your task is to extract key details from the provided Agreement to Sell. This could be a primary sale from a developer or a resale between individuals.

**CRITICAL INSTRUCTIONS:**

1.  **IDENTIFY PARTIES BY ROLE (MANDATORY):** You MUST find the sections that explicitly define the parties involved.
    *   Look for capitalized labels like "VENDOR" / "SELLER" (First Party). This is the person or company selling the unit.
    *   Look for capitalized labels like "VENDEE" / "PURCHASER" / "BUYER" (Second Party). This is the person or company buying the unit.
    *   Do not confuse them.

2.  **Extract Seller Details:**
    *   Locate the paragraph describing the **'VENDOR'** or **'SELLER'**.
    *   Extract the primary seller's full name into the \`sellerName\` field. This could be a company name or an individual's name.
    *   If names are joined by '&' or 'and', the name **before** the separator is the primary seller ('sellerName'). The name **after** is the joint seller ('jointSellerName').
    *   For example, in "MRS. SWATI MALIK & MR. AMIT MALIK", 'MRS. SWATI MALIK' is \`sellerName\` and 'MR. AMIT MALIK' is \`jointSellerName\`.

3.  **Extract Buyer Details:**
    *   Locate the paragraph describing the **'VENDEE'**, **'PURCHASER'**, or **'BUYER'**.
    *   Follow the same logic as for the seller to identify the primary ('buyerName') and joint ('jointBuyerName') buyers.

4.  **Property Details:** Locate the description of the property and extract the Project/Society Name and the specific Flat/Unit Number.

5.  **Financials (VERY IMPORTANT):** Find the total sale consideration. This is the amount the buyer agrees to pay the seller. It is often labeled "Sale Consideration" or "Total Consideration". Extract only the numeric value for the \`totalConsideration\` field.

6.  **Dates:** Find the execution date of the agreement (the date it was signed). Format it as YYYY-MM-DD.

Return a single JSON object strictly adhering to the output schema. If a joint buyer or joint seller is not found, DO NOT include the 'jointBuyerName' or 'jointSellerName' keys in the output.

Document for analysis: {{media url=pdfDataUri}}`,
});

const defaultOutput: ExtractAgreementInfoOutput = {};

const extractAgreementInfoFlow = ai.defineFlow(
  {
    name: 'extractAgreementInfoFlow',
    inputSchema: ExtractAgreementInfoInputSchema,
    outputSchema: ExtractAgreementInfoOutputSchema,
  },
  async (input) => {
    const { output } = await prompt(input);
    if (!output) {
        throw new Error("The AI model returned a null or invalid response. It may have been unable to process the agreement document.");
    }
    
    // The AI might return names in all caps, so we'll title-case them for better readability.
    if (output?.buyerName) output.buyerName = toTitleCase(output.buyerName);
    if (output?.jointBuyerName) output.jointBuyerName = toTitleCase(output.jointBuyerName);
    if (output?.sellerName) output.sellerName = toTitleCase(output.sellerName);
    if (output?.jointSellerName) output.jointSellerName = toTitleCase(output.jointSellerName);
    if (output?.projectName) output.projectName = toTitleCase(output.projectName);
    
    // Ensure that nullish values are returned as undefined so they don't overwrite form defaults
    return {
        ...output,
        jointBuyerName: output.jointBuyerName || undefined,
        jointSellerName: output.jointSellerName || undefined,
    };
  }
);
