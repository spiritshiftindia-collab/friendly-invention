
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
import { extractResaleInfo } from './extractResaleInfo';
import { deepmerge } from 'deepmerge-ts';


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
    
    if (input.documentDataUris.length === 0) {
        return input.existingData || {};
    }

    // Step 1: Classify all documents
    const classificationResult = await classificationPrompt({ documentDataUris: input.documentDataUris });
    const classifiedDocs = classificationResult.output?.documents || [];

    let consolidatedData: ProcessBookingFormOutput = input.existingData || {};

    // Step 2: Run specialized extractors based on classification
    const processingPromises = classifiedDocs.map(async (doc) => {
        const docUri = input.documentDataUris[doc.index];
        if (!docUri) return null;

        try {
            switch (doc.type) {
                case 'BookingForm':
                case 'CostSheet': // Treat CostSheet similar to BookingForm for extraction
                    return await processBookingForm({ pdfDataUri: docUri });
                case 'ResaleAgreement':
                    const resaleResult = await extractResaleInfo({ pdfDataUri: docUri, contentType: 'application/pdf' });
                    // Map resale output to the main ProcessBookingFormOutput schema
                    return {
                        buyer_fullName: resaleResult.newBuyerName,
                        projectName: resaleResult.projectName,
                        unitNumber: resaleResult.unitNumber,
                        bookingDate: resaleResult.saleDate,
                        resale_sellerName: resaleResult.sellerName,
                        resale_jointSellerName: resaleResult.jointSellerName,
                        resale_amountPaidToSeller: resaleResult.resalePrice,
                    };
                case 'CustomerLedger':
                    // extractLedgerPayments returns a different shape, so we adapt it.
                    const ledgerResult = await extractLedgerPayments({ documentDataUri: docUri });
                    // We map the ledger payments to the milestones format if needed,
                    // but for now, we'll just pull the totalCost if available.
                    return {
                        financials_totalCostWithTax: ledgerResult.totalCostWithTax
                    };
                default:
                    return null;
            }
        } catch (error) {
            console.warn(`Failed to process document of type ${doc.type} at index ${doc.index}:`, error);
            return null; // Don't let one failed doc stop the whole process
        }
    });

    const allResults = await Promise.all(processingPromises);
    
    // Step 3: Merge all results intelligently
    allResults.forEach(result => {
        if (result) {
            // Using deepmerge to combine results. Later results will overwrite earlier ones.
            consolidatedData = deepmerge(consolidatedData, result);
        }
    });
    
    // Step 4: Post-processing and cleanup
    if (consolidatedData.buyer_fullName) {
        consolidatedData.buyer_fullName = toTitleCase(consolidatedData.buyer_fullName);
    }
    if (consolidatedData.jointBuyer_fullName) {
        consolidatedData.jointBuyer_fullName = toTitleCase(consolidatedData.jointBuyer_fullName);
    }
    if (consolidatedData.projectName) {
        consolidatedData.projectName = toTitleCase(consolidatedData.projectName);
    }
    
    return consolidatedData;
  }
);


export async function processMultipleDocuments(input: { documentDataUris: string[], existingData?: any }): Promise<ProcessBookingFormOutput> {
  return processMultipleDocumentsFlow(input);
}
