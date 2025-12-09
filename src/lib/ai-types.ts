

/**
 * @fileOverview Centralized type and schema definitions for AI flows.
 * This file does NOT use 'use server' and can be safely imported in any environment.
 */

import { z } from 'zod';
import type { toTitleCase } from './utils'; // Assuming this utility exists for type-level reference if needed.
import { PAYMENT_MODES, PropertyCategory, PossessionStatus } from './types';

// === findProjectAddress.ts ===
export const FindProjectAddressInputSchema = z.object({
  projectName: z.string().describe("The name of the project to search for."),
});
export type FindProjectAddressInput = z.infer<typeof FindProjectAddressInputSchema>;

export const FindProjectAddressOutputSchema = z.object({
  address: z.string().optional().describe("The full address of the project."),
  city: z.string().optional().describe("The city of the project location."),
  state: z.string().optional().describe("The state of the project location."),
  pincode: z.string().optional().describe("The 6-digit pincode of the project location."),
});
export type FindProjectAddressOutput = z.infer<typeof FindProjectAddressOutputSchema>;


// === analyzeSignature.ts ===
export const AnalyzeSignatureInputSchema = z.object({
  documentDataUri: z.string().describe("The document to analyze, as a data URI."),
  buyerName: z.string().describe("The full name of the primary buyer to look for."),
  jointBuyerName: z.string().optional().describe("The full name of the joint buyer, if any."),
});
export type AnalyzeSignatureInput = z.infer<typeof AnalyzeSignatureInputSchema>;

export const AnalyzeSignatureOutputSchema = z.object({
  buyerSigned: z.boolean().describe("True if the signature of the primary buyer is found."),
  jointBuyerSigned: z.boolean().optional().describe("True if the signature of the joint buyer is found."),
  developerSigned: z.boolean().describe("True if a signature for the developer/seller is found."),
  detectedSigners: z.array(z.string()).describe("A list of all names detected near signature lines."),
});
export type AnalyzeSignatureOutput = z.infer<typeof AnalyzeSignatureOutputSchema>;

export const textOrNumberSchema = z.union([
  z.number().describe("The numeric value."),
  z.string().describe("A string value, which should be 'Inclusive' if the cost is included in the base price."),
]).optional();


// === extractIdInfo.ts ===
export const ExtractIdInfoInputSchema = z.object({
  documentDataUri: z.string().describe("The ID document to analyze, as a data URI."),
});
export type ExtractIdInfoInput = z.infer<typeof ExtractIdInfoInputSchema>;

export const ExtractIdInfoOutputSchema = z.object({
  fullName: z.string().optional().describe("The full name of the cardholder."),
  guardianName: z.string().optional().describe("The father's or husband's name, if present."),
  dob: z.string().optional().describe("The date of birth in YYYY-MM-DD format."),
  pan: z.string().optional().describe("The PAN number."),
  aadhaar: z.string().optional().describe("The Aadhaar number."),
  address: z.string().optional().describe("The full address from the card."),
});
export type ExtractIdInfoOutput = z.infer<typeof ExtractIdInfoOutputSchema>;


