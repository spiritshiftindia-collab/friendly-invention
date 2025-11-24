
'use server';
/**
 * @fileOverview Analyzes a document for signatures.
 *
 * - analyzeSignature - A function that handles the signature analysis.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { 
    AnalyzeSignatureInput,
    AnalyzeSignatureInputSchema,
    AnalyzeSignatureOutput,
    AnalyzeSignatureOutputSchema
} from '@/lib/ai-types';


export async function analyzeSignature(input: AnalyzeSignatureInput): Promise<AnalyzeSignatureOutput> {
  return analyzeSignatureFlow(input);
}

const prompt = ai.definePrompt({
  name: 'analyzeSignaturePrompt',

  input: { schema: AnalyzeSignatureInputSchema },
  output: { schema: AnalyzeSignatureOutputSchema },
  prompt: `You are an expert document analysis system specializing in legal real estate documents. Your task is to analyze the provided document (Allotment Letter, BBA, Sale Deed, etc.) and determine who has signed it.

**Party Information:**
*   **Primary Buyer:** {{{buyerName}}}
*   {{#if jointBuyerName}}**Joint Buyer:** {{{jointBuyerName}}}{{/if}}
*   **Developer/Seller:** Look for signatures under terms like "For [Developer Name]", "Authorized Signatory", "Seller", "Developer".

**Analysis Steps:**
1.  **Scan for All Signatures:** Thoroughly scan the entire document, especially the final pages, for any and all signature blocks or lines.
2.  **Identify Signer Names:** For each signature found, carefully read the text underneath or next to it to identify the name of the person or entity who signed. Add every name you find to the \`detectedSigners\` array.
3.  **Match Buyer Signature:** Check if the name '{{{buyerName}}}' appears under any signature line. Set \`buyerSigned\` to \`true\` if found, otherwise \`false\`.
4.  {{#if jointBuyerName}}**Match Joint Buyer Signature:** Check if the name '{{{jointBuyerName}}}' appears under any signature line. Set \`jointBuyerSigned\` to \`true\` if found, otherwise \`false\`.{{/if}}
5.  **Identify Developer Signature:** Look for a signature from the developer or an authorized representative. This is often designated by titles like "For [Company Name]", "Authorized Signatory", etc. Set \`developerSigned\` to \`true\` if you find one, otherwise \`false\`.

**Output:**
Return a single JSON object that strictly adheres to the provided output schema.

Document for analysis: {{media url=documentDataUri}}`,
});

const analyzeSignatureFlow = ai.defineFlow(
  {
    name: 'analyzeSignatureFlow',
    inputSchema: AnalyzeSignatureInputSchema,
    outputSchema: AnalyzeSignatureOutputSchema,
  },
  async (input) => {
    const { output } = await prompt(input);
    if (!output) {
      throw new Error("The AI model returned a null or invalid response. It may have been unable to process the signature document.");
    }
    return output;
  }
);
