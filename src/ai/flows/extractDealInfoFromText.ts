
'use server';
/**
 * @fileOverview Extracts structured deal information from a transcribed text string.
 * 
 * - extractDealInfoFromText - A function that handles the info extraction.
 */
import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { 
    ExtractDealInfoFromTextInputSchema,
    ExtractDealInfoFromTextOutputSchema,
    ExtractDealInfoFromTextInput,
    ExtractDealInfoFromTextOutput,
} from '@/lib/ai-types';


export async function extractDealInfoFromText(input: ExtractDealInfoFromTextInput): Promise<ExtractDealInfoFromTextOutput> {
  return extractDealInfoFromTextFlow(input);
}

const prompt = ai.definePrompt({
  name: 'extractDealInfoFromTextPrompt',
  input: { schema: ExtractDealInfoFromTextInputSchema },
  output: { schema: ExtractDealInfoFromTextOutputSchema },
  prompt: `You are an expert real estate assistant. Your task is to analyze the provided transcribed text from an agent and extract key details about a new lead or deal.

**Analysis Steps:**
1.  **Extract Contact Name:** Look for phrases like "for [Name]", "client is [Name]", "deal with [Name]".
2.  **Determine Deal Type:**
    *   If the text mentions "wants to buy", "looking for", "requirement", "budget", classify it as a 'buy' deal.
    *   If the text mentions "wants to sell", "has a property", "listing", "inventory", classify it as a 'sell' deal.
    *   If it's ambiguous, you can omit the field.
3.  **Extract Core Note:** This is the most important part. Consolidate all the important details into a single, coherent note. This includes:
    *   For **buy** deals: property requirements (e.g., "3BHK", "penthouse"), locations ("in Sector 54", "near Golf Course Road"), budget ("around 2 Cr"), and any other preferences.
    *   For **sell** deals: property details (e.g., "2BHK in DLF Park Place"), asking price ("approx 1.5 Cr"), current status ("rented out"), and any other relevant info.

**Crucial Output Rules:**
- Structure your response as a JSON object that strictly adheres to the provided schema.
- If a piece of information is not present, omit the key from the JSON object. Do not guess or make up data.
- Prioritize capturing the essence of the lead in the 'note' field.

**Input Text for Analysis:**
"{{{text}}}"
`,
});

const extractDealInfoFromTextFlow = ai.defineFlow(
  {
    name: 'extractDealInfoFromTextFlow',
    inputSchema: ExtractDealInfoFromTextInputSchema,
    outputSchema: ExtractDealInfoFromTextOutputSchema,
  },
  async (input) => {
    try {
      const {output} = await prompt(input);
      return output ?? {};
    } catch (error) {
      console.error("Error in extractDealInfoFromTextFlow:", error);
      return {};
    }
  }
);

    