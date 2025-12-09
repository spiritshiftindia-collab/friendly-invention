

/**
 * @fileOverview Centralized type and schema definitions for AI flows.
 * This file does NOT use 'use server' and can be safely imported in any environment.
 */

export type SignatureStatus =
  | 'Pending Upload'
  | 'Draft Uploaded'
  | 'Sent to Buyer'
  | 'Signed by Buyer'
  | 'Signed by Developer'
  | 'Fully Executed'
  | 'Rejected';

export interface SignatureAnalysis {
  buyerSigned: boolean;
  jointBuyerSigned?: boolean;
  developerSigned: boolean;
  detectedSigners: string[];
}

export interface Document {
  id: string;
  name: string;
  url: string;
  status: SignatureStatus;
  uploadedAt: Date;
  analysis?: SignatureAnalysis | null;
}

export type TaskType = 'Payment' | 'Document' | 'Follow-up' | 'Approval';
export type AssignedTo = 'Agent' | 'Buyer';

export interface Milestone {
  id: string;
  name: string;
  date: Date | null;
  documentId?: string;
  completed: boolean;
  percentage: number | null;
  amountDue: number | null;
  amountReceived: number;
  reminderEnabled: boolean;
  reminderDays: number | null;
  taskType: TaskType;
  assignedTo: AssignedTo;
  comment?: string;
  sequenceIndex: number;
  linkedPaymentId?: string | null;
  completionDate?: Date | null;
  paidBy?: 'new_owner' | 'previous_owner';
}

export const PAYMENT_MODES = ["UPI", "Cheque", "RTGS", "Cash", "Bank Transfer", "Other"] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

export type PaymentCategory = 'payment_plan' | 'other_charges';

export interface Payment {
  id: string;
  amount: number; // This is the net amount paid
  date: Date;
  mode: PaymentMode;
  category: PaymentCategory;
  notes?: string | null; // For describing "Other Charges" like 'Transfer Fees'
  referenceNumber?: string | null; // For UTR, cheque no., etc.
  payerName?: string | null; // Who made the payment (e.g., primary or joint buyer)
  payeeName?: string | null; // Who received the payment (e.g., specific seller in resale)
  receipt?: { url: string; name: string } | null;
  linkedMilestoneId?: string | null;
  linkedMilestoneName?: string | null;
  tdsDeducted?: boolean;
  tdsAmount?: number | null;
  grossAmount?: number; // This is amount + tdsAmount
  paidTo?: 'developer' | 'seller';
  paidBy?: 'new_owner' | 'previous_owner';
}

export interface Buyer {
  id: string;
  fullName: string;
  guardianName?: string;
  dob?: string;
  anniversaryDate?: string;
  pan?: string;
  aadhaar?: string;
  mobile?: string;
  email?: string;
  address?: string;
  correspondenceAddress?: string;
  sharePercentage?: number | null;
  hasLogin?: boolean;
  shareToken?: string;
  jointBuyer?: {
    fullName?: string;
    guardianName?: string;
    dob?: string;
    anniversaryDate?: string;
    pan?: string;
    aadhaar?: string;
    mobile?: string;
    email?: string;
    address?: string;
    sharePercentage?: number | null;
  } | null
}

export interface ProjectInfo {
    name: string;
    address?: string;
    pincode?: string;
}

export type PropertyCategory = 'residential' | 'commercial' | 'industrial';

export interface UnitInfo {
    number: string;
    tower?: string;
    floor?: string;
    configuration?: string;
    superBuiltUpArea?: string;
    builtUpArea?: string;
    carpetArea?: string;
    phase?: string;
    propertyCategory?: PropertyCategory;
    propertyType?: string; // e.g. Flat, Plot, Villa, Shop
}

export interface Financials {
    bookingNumber?: string;
    netBasicCost?: number | null;
    plcCharges?: number | 'Inclusive' | null;
    powerBackupCharges?: number | 'Inclusive' | null;
    carParkingCharges?: number | 'Inclusive' | null;
    otherCharges?: number | 'Inclusive' | null;
    totalCostWithoutTax?: number | null;
    totalCostWithTax?: number | null;
    gstNumber?: string;
    agreementDate?: Date | null;
    registrationDate?: Date | null;
    totalDemand?: number;
    totalReceived?: number;
    balanceDue?: number;
    latePaymentFeeOutstanding?: number;
}

export type AgentCommissionStatus = 'pending_release' | 'eligible' | 'paid';

export type CommissionType = 'percentage' | 'fixed' | 'perSqFt';
export type SubAgentCommissionType = 'percentage' | 'fixed' | 'perSqFt';
export type CommissionAreaType = 'superBuiltUpArea' | 'builtUpArea' | 'carpetArea';
export type PayoutType = 'commission' | 'bonus';

export interface SubAgentPayout {
    id: string;
    subAgentId: string;
    subAgentName: string;
    amount: number;
    date: Date;
    payoutType?: PayoutType;
    referenceNumber?: string;
    notes?: string;
    bookingId?: string; 
    sourceTransactionId?: string; 
    projectName?: string;
    unitNumber?: string;
    subAgentInvoice?: { url: string; name: string } | null;
}

