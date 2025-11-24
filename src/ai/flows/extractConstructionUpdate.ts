
'use server';
/**
 * @fileOverview Extracts construction progress from a project update PDF.
 *
 * - extractConstructionUpdate - A function that handles the progress extraction.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { 
    ExtractConstructionUpdateInput,
    ExtractConstructionUpdateInputSchema,
    ExtractConstructionUpdateOutput,
    ExtractConstructionUpdateOutputSchema
} from '@/lib/ai-types';


export async function extractConstructionUpdate(input: ExtractConstructionUpdateInput): Promise<ExtractConstructionUpdateOutput> {
  return extractConstructionUpdateFlow(input);
}

const prompt = ai.definePrompt({
  name: 'extractConstructionUpdatePrompt',
  input: { schema: ExtractConstructionUpdateInputSchema },
  output: { schema: ExtractConstructionUpdateOutputSchema },
  prompt: `You are an expert assistant for a real estate project manager. Your task is to analyze the provided construction progress report PDF for the project named '{{{projectName}}}' and extract key information. The report might have a cover page and then detailed progress on subsequent pages.

**Analysis Steps:**
1.  **Find Report Date:** Meticulously scan the document, especially the cover page and headers, for a date. It could be in formats like "May - 2025", "Progress for the month of May 2025", or "31/05/2025". Extract this date and format it as YYYY-MM-DD. If a specific day isn't mentioned, use the first day of the month (e.g., "May 2025" becomes "2025-05-01").
2.  **Generate Title:** Create a title for this update by combining the project name and the date you found (e.g., "May 2025 Update – {{{projectName}}}").
3.  **Summarize Progress:** Read through all the progress points and write a short, clear, one-paragraph summary of the current state of construction. Mention the highest floor level reached and key completed stages.
4.  **Extract Detailed Progress Points:** Locate the section detailing the construction status. This is often a table or a list. Go through it line by line and identify every specific construction task mentioned. For each task:
    - **description:** Record the exact text from the document (e.g., "UGF Roof Steel Binding Completed", "Tower Area – 3rd Floor to 4th Floor WIP").
    - **status:** Determine if the task is 'Completed', 'InProgress', 'NotStarted'.
        - 'Completed' is for tasks explicitly marked as "Completed", "Done", "Finished", or where 100% progress is indicated.
        - 'InProgress' is for tasks with terms like "WIP", "in progress", "ongoing", "binding", "casting", "shoring", "started", or where progress is between 1-99%.
        - 'NotStarted' is for everything else.
    - **keywords:** Break down the description into useful, lowercase keywords for automated matching. For example, for "3rd to 4th Floor slab work in progress", keywords could be ["3rd", "4th", "floor", "slab", "wip"]. Be sure to include floor numbers, tower names, and key construction terms.
    - **completionDate**: If a task is 'Completed' and the text mentions a specific date it was finished (e.g., "completed on 25-May-2025" or "as of May 25th"), extract and format that date as YYYY-MM-DD. If no date is mentioned for the specific task, omit this field.

**Crucial Output Rules:**
- Structure your entire response as a JSON object that strictly follows the provided schema.
- If you cannot find a date, you can omit the 'updateDate' field, but try your best to find one.
- If the document is not a construction update, is unreadable, or contains no progress points, return an empty list for 'detailedProgress' and a summary indicating the issue.

PDF for processing: {{media url=pdfDataUri}}`,
});

const extractConstructionUpdateFlow = ai.defineFlow(
  {
    name: 'extractConstructionUpdateFlow',
    inputSchema: ExtractConstructionUpdateInputSchema,
    outputSchema: ExtractConstructionUpdateOutputSchema,
  },
  async (input) => {
    const {output} = await prompt(input);
    if (!output) {
      throw new Error("The AI model returned a null or invalid response. It may have been unable to process the construction update PDF.");
    }
    return output;
  }
);