// The single, unified output schema for the main booking form processor.
// This schema is FLATTENED to avoid nesting depth errors with the Gemini API.
export const ProcessBookingFormOutputSchema = z.object({
  // Buyer Info
  buyer_fullName: z.string().optional().describe("The full name of the applicant. Look for 'Name' under a 'SOLE / FIRST APPLICANT' section or a numbered list."),
  buyer_guardianName: z.string().optional().describe("The father's or husband's name of the applicant, from the field labeled 'Son of / Daughter of / Wife of' or 'S/W/D of'."),
  buyer_dob: z.string().optional().describe("The date of birth of the applicant, from the 'Date of Birth' field, in YYYY-MM-DD format."),
  buyer_pan: z.string().optional().describe("The PAN card number of the applicant, from the field labeled 'IT PAN No (Mandatory)'."),
  buyer_aadhaar: z.string().optional().describe("The Aadhaar card number of the applicant, from the field labeled 'Aadhar No. (Mandatory)'."),
  buyer_mobile: z.string().optional().describe("The mobile phone number of the applicant, from the 'Mobile' sub-field under 'Phone:'."),
  buyer_email: z.string().optional().describe("The email address of the applicant, from the 'Email ID' field."),
  buyer_address: z.string().optional().describe("The full residential address of the applicant. Look for 'Permanent Address'. If it is ticked as 'same as Correspondence address', then copy the correspondence address here."),
  buyer_correspondenceAddress: z.string().optional().describe("The correspondence address, from the 'Correspondence Address' field."),
  
  // Joint Buyer Info
  jointBuyer_fullName: z.string().optional().describe("The full name of the 'SECOND / JOINT APPLICANT', if present."),
  jointBuyer_guardianName: z.string().optional().describe("The father's or husband's name of the joint applicant."),
  jointBuyer_dob: z.string().optional().describe("The date of birth of the joint applicant, in YYYY-MM-DD format."),
  jointBuyer_pan: z.string().optional().describe("The PAN card number of the joint applicant."),
  jointBuyer_aadhaar: z.string().optional().describe("The Aadhaar card number of the joint applicant."),
  jointBuyer_mobile: z.string().optional().describe("The mobile phone number of the joint applicant."),
  jointBuyer_email: z.string().optional().describe("The email address of the joint applicant."),
  jointBuyer_address: z.string().optional().describe("The address of the joint applicant."),

  // Booking Info
  bookingDate: z.string().optional().describe("The date the booking was made, often found near the signature area. Format as YYYY-MM-DD."),
  
  // Project Info
  projectName: z.string().optional().describe("The name of the property project (e.g., 'Azure Residences'). Find it in the document header or a 'Project name' field."),
  projectAddress: z.string().optional().describe("The full address of the project."),
  projectPincode: z.string().optional().describe("The 6-digit pincode of the project location."),
  
  // Unit Info
  unitNumber: z.string().optional().describe("The specific unit number (e.g., 'A-1802', '2809'). Look for 'Unit No.' or 'Apartment/Commercial Space No.'"),
  unitTower: z.string().optional().describe("The tower or block name (e.g., 'Tower A')."),
  unitFloor: z.string().optional().describe("The floor number (e.g., '18')."),
  unitConfiguration: z.string().optional().describe("The unit configuration (e.g., '4 BHK', 'Premium Suites')."),
  unitSuperBuiltUpArea: z.string().optional().describe("The super built-up area, often labeled 'Saleable Area' or 'Super Area'. Include units (e.g., '497 Sq. Ft.')."),
  unitBuiltUpArea: z.string().optional().describe("The built-up area, including units (e.g., '2560 Sq. Ft.')."),
  unitCarpetArea: z.string().optional().describe("The carpet area, including units (e.g., '262 Sq. Ft.')."),
  unitPhase: z.string().optional().describe("The construction phase or stage, if applicable."),
  unitPropertyCategory: z.enum(['residential', 'commercial', 'industrial']).optional().describe("Determine if the property is for residential, commercial, or industrial use based on context like 'Apartment', 'Office Space', 'Shop', etc."),
  unitPropertyType: z.string().optional().describe("The specific type of property (e.g., 'Flat / Apartment', 'Office Space', 'Plot'). Infer this from the document's description of the unit."),
  
  // Financials
  financials_bookingNumber: z.string().optional().describe("The unique booking or application number (e.g., 'GA/00093/23-24')."),
  financials_netBasicCost: z.number().optional().describe("The basic cost of the unit, labeled 'Basic Sales Price' or similar. Extract numbers only."),
  financials_plcCharges: textOrNumberSchema.describe("Preferential Location Charges. Can be a number or the string 'Inclusive'."),
  financials_powerBackupCharges: textOrNumberSchema.describe("Charges for power backup. Can be a number or the string 'Inclusive'."),
  financials_carParkingCharges: textOrNumberSchema.describe("Charges for car parking. Can be a number or the string 'Inclusive'."),
  financials_otherCharges: textOrNumberSchema.describe("Any other miscellaneous charges. Can be a number or the string 'Inclusive'."),
  financials_totalCostWithoutTax: z.number().optional().describe("The total cost excluding taxes. Often labeled 'Total Amount', 'Cost of Property (COP)', or similar. Extract numbers only."),
  financials_totalCostWithTax: z.number().optional().describe("The final total cost including all taxes. May be labeled 'Total Consideration', 'Total Price (C+D)', or similar. Extract numbers only."),
  
  // Resale specific financials
  resale_sellerName: z.string().optional(),
  resale_jointSellerName: z.string().optional(),
  resale_amountPaidToSeller: z.number().optional(),

  // Milestones
  milestones: z.array(z.object({
    name: z.string().describe("The name of the payment stage (e.g., 'On Booking', 'On Completion of Foundation')."),
    percentage: z.number().optional().describe("The percentage of the total cost due at this stage. Omit if a fixed amount is specified."),
    amount: z.number().optional().describe("The fixed monetary amount for the stage. Omit if a percentage is specified."),
    date: z.string().optional().describe("The specific due date for the milestone, formatted as YYYY-MM-DD, if mentioned in the document."),
  })).optional().describe("A list of all payment milestones found in the document."),
});
export type ProcessBookingFormOutput = z.infer<typeof ProcessBookingFormOutputSchema>;

