
'use server';
/**
 * @fileOverview A service for processing booking PDF documents using AI.
 * This encapsulates the logic for extracting information and generating milestones.
 */
import { processBookingForm } from '@/ai/flows/processBookingForm';
import { extractPaymentInfo } from '@/ai/flows/extractPaymentInfo';
import { extractLedgerPayments } from '@/ai/flows/extractLedgerPayments';
import { extractPaymentInfoFromText } from '@/ai/flows/extractPaymentInfoFromText';
import { findProjectAddress as findProjectAddressFlow } from '@/ai/flows/findProjectAddress';
import { extractBookingInfoFromText } from '@/ai/flows/extractBookingInfoFromText';
import { generateMilestones as generateMilestonesFlow } from '@/ai/flows/generateMilestones';
import { extractAgreementInfo as extractAgreementInfoFlow } from '@/ai/flows/extractAgreementInfo';
import { extractIdInfo as extractIdInfoFlow } from '@/ai/flows/extractIdInfo';
import { format, isAfter } from 'date-fns';
import { safeParseDate, toTitleCase, sanitizeForFirestore } from '@/lib/utils';
import type { ProcessBookingFormOutput, ExtractPaymentInfoOutput, ExtractLedgerPaymentsOutput, ExtractPaymentInfoFromTextOutput, FindProjectAddressOutput, GenerateMilestonesOutput, ExtractAgreementInfoOutput, ExtractAgreementInfoInput, ExtractIdInfoOutput, ExtractIdInfoInput } from '@/lib/ai-types';
import { processMultipleDocuments } from '@/ai/flows/processMultipleDocuments';


/**
 * Processes a booking PDF file by calling a single orchestrator AI flow.
 *
 * @param pdfDataUri The PDF file to process as a data URI string.
 * @returns An object containing the extracted booking information.
 * @throws An error if the AI processing fails at any step.
 */
export async function processBookingPdf(
  pdfDataUri: string
): Promise<ProcessBookingFormOutput> {
  console.log("Starting PDF processing service with orchestration flow...");
  
  try {
    const result = await processBookingForm({ pdfDataUri });
    console.log("processBookingForm successful.");

    return result;

  } catch (error) {
    console.error("Error in PDF processing service:", error);
    const errorMessage = error instanceof Error ? error.message : "An unknown error occurred during AI processing.";
    throw new Error(`Failed to process PDF: ${errorMessage}`);
  }
}

/**
 * Processes a single payment receipt image or PDF.
 * @param documentDataUri The document file as a data URI string.
 * @returns The extracted payment information.
 */
export async function processPaymentReceipt(documentDataUri: string): Promise<ExtractPaymentInfoOutput> {
    try {
        console.log("Calling extractPaymentInfo flow...");
        const result = await extractPaymentInfo({ documentDataUri });
        console.log("extractPaymentInfo successful.");
        return result;
    } catch (error) {
        console.error("Error in payment receipt processing service:", error);
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred during AI processing.";
        throw new Error(`Failed to process payment receipt: ${errorMessage}`);
    }
}

/**
 * Processes a customer ledger document to extract multiple payments.
 * @param data The ledger file as a data URI string.
 * @returns An object containing the list of extracted payments.
 */
export async function processPaymentLedger(data: {documentDataUri: string}): Promise<ExtractLedgerPaymentsOutput> {
     try {
        console.log("Calling extractLedgerPayments flow...");
        const result = await extractLedgerPayments({ documentDataUri: data.documentDataUri });
        if (!result) {
          throw new Error('The AI model returned a null or invalid response.');
        }
        console.log("extractLedgerPayments successful.");
        return result;
    } catch (error) {
        console.error("Error in ledger processing service:", error);
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred during AI processing.";
        throw new Error(`Failed to process ledger: ${errorMessage}`);
    }
}

/**
 * Processes transcribed text to extract payment details.
 * @param data The transcribed text.
 * @returns The extracted payment information.
 */
