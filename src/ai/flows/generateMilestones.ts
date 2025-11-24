
'use server';
/**
 * @fileOverview Extracts payment plan milestones from a document.
 * 
 * - generateMilestones - A function that handles the milestone extraction.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { 
    GenerateMilestonesInputSchema, 
    GenerateMilestonesOutputSchema, 
    type GenerateMilestonesInput, 
    type GenerateMilestonesOutput 
} from '@/lib/ai-types';


export async function generateMilestones(input: GenerateMilestonesInput): Promise<GenerateMilestonesOutput> {
  return generateMilestonesFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateMilestonesPrompt',

  input: { schema: GenerateMilestonesInputSchema },
  output: { schema: GenerateMilestonesOutputSchema },
  prompt: `You are an expert at parsing real estate payment plans from documents. Your task is to analyze the provided document and extract all stages of the payment schedule.

**CRITICAL ANALYSIS STEPS - FOLLOW THESE EXACTLY:**

1.  **Locate the Payment Schedule:** Find the section labeled "Payment Plan", "Payment Schedule", "Schedule of Payments", "ANNEXURE-A", or similar. This table or list contains all the payment stages.

2.  **Iterate Through Every Single Row/Stage:** You MUST process every single line item in the payment schedule, from the very first ("On Booking") to the very last ("On offer of possession" or similar). DO NOT OMIT ANY.

3.  **Extract Details for Each Stage (MANDATORY):** For every row, you MUST extract the following information:
    -   **name:** The description of the stage. This is the most important part. Extract it exactly as written (e.g., "On Booking", "On Completion of Foundation", "Due on or before 20-Oct-2023").
    -   **percentage:** The percentage of the total cost due at this stage. Find the number in the column that is often labeled '%' or 'Percentage'. If a percentage is present, you MUST extract this numeric value.
    -   **amount:** If a fixed monetary amount is given for a stage, you MUST extract this numeric value into the 'amount' field (e.g., "4,70,000" becomes 470000). Extract this even if a percentage is also present.
    -   **date:** If a specific date is mentioned for a milestone (e.g., "Due on or before 20-Oct-2024", "Payable on 15/12/2023"), extract this date and format it as YYYY-MM-DD. If no specific date is mentioned, omit this field.

4.  **Accuracy is Key:** Do not calculate anything yourself. Just extract the raw data: the stage name, its corresponding percentage, its corresponding fixed amount, and a date if one is provided.

**Final Output:**
Return a single JSON object that strictly adheres to the provided output schema, containing a list of all extracted milestones.

Document for analysis: {{media url=pdfDataUri}}`,
});

const generateMilestonesFlow = ai.defineFlow(
  {
    name: 'generateMilestonesFlow',
    inputSchema: GenerateMilestonesInputSchema,
    outputSchema: GenerateMilestonesOutputSchema,
  },
  async (input) => {
    const { output } = await prompt(input);
    if (!output) {
      throw new Error("The AI model returned a null or invalid response. It may have been unable to process the payment plan.");
    }
    return output;
  }
);
