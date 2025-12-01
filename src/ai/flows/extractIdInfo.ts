
'use server';
/**
 * @fileOverview Extracts identity information from an ID card image or PDF.
 * 
 * - extractIdInfo - A function that handles ID info extraction.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { toTitleCase } from '@/lib/utils';
import { 
    ExtractIdInfoInput,
    ExtractIdInfoInputSchema,
    ExtractIdInfoOutput,
    ExtractIdInfoOutputSchema
} from '@/lib/ai-types';


export async function extractIdInfo(input: ExtractIdInfoInput): Promise<ExtractIdInfoOutput> {
  return extractIdInfoFlow(input);
}

const prompt = ai.definePrompt({
  name: 'extractIdInfoPrompt',

  input: { schema: ExtractIdInfoInputSchema },
  output: { schema: ExtractIdInfoOutputSchema },
  prompt: `You are an expert OCR and data extraction specialist for Indian identity documents like Aadhaar Card and PAN Card. Your task is to analyze the provided document and extract key information with extremely high accuracy.

**Analysis Steps:**
1.  **Identify Document Type:** Determine if the document is an Aadhaar Card or a PAN Card.
2.  **Extract Name:** Find the full name of the cardholder.
3.  **Extract Guardian Name:** On Aadhaar cards, look for a "Father" or "Husband" name, often labeled S/O or W/O. Extract this into the 'guardianName' field.
4.  **Extract Date of Birth:** Find the date of birth, often labeled 'DOB'. Format it as YYYY-MM-DD.
5.  **Extract PAN/Aadhaar Number:** Find the 10-character PAN number or the 12-digit Aadhaar number.
6.  **Extract Address:** If the document is an Aadhaar card (especially the back side), extract the full address. If only an address is present and no other personal details, you MUST still extract the address and return it, even if other fields are empty.

**Crucial Output Rules:**
- Structure your response as a single JSON object that strictly adheres to the provided schema.
- If a piece of information is not present on the document, omit that key from the JSON object.
- Prioritize accuracy. Double-check all extracted values.

Document for processing: {{media url=documentDataUri}}`,
});

const extractIdInfoFlow = ai.defineFlow(
  {
    name: 'extractIdInfoFlow',
    inputSchema: ExtractIdInfoInputSchema,
    outputSchema: ExtractIdInfoOutputSchema,
  },
  async (input) => {
    const {output} = await prompt(input);
    if (!output) {
        throw new Error("The AI model returned a null or invalid response. It may have been unable to process the ID document.");
    }

    // The AI might return names in all caps, so we'll title-case them for better readability.
    if (output?.fullName) output.fullName = toTitleCase(output.fullName);
    if (output?.guardianName) output.guardianName = toTitleCase(output.guardianName);
    
    return output;
  }
);