export const ProcessBookingFormInputSchema = z.object({
  pdfDataUri: z
    .string()
    .describe(
      "A PDF file of a booking application form, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:application/pdf;base64,<encoded_data>'"
    ),
});
export type ProcessBookingFormInput = z.infer<typeof ProcessBookingFormInputSchema>;


// === extractConstructionUpdate.ts ===
export const ExtractConstructionUpdateInputSchema = z.object({
  pdfDataUri: z
    .string()
    .describe(
      "A PDF file of a project construction update, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:application/pdf;base64,<encoded_data>'"
    ),
  projectName: z.string().describe("The name of the project this update is for."),
});
export type ExtractConstructionUpdateInput = z.infer<typeof ExtractConstructionUpdateInputSchema>;

const DetailedProgressSchema = z.object({
    description: z.string().describe("The full description of the progress item (e.g., 'Tower Area – 3rd Floor to 4th Floor WIP')."),
    status: z.enum(['Completed', 'InProgress', 'NotStarted']).describe("The status of this item. Use 'Completed' for finished tasks, 'InProgress' for ongoing tasks (like WIP, binding, shoring), and 'NotStarted' otherwise."),
    keywords: z.array(z.string()).describe("A list of lowercase keywords extracted from the description to help match this to a milestone (e.g., ['3rd floor', '4th floor', 'wip'])."),
    completionDate: z.string().optional().describe("If the status is 'Completed' and a specific completion date is mentioned in the text (e.g., 'as of May 25, 2025'), extract it here in YYYY-MM-DD format. Otherwise, omit this field."),
});

export const ExtractConstructionUpdateOutputSchema = z.object({
  updateTitle: z.string().describe("A generated title for the update, combining the project name and the report date (e.g., 'May 2025 Update – Kabana High')."),
  updateDate: z.string().optional().describe("The date of the report, extracted from the document text (e.g., 'Progress for the month of May 2025'). Format as YYYY-MM-DD. If no date is found, this can be omitted."),
  summary: z.string().describe("A concise, one-paragraph summary of the overall project progress based on the details in the PDF."),
  detailedProgress: z.array(DetailedProgressSchema).describe("A list of all specific construction progress points mentioned in the document."),
});
export type ExtractConstructionUpdateOutput = z.infer<typeof ExtractConstructionUpdateOutputSchema>;


