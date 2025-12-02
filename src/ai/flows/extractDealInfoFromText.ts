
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
3.  **Extract Budget:** If a budget is mentioned (e.g., "around 2 Cr", "1.5 to 1.75 crores", "up to 50 lakh"), parse it and extract a min/max range in Ruppes.
4.  **Extract Locations/Projects:** Identify any mentioned locations ("in Sector 54", "near Golf Course Road") or specific project names. Add them to the 'locations' array.
5.  **Extract Configuration:** Identify property configurations like "3BHK", "penthouse", "plot", "shop". Add them to the 'configuration' array.
6.  **Extract Core Note:** This is the most important part. Consolidate all the important details into a single, coherent note. This includes any details that don't fit into the structured fields above, like urgency, specific preferences ("must have a balcony"), or property status ("rented out").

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

    
