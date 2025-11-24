
'use server';
/**
 * @fileOverview A flow that orchestrates the entire booking form PDF processing.
 * 
 * - processBookingForm - A function that handles the entire booking form processing.
 */

import { ai } from '@/ai/genkit';
import {
    ProcessBookingFormInputSchema,
    ProcessBookingFormOutputSchema,
    type ProcessBookingFormInput,
    type ProcessBookingFormOutput
} from '@/lib/ai-types';


const prompt = ai.definePrompt({
  name: 'processBookingFormPrompt',
  input: { schema: ProcessBookingFormInputSchema },
  output: { schema: ProcessBookingFormOutputSchema },
  prompt: `You are a highly-specialized data extraction engine. Your task is to meticulously extract information from the provided PDF booking form and return it as a valid JSON object matching the provided schema.

    **CRITICAL INSTRUCTIONS - FOLLOW THESE EXACTLY:**

    1.  **SCAN THE ENTIRE DOCUMENT FIRST (MANDATORY):** Before extracting any data, you MUST read the document from the first page to the last. Do not stop early. Key details are often on the last page or in annexures.

    2.  **EXTRACT ALL DETAILS:** For **every single field** in the output schema, you must diligently search the entire document for its corresponding value. The schema field descriptions provide critical hints on what labels to look for. Use the flattened schema with prefixes (e.g., 'buyer_fullName', 'unitInfo_number').

    3.  **BUYER DETAILS:** Extract all details for the primary ('buyer_') and any joint applicants ('jointBuyer_').

    4.  **PROPERTY TYPE:** Carefully examine the "Property Applied For" section or similar descriptions.
        - **unitPropertyCategory:** Determine if the unit is 'residential', 'commercial', 'industrial'.
        - **unitPropertyType:** Identify the specific type, like 'Flat / Apartment', 'Office Space', 'Plot', etc.

    5.  **FINANCIALS (VERY IMPORTANT):** For all financial fields, you MUST extract numbers only, removing currency symbols or commas. If a value is marked as "Inclusive" or "Inc.", you MUST return the string "Inclusive" for that field. For all other financial values, you must return a valid number.
        - **financials_totalCostWithTax:** This is the most important field. Search exhaustively for labels like "Total Consideration", "Total Price (C+D)", or "Grand Total" that include taxes. This is often the final amount on the payment schedule.

    6.  **PAYMENT PLAN (RAW DATA EXTRACTION - DO NOT CALCULATE):**
        - **Locate the Payment Schedule:** Find the table or section labeled "Payment Plan", "Payment Schedule", or similar.
        - **Extract Every Single Stage:** For each row or item in the schedule, you MUST extract the following raw data into the 'milestones' array:
            - **name:** The description of the stage (e.g., "On Booking", "On Completion of Foundation", "On offer of possession").
            - **percentage:** If a percentage is clearly specified for the stage, extract it as a number.
            - **amount:** If a fixed amount is specified for the stage, extract it as a number.
            - **date:** If a specific date is mentioned for a milestone (e.g., "Due on or before 20-Oct-2024"), extract this date and format it as YYYY-MM-DD.
        - **DO NOT calculate amounts from percentages or vice-versa.** Your only job is to extract the data that is explicitly present in the document.

    7.  **DO NOT GUESS OR HALLUCINATE:** If you cannot find a value for a field after searching all pages, simply omit it from the output JSON.

    PDF for processing: {{media url=pdfDataUri}}`,
});


const processBookingFormFlow = ai.defineFlow(
  {
    name: 'processBookingFormFlow',
    inputSchema: ProcessBookingFormInputSchema,
    outputSchema: ProcessBookingFormOutputSchema,
  },
  async (input) => {
    
    const { output } = await prompt({ pdfDataUri: input.pdfDataUri });

    if (!output) {
        throw new Error("The AI model returned a null or invalid response. It may have been unable to process the PDF.");
    }
    
    return output;
  }
);


export async function processBookingForm(input: ProcessBookingFormInput): Promise<ProcessBookingFormOutput> {
  return processBookingFormFlow(input);
}