// === extractLedgerPayments.ts ===
export const ExtractLedgerPaymentsInputSchema = z.object({
  documentDataUri: z
    .string()
    .describe(
      "An image (JPEG, PNG) or PDF file of a customer ledger, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'"
    ),
});
export type ExtractLedgerPaymentsInput = z.infer<typeof ExtractLedgerPaymentsInputSchema>;

const PaymentEntrySchema = z.object({
    paymentDate: z.string().describe("The date of the payment transaction, in YYYY-MM-DD format. This is the 'Date' column value for the receipt line."),
    amount: z.number().describe("The payment amount, extracted from the 'Credit' column."),
    paymentMode: z.enum(["UPI", "Cheque", "RTGS", "Cash", "Bank Transfer", "Other"]).describe("The mode of payment, inferred from the particulars."),
    notes: z.string().optional().describe("Any relevant notes like a cheque number, transaction ID, UTR number, or bank name from the 'Particulars' column."),
    isBounced: z.boolean().describe("Set to true if the entry explicitly mentions 'BOUNCED' or 'CQBV'."),
});

export const ExtractLedgerPaymentsOutputSchema = z.object({
    totalCostWithTax: z.number().optional().describe("The final total cost of the unit as per the ledger agreement. This is often the final value in a summary table or at the top of the ledger, labeled 'Total Consideration' or similar."),
    payments: z.array(PaymentEntrySchema).describe("A list of all valid payment entries found in the ledger."),
});
export type ExtractLedgerPaymentsOutput = z.infer<typeof ExtractLedgerPaymentsOutputSchema>;


// === extractPaymentInfo.ts ===
export const ExtractPaymentInfoInputSchema = z.object({
  documentDataUri: z
    .string()
    .describe(
      "An image (JPEG, PNG) or PDF file of a payment receipt, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'"
    ),
});
export type ExtractPaymentInfoInput = z.infer<typeof ExtractPaymentInfoInputSchema>;

export const ExtractPaymentInfoOutputSchema = z.object({
  payerName: z.string().optional().describe("The name of the person or entity MAKING the payment. Look for labels like 'From Account', 'Sender Name', 'Payer Name', 'Remitter Name'."),
  payeeName: z.string().optional().describe("The name of the person or entity RECEIVING the payment. Look for labels like 'To Account', 'Beneficiary Name', 'Payee Name'."),
  amount: z.number().optional().describe("The total transaction amount. Look for labels like 'Amount', 'Transaction Amount'. Extract the numeric value only, e.g., 'Rs. 5,00,000.00' becomes 500000."),
  paymentDate: z.string().optional().describe("The date the payment was made or the cheque date. ALWAYS interpret dates as DD/MM/YYYY. For example, '06/09/24' is 6th September 2024. Format the final date as YYYY-MM-DD."),
  paymentMode: z.enum(["UPI", "Cheque", "RTGS", "Cash", "Bank Transfer"]).optional().describe("The mode of payment. Look for keywords like 'Cheque', 'UPI', 'RTGS', 'NEFT', 'IMPS'."),
  notes: z.string().optional().describe("The MOST IMPORTANT reference number on the receipt. Your priority is to find the UTR number (Unique Transaction Reference). If no UTR is present, look for a 'Cheque Number', 'Transaction ID', or 'Reference No.'"),
});
export type ExtractPaymentInfoOutput = z.infer<typeof ExtractPaymentInfoOutputSchema>;


// === extractPaymentInfoFromText.ts ===
export const ExtractPaymentInfoFromTextInputSchema = z.object({
  text: z.string().describe("The transcribed text from the user's voice command."),
});
export type ExtractPaymentInfoFromTextInput = z.infer<typeof ExtractPaymentInfoFromTextInputSchema>;

