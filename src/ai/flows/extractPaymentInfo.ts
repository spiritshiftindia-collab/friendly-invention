
'use server';
/**
 * @fileOverview Extracts payment information from a receipt image or PDF.
 * 
 * - extractPaymentInfo - A function that handles payment info extraction.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import {
    ExtractPaymentInfoInput,
    ExtractPaymentInfoInputSchema,
    ExtractPaymentInfoOutput,
    ExtractPaymentInfoOutputSchema
} from '@/lib/ai-types';


export async function extractPaymentInfo(input: ExtractPaymentInfoInput): Promise<ExtractPaymentInfoOutput> {
  return extractPaymentInfoFlow(input);
}

const prompt = ai.definePrompt({
  name: 'extractPaymentInfoPrompt',

  input: { schema: ExtractPaymentInfoInputSchema },
  output: { schema: ExtractPaymentInfoOutputSchema },
  prompt: `You are an expert OCR and data extraction specialist for Indian financial documents. Your task is to analyze the provided payment document (cheque, bank transfer receipt, NEFT/RTGS/IMPS advice) and extract key information with extremely high accuracy.

**CRITICAL ANALYSIS STEPS - FOLLOW THESE EXACTLY:**

1.  **DATE FORMAT IS ALWAYS DD/MM/YYYY (MANDATORY):** All dates in the source document MUST be interpreted as Day/Month/Year. For example, '06/09/24' is ALWAYS 6th September 2024. '09/06/24' is ALWAYS 9th June 2024. There are no exceptions to this rule. Format the final date as YYYY-MM-DD.

2.  **Identify Payer and Payee:**
    *   **Payer/Remitter:** The person or entity SENDING the money. Look for labels like "From Account", "Sender Name", "Payer Name", "Remitter Name".
    *   **Payee/Beneficiary:** The person or entity RECEIVING the money. Look for labels like "To Account", "Beneficiary Name", "Payee Name".

3.  **Extract Payment Amount:**
    *   Locate the transaction amount. Look for labels like "Amount", "Transaction Amount".
    *   Extract the numeric value only. For example, "Rs. 5,00,000.00" becomes \`500000\`.

4.  **Determine Payment Mode:**
    *   Scan the entire document for keywords indicating the payment method.
    *   Look for "Cheque", "UPI", "RTGS", "NEFT", "IMPS".
    *   If no specific mode is found but it's a bank transfer, use "Bank Transfer".

5.  **Extract Key Reference Number (referenceNumber):**
    *   This is the MOST IMPORTANT reference number on the receipt. Your priority is to find the **UTR number** (Unique Transaction Reference). It is often a long alphanumeric string.
    *   If no UTR is present, look for a "Cheque Number", "Transaction ID", or "Reference No.".
    *   Extract only this single, most important reference number into the \`referenceNumber\` field.

**Crucial Output Rules:**
- Structure your response as a single JSON object that strictly adheres to the provided schema.
- If a piece of information is not present on the document, omit that key from the JSON object.
- Prioritize accuracy. Double-check all extracted values.

Document for processing: {{media url=documentDataUri}}`,
});

const defaultOutput: ExtractPaymentInfoOutput = {};

const extractPaymentInfoFlow = ai.defineFlow(
  {
    name: 'extractPaymentInfoFlow',
    inputSchema: ExtractPaymentInfoInputSchema,
    outputSchema: ExtractPaymentInfoOutputSchema,
  },
  async (input) => {
    const {output} = await prompt(input);
    if (!output) {
        throw new Error("The AI model returned a null or invalid response. It may have been unable to process the payment document.");
    }
    return output;
  }
);