export type LeadSource = 'our_lead' | 'their_lead';

export interface SubAgent {
    id: string;
    name: string;
    leadSource: LeadSource;
    payouts?: SubAgentPayout[];
    onSpotCommission?: number;
    overrideRule?: {
        type: 'percentage' | 'fixed' | 'perSqFt';
        value: number;
        perSqFtAreaType?: CommissionAreaType;
    } | null;
}


export interface AgentSplit {
  id: string;
  name: string;
  userId: string;
  sharePercentage: number;
  status: AgentCommissionStatus;
  paymentDate?: Date | null;
  receipt?: { url: string; name: string } | null;
  notes?: string;
  subAgents?: SubAgent[];
  paymentReference?: string;
  shareAmount?: number;
  commissionReceived?: number;
  commissionPending?: number;
  buyerPassbackAmount?: number;
  buyerPassbackPaid?: boolean;
  buyerPassbackPayments?: InvoicePayment[];
}

export interface CommissionDeduction {
  type: 'percentage' | 'fixed' | 'perSqFt';
  value: number;
  perSqFtAreaType?: CommissionAreaType;
}

export interface Commission {
  type: CommissionType;
  value: number;
  perSqFtAreaType?: CommissionAreaType;
  payableOn: 'booking' | string; // 'booking' or a milestone.id
  agents: AgentSplit[];
  deduction?: CommissionDeduction | null;
}

export interface BookingBonus {
    amount: number;
    receivedDate: Date;
    notes?: string;
}

export interface ResaleDetails {
    previousOwnerName: string;
    previousOwnerJointName?: string;
    originalBookingId: string;
    resalePrice: number;
    resaleDate: Date;
    totalConsideration: number;
    amountPaidToSeller: number;
    developerLiabilityAssumed: number;
    previousOwnerPurchasePrice?: number;
    notes?: string;
    soldTo?: string; 
    soldToBookingId?: string;
    takeoverMilestoneName?: string;
}

export interface ResaleHistoryItem {
    buyerName: string;
    soldOn: Date;
    price: number;
}

export type BookingStatus = 'active' | 'resold' | 'cancelled';
export type BookingType = 'primary' | 'resale';

export interface Booking {
  id: string;
  userId: string;
  buyerId: string;
  jointBuyerId?: string | null;
  buyerName: string;
  bookingDate: Date | null;
  milestones: Milestone[];
  payments: Payment[];
  documents?: Document[];
  applicationForm: { url: string; name: string } | null;
  lockInExpiryDate?: Date | null;
  shareToken?: string;
  bookingBonus?: BookingBonus | null;

  projectInfo: ProjectInfo;
  unitInfo: UnitInfo;
  financials: Financials;
  commission?: Commission | null;
  
  bookingType: BookingType;
  status: BookingStatus;
  resaleDetails?: ResaleDetails | null;
  resaleHistory?: ResaleHistoryItem[];

  // Derived properties, calculated in BookingContext
  derivedTotalDue: number;
  derivedTotalPaid: number;
  derivedBalance: number;
  derivedCompletionPercentage: number;
}

export interface DetailedProgress {
  description: string;
  status: 'Completed' | 'InProgress' | 'NotStarted';
  keywords: string[];
  completionDate?: string;
}

export interface ProjectUpdate {
  id: string;
  projectName: string;
  date: Date;
  updateTitle: string;
  summary: string;
  pdfDocument: { url: string; name: string };
  detailedProgress: DetailedProgress[];
  selectedStageName?: string | null;
  stageSelectionType?: 'auto' | 'manual';
  userId: string;
}

export interface PaymentPlanStage {
  id: string;
  stage: string;
  percentage: number;
  amount?: number;
  trigger?: string;
  remarks?: string;
}

export interface PaymentPlanTemplate {
  id: string;
  name: string;
  isDefault: boolean;
  stages: PaymentPlanStage[];
}

export interface CommissionReleaseCondition {
    type: 'milestone_completed' | 'payment_received_percent';
    value?: string | number;
}

export interface CommissionReleaseRules {
    type: 'all' | 'any';
    conditions: CommissionReleaseCondition[];
}

export interface Project {
    id: string;
    name: string;
    userId: string;
    defaultCommission?: Commission;
    lockInPeriodMonths?: number;
    commissionReleaseRules?: CommissionReleaseRules;
    paymentPlanTemplates?: PaymentPlanTemplate[];
    customPropertyTypes?: {
        residential?: string[];
        commercial?: string[];
        industrial?: string[];
    };
}

export interface CommissionInvoiceBooking {
  bookingId: string;
  unitNumber: string;
  buyerName: string;
  totalCommissionDue: number;
  commissionPaidToDate: number;
  commissionToInvoice: number;
}

