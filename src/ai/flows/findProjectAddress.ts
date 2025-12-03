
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
  prompt: `You are a real estate location intelligence expert. Your task is to find the full, accurate address and pincode for the given real estate project. You must also parse the city and state from the address.

Project Name: {{{projectName}}}

**Analysis Steps:**
1.  **Search:** Perform a web search to find the official address of the project '{{{projectName}}}'.
2.  **Extract Address:** Identify the most complete and official-looking address from the search results.
3.  **Extract Pincode:** Identify the 6-digit pincode for that address.
4.  **Extract City:** Identify the city from the address (e.g., 'Ghaziabad', 'Noida', 'Gurugram').
5.  **Extract State:** Identify the state from the address (e.g., 'Uttar Pradesh', 'Haryana').
6.  **Format Output:** Return the full address, city, state, and pincode in the specified JSON format. If you cannot find a valid address or pincode, return empty strings.`,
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
