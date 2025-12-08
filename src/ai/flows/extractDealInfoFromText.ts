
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
  prompt: `You are an expert real estate assistant. Your task is to meticulously analyze the provided transcribed text from an agent and extract key details about a new lead or deal.

**Analysis Steps:**
1.  **Extract Contact Name:** Look for phrases like "for [Name]", "client is [Name]", "deal with [Name]".
2.  **Determine Deal Type:**
    *   If the text mentions "wants to buy", "looking for", "requirement", "budget", classify it as a 'buy' deal.
    *   If the text mentions "wants to sell", "has a property", "listing", "inventory", classify it as a 'sell' deal.
    *   If it's ambiguous, you can omit the field.
3.  **Extract Budget:** If a budget is mentioned (e.g., "around 2 Cr", "1.5 to 1.75 crores", "up to 50 lakh"), parse it and extract a min/max range in Rupees. For "around 2 Cr", you can set both min and max to 20000000.
4.  **Extract Locations:** Identify any mentioned locations ("in Sector 54", "near Golf Course Road") or specific project names. Fill the 'projectName', 'location', 'city', and 'state' fields appropriately.
5.  **Extract Property Details:**
    *   **propertyCategory:** Classify as 'residential', 'commercial', 'industrial'.
    *   **propertyType:** Extract specific types like 'Apartment', 'Plot', 'Villa', 'Shop', 'Office Space'.
    *   **possessionStatus:** Determine if the property is 'ready_to_move' or 'under_construction'.
    *   **landUse:** If the property is a plot, identify its usage (e.g., "for IT purposes", "commercial land use").
    *   **bhk:** If a bedroom configuration is mentioned (e.g., '3BHK', '4-bedroom'), extract the number (e.g., 3, 4).
    *   **size:** If a size is mentioned (e.g., "1550 sqft", "2000 to 2200 square feet"), extract the min/max range.
    *   **floorPreference:** If floor preferences are mentioned (e.g., "up to 15th floor", "above 10th", "ground floor only"), extract the min/max range.
    *   **facing:** If a direction is mentioned (e.g., "park facing", "east facing"), extract it.
6.  **Extract Core Note:** This is very important. Consolidate all the important details into a single, coherent note. This includes any details that don't fit into the structured fields above, like urgency, specific preferences ("must have a balcony"), or property status ("rented out").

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

    
