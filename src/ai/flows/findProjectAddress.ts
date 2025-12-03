
'use server';
/**
 * @fileOverview A flow that finds a project's address using web search.
 * 
 * - findProjectAddress - A function that searches for a project's address.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { 
    FindProjectAddressInputSchema, 
    FindProjectAddressOutputSchema,
    type FindProjectAddressInput,
    type FindProjectAddressOutput,
} from '@/lib/ai-types';


export async function findProjectAddress(input: FindProjectAddressInput): Promise<FindProjectAddressOutput> {
  return findProjectAddressFlow(input);
}

const prompt = ai.definePrompt({
  name: 'findProjectAddressPrompt',
  input: { schema: FindProjectAddressInputSchema },
  output: { schema: FindProjectAddressOutputSchema },
  prompt: `You are a real estate location intelligence expert. Your task is to find the full, accurate address, city, and state for the given real estate project name or partial address.

Project Name / Location Query: {{{projectName}}}

**Analysis Steps:**
1.  **Search:** Perform a web search to find the official address of the location '{{{projectName}}}'.
2.  **Extract Address:** Identify the most complete and official-looking address from the search results. This should include the sector or local area.
3.  **Extract City:** Identify the city from the address (e.g., 'Ghaziabad', 'Noida', 'Gurugram').
4.  **Extract State:** Identify the state from the address (e.g., 'Uttar Pradesh', 'Haryana').
5.  **Format Output:** Return the full address, city, and state in the specified JSON format. If you cannot find a valid city or state, return empty strings for those fields.`,
});

const findProjectAddressFlow = ai.defineFlow(
  {
    name: 'findProjectAddressFlow',
    inputSchema: FindProjectAddressInputSchema,
    outputSchema: FindProjectAddressOutputSchema,
  },
  async (input) => {
    const { output } = await prompt(input);
    if (!output) {
      throw new Error("The AI model returned a null or invalid response. It may have been unable to find the project address.");
    }
    return output;
  }
);
