
'use server';
/**
 * @fileOverview A flow that orchestrates the processing of MULTIPLE documents to consolidate booking information.
 * 
 * - processMultipleDocuments - A function that handles the entire booking form processing.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { toTitleCase } from '@/lib/utils';
import {
    ProcessBookingFormOutputSchema,
    type ProcessBookingFormOutput,
} from '@/lib/ai-types';
import { processBookingForm } from './processBookingForm';
import { extractLedgerPayments } from './extractLedgerPayments';


const DocumentTypeSchema = z.enum([
    "BookingForm",
    "CustomerLedger",
    "CostSheet",
    "PaymentReceipt",
    "ResaleAgreement",
    "Other"
]);

const ClassifiedDocumentSchema = z.object({
    type: DocumentTypeSchema.describe("The classified type of the document."),
    index: z.number().describe("The original index of the document in the input array.")
});

const ClassificationPromptInputSchema = z.object({
    documentDataUris: z.array(z.string()),
});

const ClassificationPromptOutputSchema = z.object({
    documents: z.array(ClassifiedDocumentSchema),
});


const classificationPrompt = ai.definePrompt({
  name: 'classifyDocumentsPrompt',
  input: { schema: ClassificationPromptInputSchema },
  output: { schema: ClassificationPromptOutputSchema },
  prompt: `You are a document classification expert for real estate. Analyze the following documents and classify each one.

Document List:
{{#each documentDataUris}}
- Document Index {{@index}}: {{media url=this}}
{{/each}}

Classify each document based on its content and format. Possible types are: BookingForm, CustomerLedger, CostSheet, PaymentReceipt, ResaleAgreement, Other.`,
});


const processMultipleDocumentsFlow = ai.defineFlow(
  {
    name: 'processMultipleDocumentsFlow',
    inputSchema: z.object({
        documentDataUris: z.array(z.string()),
        existingData: ProcessBookingFormOutputSchema.optional(),
    }),
    outputSchema: ProcessBookingFormOutputSchema,
  },
  async (input) => {
    
    // For now, we assume the first document is the primary one and process it.
    // This bypasses the classification and multi-doc logic to solve the rate limit issue,
    // while keeping the structure for future enhancement.
    if (input.documentDataUris.length === 0) {
        throw new Error("No documents provided to process.");
    }

    const primaryDocUri = input.documentDataUris[0];
    
    // Call the single, efficient processBookingForm flow
    const result = await processBookingForm({ pdfDataUri: primaryDocUri });

    // The result is already in the flattened format we need.
    // We can add more logic here later to merge data from other docs if needed.
    
    // Example of post-processing: Title-casing names
    if (result.buyer_fullName) {
        result.buyer_fullName = toTitleCase(result.buyer_fullName);
    }
    if (result.jointBuyer_fullName) {
        result.jointBuyer_fullName = toTitleCase(result.jointBuyer_fullName);
    }
    if (result.projectName) {
        result.projectName = toTitleCase(result.projectName);
    }
    
    return result;
  }
);


export async function processMultipleDocuments(input: { documentDataUris: string[], existingData?: any }): Promise<ProcessBookingFormOutput> {
  return processMultipleDocumentsFlow(input);
}