export async function processTranscribedText(data: { text: string }): Promise<ExtractPaymentInfoFromTextOutput> {
  try {
    console.log("Calling extractPaymentInfoFromText flow...");
    const result = await extractPaymentInfoFromText(data);
    console.log("extractPaymentInfoFromText successful.");
    return result;
  } catch (error) {
    console.error("Error in text processing service:", error);
    const errorMessage = error instanceof Error ? error.message : "An unknown error occurred during AI processing.";
    throw new Error(`Failed to process text: ${errorMessage}`);
  }
}

/**
 * Searches the web for a project's address.
 * @param projectName The name of the project.
 * @returns The found address and pincode.
 */
export async function findProjectAddress(projectName: string): Promise<FindProjectAddressOutput> {
  try {
    console.log("Calling findProjectAddress flow...");
    const result = await findProjectAddressFlow({ projectName });
    console.log("findProjectAddress successful.");
    return result;
  } catch (error) {
    console.error("Error in find project address service:", error);
    const errorMessage = error instanceof Error ? error.message : "An unknown error occurred during AI processing.";
    throw new Error(`Failed to find project address: ${errorMessage}`);
  }
}

/**
 * Processes transcribed text to extract booking details.
 * @param data The transcribed text.
 * @returns The extracted booking information.
 */
export async function processBookingText(data: { text: string }): Promise<ProcessBookingFormOutput> {
  try {
    console.log("Calling extractBookingInfoFromText flow...");
    const result = await extractBookingInfoFromText(data);
    console.log("extractBookingInfoFromText successful.");
    
    // This is a manual mapping from the text-optimized output to the main flattened schema
    return {
        buyer_fullName: result.buyerInfo?.fullName,
        projectName: result.projectInfo?.name,
        unitNumber: result.unitInfo?.number,
        bookingDate: result.bookingDate,
        financials_totalCostWithTax: result.financials?.totalCostWithTax
    };

  } catch (error) {
    console.error("Error in booking text processing service:", error);
    const errorMessage = error instanceof Error ? error.message : "An unknown error occurred during AI processing.";
    throw new Error(`Failed to process booking text: ${errorMessage}`);
  }
}

/**
 * Extracts a payment plan from a document.
 * @param pdfDataUri The document (PDF or Image) as a data URI.
 * @returns The extracted milestone information.
 */
export async function scanPaymentPlan(pdfDataUri: string): Promise<GenerateMilestonesOutput> {
  try {
    console.log("Calling generateMilestones flow...");
    const result = await generateMilestonesFlow({ pdfDataUri });
    console.log("generateMilestones successful.");
    return result;
  } catch (error) {
    console.error("Error in payment plan scanning service:", error);
    const errorMessage = error instanceof Error ? error.message : "An unknown error occurred during AI processing.";
    throw new Error(`Failed to scan payment plan: ${errorMessage}`);
  }
}

/**
 * Extracts key information from a property sale agreement.
 * @param input The PDF file of a sale agreement as a data URI and its content type.
 * @returns The extracted sale information.
 */
export async function extractAgreementInfo(input: ExtractAgreementInfoInput): Promise<ExtractAgreementInfoOutput> {
    try {
        console.log("Calling extractAgreementInfo flow...");
        const result = await extractAgreementInfoFlow(input);
        console.log("extractAgreementInfo successful.");
        return result;
    } catch (error) {
        console.error("Error in agreement info extraction service:", error);
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred during AI processing.";
        throw new Error(`Failed to extract agreement info: ${errorMessage}`);
    }
}

/**
 * Extracts key information from an ID card (PAN/Aadhaar).
 * @param input The image/PDF file of an ID card as a data URI.
 * @returns The extracted identity information.
 */
export async function extractIdInfo(input: ExtractIdInfoInput): Promise<ExtractIdInfoOutput> {
    try {
        console.log("Calling extractIdInfo flow...");
        const result = await extractIdInfoFlow(input);
        console.log("extractIdInfo successful.");
        return result;
    } catch (error) {
        console.error("Error in ID info extraction service:", error);
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred during AI processing.";
        throw new Error(`Failed to extract ID info: ${errorMessage}`);
    }
}
