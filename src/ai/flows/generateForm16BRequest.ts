
'use server';
/**
 * @fileOverview Generates a request letter for Form 16B.
 *
 * - generateForm16BRequest - A function that handles the letter generation.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import {
    GenerateForm16BRequestInput,
    GenerateForm16BRequestInputSchema,
    GenerateForm16BRequestOutput,
    GenerateForm16BRequestOutputSchema
} from '@/lib/ai-types';


export async function generateForm16BRequest(input: GenerateForm16BRequestInput): Promise<GenerateForm16BRequestOutput> {
  return generateForm16BRequestFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateForm16BRequestPrompt',
  input: { schema: GenerateForm16BRequestInputSchema },
  output: { schema: GenerateForm16BRequestOutputSchema },
  prompt: `You are an assistant for a real estate company. Your task is to generate a formal letter for property buyers to request Form 16B from the seller/developer after paying TDS.

The letter should be polite, clear, and contain all necessary details for the developer to identify the transaction and issue the certificate.

**Letter Details:**
- Buyer Name: {{{buyerName}}}
- Buyer PAN: {{{buyerPan}}}
{{#if jointBuyerName}}
- Joint Buyer Name: {{{jointBuyerName}}}
- Joint Buyer PAN: {{{jointBuyerPan}}}
{{/if}}
- Seller/Developer Name: {{{sellerName}}}
- Seller/Developer PAN: {{{sellerPan}}}
- Project: {{{projectName}}}, Unit: {{{unitNumber}}}
- Date of Payment: {{{paymentDate}}}
- Gross Amount Paid: {{{grossAmount}}}
- TDS Amount Deposited: {{{tdsAmount}}}

**Instructions:**
- Generate the letter text.
- Start with a clear subject line like "Request for Form 16B".
- Address it to the seller.
- State the purpose of the letter clearly.
- Include all the details provided above in the body of the letter, making sure to list both buyers if a joint buyer is present.
- Conclude by requesting the seller to provide the Form 16B certificate at their earliest convenience.
- End with "Sincerely," followed by the buyer's name (and joint buyer's name if applicable).

Structure the output as a single string in the 'requestLetter' field.
`,
});

const generateForm16BRequestFlow = ai.defineFlow(
  {
    name: 'generateForm16BRequestFlow',
    inputSchema: GenerateForm16BRequestInputSchema,
    outputSchema: GenerateForm16BRequestOutputSchema,
  },
  async (input) => {
    const {output} = await prompt(input);
    if (!output?.requestLetter) {
        throw new Error("The AI model failed to generate the letter text.");
    }
    return output;
  }
);