export interface InvoicePayment {
    id: string;
    amount: number;
    date: Date;
    referenceNumber?: string | null;
    notes?: string | null;
    grossAmount?: number;
    tdsAmount?: number;
    proofDocument?: { url: string; name: string } | null;
}

export interface CommissionInvoice {
    id: string;
    userId: string;
    invoiceTitle: string;
    invoiceDate: Date;
    status: 'draft' | 'submitted' | 'paid' | 'rejected';
    subtotal: number;
    gstAmount: number;
    totalAmount: number;
    developerName?: string;
    remarks?: string;
    bookings: CommissionInvoiceBooking[];
    dueDate?: Date;
    paidOn?: Date;
    totalPaid: number;
    balanceDue: number;
    paymentStatus: 'unpaid' | 'partial' | 'full';
    payments: InvoicePayment[];
    submissionDetails?: {
        mode: 'email' | 'manual' | 'api';
        referenceId?: string;
        submittedOn: Date;
    };
    developerCRMStatus?: 'not_sent' | 'sent' | 'acknowledged' | 'rejected_by_developer';
    crmAcknowledgementDate?: Date;
}

export type CompensationType = 'revenue_share' | 'salary' | 'hybrid';

export interface SubAgentInvoice {
    id: string;
    date: Date;
    amount: number;
    invoiceNumber?: string;
    notes?: string;
    file: {
        name: string;
        url: string;
    };
}

export interface Agent {
    id: string; // Same as user.uid
    name: string;
    email?: string;
    userId: string;
    creatorId?: string; // UID of the user who created this agent profile
    compensationType?: CompensationType;
    baseSalary?: number;
    // DEPRECATED, but kept for migration. Use primary/secondary instead.
    revenueSharePercentage?: number; 
    primaryRevenueShare?: number; // For "Our Lead"
    secondaryRevenueShare?: number; // For "Their Lead"
    salaryHurdleMultiplier?: number;
    ledger?: AgentLedgerTransaction[];
    invoices?: SubAgentInvoice[];
}

export interface AgentPerformanceData {
    id: string;
    name: string;
    isProject?: boolean; // Flag to differentiate project summaries from agent summaries
    isSuperAgent: boolean;
    userId?: string;
    totalBookings: number;
    totalSalesValue: number;
    earnedCommission: number; 
    pendingCommission: number;
    netCommission: number;
    totalCommissionReceived: number;
    lastBookingDate: Date | null;
    projects: Set<string>;
    allPayouts: ConsolidatedTransaction[];
}

export interface AgentLedgerTransaction {
    id: string;
    date: Date;
    amount: number;
    payoutType: 'commission' | 'salary';
    notes?: string;
    referenceNumber?: string;
    subAgentInvoice?: {url: string, name: string} | null;
}

export type ConsolidatedTransaction = SubAgentPayout & {
  isAllocation: boolean;
  transactionType: 'Booking-Specific' | 'General Payout' | 'Allocation' | 'Bonus';
};

export type ShareVisibility = 'private' | 'network' | 'link';
export type PossessionStatus = 'ready_to_move' | 'under_construction';


export interface AgentShare {
  id: string;
  ownerId: string;
  bookingId: string;
  
  // Denormalized data for easy display
  bookingType: BookingType;
  projectId: string;
  projectName: string;
  unitNumber: string;
  superArea?: string;
  configuration?: string;
  floor?: string;
  lockInExpiryDate?: Date | null;
  possessionStatus?: PossessionStatus;
  totalCost?: number;
  totalPaid?: number;
  developerLiabilityAssumed?: number;
  propertyCategory?: PropertyCategory;
  propertyType?: string;


  title: string;
  status: 'active' | 'inactive';
  landingPrice: number;
  buyerIncentives?: string;
  minBookingAmount?: number;
  visibility: ShareVisibility;
  
  notes?: string;
  viewCounters?: {
      link: number;
      network: 0;
  };
  
  accessList?: string[];
  shareToken?: string;
  
  createdAt: Date;
  updatedAt: Date;
  expiresAt?: Date | null;
}

export type NotificationType = 'share_invite' | 'connect_request' | 'generic';

export interface Notification {
  id: string;
  userId: string; // The user who should receive the notification
  title: string;
  message: string;
  type: NotificationType;
  relatedId: string; // ID of the share, booking, etc.
  isRead: boolean;
  createdAt: Date;
  fromAgentName?: string; // Who sent it
}

export interface Deal {
  id: string;
  userId: string;
  contactName: string;
  dealType: 'buy' | 'sell';
  note: string;
  status: 'active' | 'closed' | 'archived';
  createdAt: Date;
  updatedAt: Date;
  
  // Enhanced structured data
  budget?: { min?: number, max?: number };
  projectName?: string;
  location?: string;
  city?: string;
  state?: string;
  propertyCategory?: 'residential' | 'commercial' | 'industrial';
  propertyType?: string;
  possessionStatus?: PossessionStatus;
  bhk?: number;
  size?: { min?: number, max?: number };
  floorPreference?: { min?: number, max?: number };
  facing?: string;
  landUse?: string;
}
