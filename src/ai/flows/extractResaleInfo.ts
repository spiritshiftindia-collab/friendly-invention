
'use server';
/**
 * @fileOverview Extracts key information from a resale property agreement.
 * 
 * - extractResaleInfo - A function that handles the resale info extraction.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { toTitleCase } from '@/lib/utils';
import {
    ExtractResaleInfoInput,
    ExtractResaleInfoInputSchema,
    ExtractResaleInfoOutput,
    ExtractResaleInfoOutputSchema
} from '@/lib/ai-types';


export async function extractResaleInfo(input: ExtractResaleInfoInput): Promise<ExtractResaleInfoOutput> {
  return extractResaleInfoFlow(input);
}

const prompt = ai.definePrompt({
  name: 'extractResaleInfoPrompt',

  input: { schema: ExtractResaleInfoInputSchema },
  output: { schema: ExtractResaleInfoOutputSchema },
  prompt: `You are an expert real estate document analyst. Your task is to extract key details from the provided Resale Agreement or Sale Deed.

**CRITICAL INSTRUCTIONS:**

1.  **IDENTIFY PARTIES BY ROLE (MANDATORY):** You MUST find the sections that explicitly define the parties involved. Look for capitalized labels like "SELLER" / "VENDOR" (First Party) and "BUYER" / "PURCHASER" (Second Party). Do not confuse them.

2.  **Extract Seller Details:**
    -   Locate the paragraph describing the **'SELLER'** or **'VENDOR'**.
    -   Extract the primary seller's full name into the \`sellerName\` field.
    -   If names are joined by '&' or 'and', the name **before** the separator is the primary seller ('sellerName'). The name **after** is the joint seller ('jointSellerName').
    -   For example, in "MRS. SWATI MALIK & MR. AMIT MALIK", 'MRS. SWATI MALIK' is \`sellerName\` and 'MR. AMIT MALIK' is \`jointSellerName\`.

3.  **Extract Buyer Details:**
    -   Locate the paragraph describing the **'BUYER'** or **'PURCHASER'**.
    -   Follow the same logic as for the seller to identify the primary ('newBuyerName') and joint ('newJointBuyerName') buyers.
    -   For example, in "Mr. Anil Agarwal & Mr. Satish Agrawal", 'Mr. Anil Agarwal' is \`newBuyerName\` and 'Mr. Satish Agrawal' is \`newJointBuyerName\`.

4.  **Property Details:** Locate the description of the property and extract the Project/Society Name and the specific Flat/Unit Number.

5.  **Financials (VERY IMPORTANT):** Find the total sale consideration. This is the amount the buyer agrees to pay the **SELLER**. It is often labeled "Sale Consideration" or "Total Consideration". Extract only the numeric value for the \`resalePrice\` field. This price is the premium paid to the seller, not the total property cost.

6.  **Dates:** Find the execution date of the agreement. Format it as YYYY-MM-DD.

7.  **NOC Clause:** Scan the document for any mention of a "No Objection Certificate" or "NOC". If found, set 'hasNocClause' to true.

Return a single JSON object strictly adhering to the output schema.

Document for analysis: {{media url=documentDataUri contentType=contentType}}`,
});

const defaultOutput: ExtractResaleInfoOutput = {};

const extractResaleInfoFlow = ai.defineFlow(
  {
    name: 'extractResaleInfoFlow',
    inputSchema: ExtractResaleInfoInputSchema,
    outputSchema: ExtractResaleInfoOutputSchema,
  },
  async (input) => {
    const { output } = await prompt(input);
    if (!output) {
        throw new Error("The AI model returned a null or invalid response. It may have been unable to process the resale document.");
    }
    
    // The AI might return names in all caps, so we'll title-case them for better readability.
    if (output?.newBuyerName) output.newBuyerName = toTitleCase(output.newBuyerName);
    if (output?.newJointBuyerName) output.newJointBuyerName = toTitleCase(output.newJointBuyerName);
    if (output?.sellerName) output.sellerName = toTitleCase(output.sellerName);
    if (output?.jointSellerName) output.jointSellerName = toTitleCase(output.jointSellerName);
    if (output?.projectName) output.projectName = toTitleCase(output.projectName);
    
    return output;
  }
);
