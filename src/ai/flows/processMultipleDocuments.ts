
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
import { extractAgreementInfo } from './extractAgreementInfo';
import { deepmerge } from 'deepmerge-ts';


const DocumentTypeSchema = z.enum([
    "BookingForm",
    "CustomerLedger",
    "CostSheet",
    "PaymentReceipt",
    "ResaleAgreement",
    "AgreementToSell",
    "AllotmentLetter",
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

Classify each document based on its content and format. Possible types are: BookingForm, CustomerLedger, CostSheet, PaymentReceipt, ResaleAgreement, AgreementToSell, AllotmentLetter, Other.
An "Agreement to Sell" or "AllotmentLetter" is a primary sale document between a developer and a first-time buyer. A "ResaleAgreement" is between a previous owner and a new buyer. A "CustomerLedger" is a statement of account showing payments made.`,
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

    let bookingFormResults: ProcessBookingFormOutput[] = [];
    let agreementResults: any[] = [];
    let ledgerResult: any = null;

    // Step 2: Run specialized extractors based on classification
    const processingPromises = classifiedDocs.map(async (doc) => {
        const docUri = input.documentDataUris[doc.index];
        if (!docUri) return null;

        try {
            switch (doc.type) {
                case 'BookingForm':
                case 'CostSheet':
                case 'AllotmentLetter': // Treat AllotmentLetter like a booking form for extraction
                    const bfResult = await processBookingForm({ pdfDataUri: docUri });
                    bookingFormResults.push(bfResult);
                    break;
                
                case 'AgreementToSell':
                case 'ResaleAgreement':
                    const agreementResult = await extractAgreementInfo({ pdfDataUri: docUri });
                    // Map agreement output to the main ProcessBookingFormOutput schema
                    agreementResults.push({
                        buyer_fullName: agreementResult.buyerName,
                        jointBuyer_fullName: agreementResult.jointBuyerName,
                        projectName: agreementResult.projectName,
                        unitNumber: agreementResult.unitNumber,
                        bookingDate: agreementResult.agreementDate,
                        resale_sellerName: agreementResult.sellerName,
                        resale_jointSellerName: agreementResult.jointSellerName,
                        financials_totalCostWithTax: agreementResult.totalConsideration,
                    });
                    break;
                    
                case 'CustomerLedger':
                    ledgerResult = await extractLedgerPayments({ documentDataUri: docUri });
                    break;
                default:
                    return null;
            }
        } catch (error) {
            console.warn(`Failed to process document of type ${doc.type} at index ${doc.index}:`, error);
            return null; // Don't let one failed doc stop the whole process
        }
    });

    await Promise.all(processingPromises);
    
    // Step 3: Merge all results intelligently
    // Order of precedence: Ledger -> Agreements -> Booking Forms
    // This order ensures the most accurate financial data (from ledger) is prioritized.

    let mergedData: ProcessBookingFormOutput = {};

    // Start with booking form data as the base
    if (bookingFormResults.length > 0) {
        mergedData = deepmerge(...bookingFormResults);
    }

    // Merge agreement data on top. It often has more accurate names/prices.
    if (agreementResults.length > 0) {
        mergedData = deepmerge(mergedData, ...agreementResults);
    }
    
    // Finally, merge ledger data. Ledger is the source of truth for total cost.
    if (ledgerResult?.totalCostWithTax) {
        mergedData = deepmerge(mergedData, {
             financials_totalCostWithTax: ledgerResult.totalCostWithTax
        });
    }

    // Final merge with any existing data passed in
    let consolidatedData = deepmerge(input.existingData || {}, mergedData);

    // Step 4: Post-processing and cleanup
    const cleanAndTitleCase = (name: string | undefined) => name ? toTitleCase(name) : undefined;
    
    consolidatedData.buyer_fullName = cleanAndTitleCase(consolidatedData.buyer_fullName);
    consolidatedData.jointBuyer_fullName = cleanAndTitleCase(consolidatedData.jointBuyer_fullName);
    consolidatedData.resale_sellerName = cleanAndTitleCase(consolidatedData.resale_sellerName);
    consolidatedData.resale_jointSellerName = cleanAndTitleCase(consolidatedData.resale_jointSellerName);
    consolidatedData.projectName = cleanAndTitleCase(consolidatedData.projectName);
    
    // Filter out empty milestones
    if (consolidatedData.milestones) {
        consolidatedData.milestones = consolidatedData.milestones.filter(m => m.name);
    }
    
    // If we have ledger payments, we can add them to the structure, although the form might not use them directly
    // This is useful for potential future enhancements.
    if (ledgerResult?.payments) {
        // This part is for data consolidation, not direct form filling
        (consolidatedData as any).extractedPayments = ledgerResult.payments;
    }


    return consolidatedData;
  }
);


export async function processMultipleDocuments(input: { documentDataUris: string[], existingData?: any }): Promise<ProcessBookingFormOutput> {
  return processMultipleDocumentsFlow(input);
}
