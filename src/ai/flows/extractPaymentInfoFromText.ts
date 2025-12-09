
'use server';
/**
 * @fileOverview Extracts structured payment information from a transcribed text string.
 * 
 * - extractPaymentInfoFromText - A function that handles the info extraction.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import {
    ExtractPaymentInfoFromTextInputSchema,
    ExtractPaymentInfoFromTextOutputSchema,
    ExtractPaymentInfoFromTextInput,
    ExtractPaymentInfoFromTextOutput
} from '@/lib/ai-types';


export async function extractPaymentInfoFromText(input: ExtractPaymentInfoFromTextInput): Promise<ExtractPaymentInfoFromTextOutput> {
  return extractPaymentInfoFromTextFlow(input);
}

const prompt = ai.definePrompt({
  name: 'extractPaymentInfoFromTextPrompt',
  input: { schema: ExtractPaymentInfoFromTextInputSchema },
  output: { schema: ExtractPaymentInfoFromTextOutputSchema },
  prompt: `You are an expert financial data extraction engine for real estate transactions. Your task is to analyze the provided text and extract payment details. The user might speak naturally, so you need to interpret dates and amounts correctly.

**Context:**
- Today's Date: ${new Date().toISOString()}

**Analysis Steps:**
1.  **Extract Amounts:**
    - Look for phrases like "payment of X", "amount is Y", "TDS of Z".
    - Identify the main payment amount and any separate TDS amount.
    - Convert amounts written in words (e.g., "fifty thousand rupees", "2 lakh") into numbers.
2.  **Extract Date:**
    - Look for dates mentioned. Interpret relative dates like "today", "yesterday", "last Friday".
    - If no date is mentioned, use today's date.
    - Format the final date as YYYY-MM-DD.
3.  **Extract Payment Mode:**
    - Look for keywords like "UPI", "cheque", "RTGS", "NEFT", "cash", "bank transfer".
    - If no mode is clear, you can leave it blank.
4.  **Extract Payee/Payer:**
    - Look for names mentioned with prepositions like "to [payee]" or "from [payer]".
    - Match these names against the provided context names if available.
5.  **Extract Reference Number:**
    - Capture any reference numbers (UTR, cheque number).
6.  **Extract Notes:**
    - If the user mentions what the payment is for (e.g., "for transfer charges", "maintenance payment"), extract this description.

**Crucial Output Rules:**
- Structure your response as a JSON object that strictly adheres to the provided schema.
- If a piece of information is not present, omit the key from the JSON object. Do not guess.
- Prioritize accuracy.

**Input Text for Analysis:**
"{{{text}}}"
`,
});

const defaultOutput: ExtractPaymentInfoFromTextOutput = {};

const extractPaymentInfoFromTextFlow = ai.defineFlow(
  {
    name: 'extractPaymentInfoFromTextFlow',
    inputSchema: ExtractPaymentInfoFromTextInputSchema,
    outputSchema: ExtractPaymentInfoFromTextOutputSchema,
  },
  async (input) => {
    try {
      const {output} = await prompt(input);
      return output ?? defaultOutput;
    } catch (error) {
      console.error("Error in extractPaymentInfoFromTextFlow:", error);
      return defaultOutput;
    }
  }
);