export const ExtractPaymentInfoFromTextOutputSchema = z.object({
  amountPaidToDeveloper: z.number().optional().describe("The net amount paid to the developer or seller."),
  tdsDeposited: z.number().optional().describe("The TDS amount deposited, if mentioned separately."),
  date: z.string().optional().describe("The date of the payment, in YYYY-MM-DD format."),
  mode: z.enum(PAYMENT_MODES).optional().describe("The mode of payment."),
  payerName: z.string().optional().describe("The name of the person who made the payment."),
  payeeName: z.string().optional().describe("The name of the person who received the payment."),
  referenceNumber: z.string().optional().describe("Any reference number mentioned like UTR or cheque number."),
  notes: z.string().optional().describe("The reason for the payment if it is for 'Other Charges' (e.g. 'Transfer Fees', 'Maintenance')."),
});
export type ExtractPaymentInfoFromTextOutput = z.infer<typeof ExtractPaymentInfoFromTextOutputSchema>;


// === extractAgreementInfo.ts (formerly extractResaleInfo.ts) ===
export const ExtractAgreementInfoInputSchema = z.object({
  pdfDataUri: z
    .string()
    .describe(
      "A PDF file of a sale agreement, as a data URI."
    ),
});
export type ExtractAgreementInfoInput = z.infer<typeof ExtractAgreementInfoInputSchema>;

export const ExtractAgreementInfoOutputSchema = z.object({
  buyerName: z.string().optional().describe("The full name of the new primary buyer (vendee/purchaser)."),
  jointBuyerName: z.string().optional().describe("The full name of the new joint buyer, if one is listed."),
  sellerName: z.string().optional().describe("The full name of the primary seller (vendor)."),
  jointSellerName: z.string().optional().describe("The full name of the joint seller, if one is listed."),
  projectName: z.string().optional().describe("The name of the project or society."),
  unitNumber: z.string().optional().describe("The specific unit/flat/apartment number."),
  totalConsideration: z.number().optional().describe("The total sale consideration or price. Extract numbers only."),
  agreementDate: z.string().optional().describe("The date the agreement was executed or signed. Format as YYYY-MM-DD."),
  hasNocClause: z.boolean().optional().describe("True if there is any mention of a 'No Objection Certificate' (NOC) from the developer or society."),
});
export type ExtractAgreementInfoOutput = z.infer<typeof ExtractAgreementInfoOutputSchema>;


// === generateForm16BRequest.ts ===
export const GenerateForm16BRequestInputSchema = z.object({
  buyerName: z.string().describe("The full name of the buyer."),
  buyerPan: z.string().describe("The PAN of the buyer."),
  jointBuyerName: z.string().optional().describe("The full name of the joint buyer, if any."),
  jointBuyerPan: z.string().optional().describe("The PAN of the joint buyer, if any."),
  sellerName: z.string().describe("The full name of the seller/developer."),
  sellerPan: z.string().describe("The PAN of the seller/developer."),
  projectName: z.string().describe("The name of the property project."),
  unitNumber: z.string().describe("The unit number."),
  paymentDate: z.string().describe("The date the payment was made, in YYYY-MM-DD format."),
  grossAmount: z.number().describe("The total gross amount of the payment before TDS."),
  tdsAmount: z.number().describe("The TDS amount deducted."),
});
export type GenerateForm16BRequestInput = z.infer<typeof GenerateForm16BRequestInputSchema>;

export const GenerateForm16BRequestOutputSchema = z.object({
    requestLetter: z.string().describe("The generated Form 16B request letter text."),
});
export type GenerateForm16BRequestOutput = z.infer<typeof GenerateForm16BRequestOutputSchema>;


// === generateMilestones.ts ===
export const GenerateMilestonesInputSchema = z.object({
  pdfDataUri: z.string().describe("The booking document (PDF or Image) as a data URI."),
});
export type GenerateMilestonesInput = z.infer<typeof GenerateMilestonesInputSchema>;

