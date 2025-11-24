
'use server';
/**
 * @fileOverview Extracts structured booking information from a transcribed text string.
 * 
 * - extractBookingInfoFromText - A function that handles the info extraction.
 */
import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { ExtractBookingInfoOutputTextSchema } from '@/lib/ai-types';

const ExtractBookingInfoFromTextInputSchema = z.object({
  text: z.string().describe("The transcribed text from the user's voice command regarding a new booking."),
});
export type ExtractBookingInfoFromTextInput = z.infer<typeof ExtractBookingInfoFromTextInputSchema>;

export async function extractBookingInfoFromText(input: ExtractBookingInfoFromTextInput): Promise<z.infer<typeof ExtractBookingInfoOutputTextSchema>> {
  return extractBookingInfoFromTextFlow(input);
}

const prompt = ai.definePrompt({
  name: 'extractBookingInfoFromTextPrompt',
  input: { schema: ExtractBookingInfoFromTextInputSchema },
  output: { schema: ExtractBookingInfoOutputTextSchema },
  prompt: `You are an expert real estate data entry assistant. Your task is to analyze the provided transcribed text and extract booking details. The user might speak naturally, so you need to interpret names, projects, and unit numbers correctly.

**Context:**
- Today's Date: ${new Date().toISOString()}

**Analysis Steps:**
1.  **Extract Buyer Name:** Look for phrases like "for [Buyer Name]", "buyer is [Buyer Name]".
2.  **Extract Project Name:** Identify the project name, often following keywords like "in project [Project Name]", "at [Project Name]".
3.  **Extract Unit Number:** Find the unit number, often mentioned as "unit [Unit Number]", "apartment number [Unit Number]".
4.  **Extract Booking Date:** If a date is mentioned (e.g., "booking was on last Friday", "date is January 15th"), parse it into YYYY-MM-DD format. If no date is mentioned, use today's date.
5.  **Extract Financials:** If any amounts are mentioned (e.g., "price is 50 lakh", "cost is 1.2 crore"), extract them into the appropriate financial fields.

**Crucial Output Rules:**
- Structure your response as a JSON object that strictly adheres to the provided schema.
- If a piece of information is not present, omit the key from the JSON object. Do not guess or make up data.
- Prioritize accuracy.

**Input Text for Analysis:**
"{{{text}}}"
`,
});

const defaultOutput: z.infer<typeof ExtractBookingInfoOutputTextSchema> = {};

const extractBookingInfoFromTextFlow = ai.defineFlow(
  {
    name: 'extractBookingInfoFromTextFlow',
    inputSchema: ExtractBookingInfoFromTextInputSchema,
    outputSchema: ExtractBookingInfoOutputTextSchema,
  },
  async (input) => {
    try {
      const {output} = await prompt(input);
      return output ?? defaultOutput;
    } catch (error) {
      console.error("Error in extractBookingInfoFromTextFlow:", error);
      return defaultOutput;
    }
  }
);