const MilestoneEntrySchema = z.object({
  name: z.string().describe("The name of the payment stage (e.g., 'On Booking', 'On Completion of Foundation')."),
  percentage: z.number().optional().describe("The percentage of the total cost due at this stage. Omit if a fixed amount is specified."),
  amount: z.number().optional().describe("The fixed monetary amount for the stage. Omit if a percentage is specified."),
  date: z.string().optional().describe("The specific due date for the milestone, formatted as YYYY-MM-DD, if mentioned in the document."),
});

export const GenerateMilestonesOutputSchema = z.object({
  milestones: z.array(MilestoneEntrySchema).describe("A list of all payment milestones found in the document."),
});
export type GenerateMilestonesOutput = z.infer<typeof GenerateMilestonesOutputSchema>;


// === For extractBookingInfoFromText.ts ===
export const ExtractBookingInfoOutputTextSchema = z.object({
    buyerInfo: z.object({
        fullName: z.string().optional().describe("The full name of the buyer."),
    }).optional(),
    projectInfo: z.object({
        name: z.string().optional().describe("The name of the project."),
    }).optional(),
    unitInfo: z.object({
        number: z.string().optional().describe("The unit number."),
    }).optional(),
    bookingDate: z.string().optional().describe("The date of the booking in YYYY-MM-DD format. Default to today if not mentioned."),
    financials: z.object({
        totalCostWithTax: z.number().optional().describe("The total price of the unit."),
    }).optional(),
});
export type ExtractBookingInfoOutputText = z.infer<typeof ExtractBookingInfoOutputTextSchema>;

// === For extractDealInfoFromText.ts ===
export const ExtractDealInfoFromTextInputSchema = z.object({
    text: z.string().describe("The transcribed text from the user's voice command regarding a new deal or lead."),
});
export type ExtractDealInfoFromTextInput = z.infer<typeof ExtractDealInfoFromTextInputSchema>;

export const ExtractDealInfoFromTextOutputSchema = z.object({
    contactName: z.string().optional().describe("The name of the contact or lead."),
    dealType: z.enum(['buy', 'sell']).optional().describe("The type of deal. 'buy' for a purchase requirement, 'sell' for a property to sell."),
    note: z.string().optional().describe("A concise summary of the core requirement or property details."),
    budget: z.object({
        min: z.number().optional(),
        max: z.number().optional(),
    }).optional().describe("The client's budget. Capture a range if possible."),
    projectName: z.string().optional().describe("The specific name of the project or building."),
    location: z.string().optional().describe("The specific area or sector within the city."),
    city: z.string().optional().describe("The city for the property location."),
    state: z.string().optional().describe("The state for the property location."),
    propertyCategory: z.enum(['residential', 'commercial', 'industrial']).optional().describe("The broad category of the property."),
    propertyType: z.string().optional().describe("The specific type of property (e.g., 'Apartment', 'Plot', 'Office Space')."),
    possessionStatus: z.enum(['ready_to_move', 'under_construction']).optional().describe("The possession status of the property."),
    landUse: z.string().optional().describe("For plots, the designated land use (e.g., 'IT', 'Residential', 'Commercial')."),
    bhk: z.number().optional().describe("The number of bedrooms if mentioned (e.g., 3 for 3BHK)."),
    size: z.object({
        min: z.number().optional(),
        max: z.number().optional(),
    }).optional().describe("The size of the property in square feet. Capture a range if possible."),
    floorPreference: z.object({
        min: z.number().optional(),
        max: z.number().optional(),
    }).optional().describe("The client's floor preference (e.g., 'up to 15th' would be { max: 15 })."),
    facing: z.string().optional().describe("The desired facing of the property (e.g., 'Park facing', 'East').")
});
export type ExtractDealInfoFromTextOutput = z.infer<typeof ExtractDealInfoFromTextOutputSchema>;
