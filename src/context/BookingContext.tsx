

'use client';

import React, { createContext, useContext, useState, ReactNode, useCallback, useEffect, useMemo } from "react";
import { Booking, Milestone, Payment, Commission, ProjectUpdate, Document, Buyer, Project, CommissionInvoice, InvoicePayment, CommissionReleaseCondition, CommissionReleaseRules, Agent, SubAgentPayout, SubAgent, AgentCommissionStatus, ResaleHistoryItem, AgentSplit, AgentPerformanceData, ConsolidatedTransaction, AgentLedgerTransaction, ResaleDetails, AgentShare, Notification, PossessionStatus, ShareVisibility, PropertyCategory, BookingBonus, Deal } from "@/lib/types";
import { arrayMove } from "@dnd-kit/sortable";
import { uploadFile } from "@/lib/storage";
import { extractConstructionUpdate } from "@/ai/flows/extractConstructionUpdate";
import { analyzeSignature } from "@/ai/flows/analyzeSignature";
import { db } from "@/lib/firebase";
import { collection, onSnapshot, doc, addDoc, setDoc, updateDoc, deleteDoc, writeBatch, where, query, getDocs, getDoc, arrayUnion } from "firebase/firestore";
import { withTimeout, safeParseDate, parseArea, formatDate, sanitizeForFirestore } from "@/lib/utils";
import { format, startOfDay, addMonths, isWithinInterval, subDays, differenceInDays, addDays, isAfter, isBefore } from "date-fns";
import type { DateRange } from "react-day-picker";
import { useAuth } from "./AuthContext";
import { calculateBookingCommission, getAgentCommissionStatusForBooking, recalculateMilestonesFromPayments } from "@/lib/commission-logic";

const convertTimestampsToDates = (data: any): any => {
    if (!data) return data;
    const convertedData = { ...data };

    const toDate = (value: any): Date | null => {
        if (value === undefined || value === null) return null;
        if (value && typeof value.toDate === 'function') {
            return value.toDate();
        }
        if (typeof value === 'string' || typeof value === 'number') {
            const d = new Date(value);
            if (d instanceof Date && !isNaN(d.getTime())) {
                return d;
            }
        }
        return value;
    };
    
    // Process top-level date fields
    for (const key in convertedData) {
        if (Object.prototype.hasOwnProperty.call(convertedData, key)) {
             if (['bookingDate', 'lockInExpiryDate', 'createdAt', 'updatedAt', 'expiresAt', 'date', 'invoiceDate', 'dueDate', 'paidOn', 'lastBookingDate', 'crmAcknowledgementDate', 'completionDate'].includes(key)) {
                convertedData[key] = toDate(convertedData[key]);
            }
        }
    }
    
    if (convertedData.bookingBonus) {
        convertedData.bookingBonus.receivedDate = toDate(convertedData.bookingBonus.receivedDate);
    }
    if (convertedData.resaleDetails) {
        convertedData.resaleDetails.resaleDate = toDate(convertedData.resaleDetails.resaleDate);
    }
    if (convertedData.resaleHistory) {
        convertedData.resaleHistory = convertedData.resaleHistory.map((item: any) => ({ ...item, soldOn: toDate(item.soldOn) }));
    }
    if (convertedData.financials) {
        convertedData.financials.agreementDate = toDate(convertedData.financials.agreementDate);
        convertedData.financials.registrationDate = toDate(convertedData.financials.registrationDate);
    }
    if (convertedData.milestones) {
        convertedData.milestones = convertedData.milestones.map((m: any) => ({ ...m, date: toDate(m.date), completionDate: toDate(m.completionDate) }));
    }
    if (convertedData.payments) {
        convertedData.payments = convertedData.payments.map((p: any) => ({ ...p, date: toDate(p.date) }));
    }
    if (convertedData.commission?.agents) {
        convertedData.commission.agents = convertedData.commission.agents.map((a: any) => {
            let updatedAgent = { ...a, paymentDate: toDate(a.paymentDate) };
            if (updatedAgent.subAgents) {
              updatedAgent.subAgents = updatedAgent.subAgents.map((sa: any) => {
                if (sa.payouts) {
                  sa.payouts = sa.payouts.map((p: any) => ({...p, date: toDate(p.date)}));
                }
                return sa;
              });
            }
            return updatedAgent;
        });
    }
     if (convertedData.submissionDetails) {
        convertedData.submissionDetails.submittedOn = toDate(convertedData.submissionDetails.submittedOn);
    }
    if (Array.isArray(convertedData.ledger)) {
        convertedData.ledger = convertedData.ledger.map((t: any) => ({...t, date: toDate(t.date)}));
    }

    return convertedData;
};

interface BookingContextType {
  bookings: Booking[];
  buyers: Buyer[];
  projects: Project[];
  agents: Agent[];
  deals: Deal[];
  projectUpdates: ProjectUpdate[];
  commissionInvoices: CommissionInvoice[];
  agentShares: AgentShare[];
  notifications: Notification[];
  addBooking: (bookingData: Omit<Booking, 'id' | 'buyerId' | 'jointBuyerId' | 'buyerName' | 'userId' | 'derivedTotalDue' | 'derivedTotalPaid' | 'derivedBalance' | 'derivedCompletionPercentage' | 'shareToken'>, buyerData: Omit<Buyer, 'id'>, resaleData?: Partial<ResaleDetails>) => Promise<void>;
  resellBooking: (originalBookingId: string, newBuyerData: Partial<Omit<Buyer, 'id'>>, resaleFinancials: Pick<ResaleDetails, 'amountPaidToSeller' | 'developerLiabilityAssumed' | 'totalConsideration' | 'previousOwnerJointName' | 'previousOwnerPurchasePrice'>, resaleDate: Date, takeoverMilestoneId?: string) => Promise<string>;
  getBookingById: (id: string) => Booking | undefined;
  getBuyerById: (id: string) => Promise<Buyer | undefined>;
  getBookingsByBuyerId: (buyerId: string) => Booking[];
  getBookingsByProjectName: (projectName: string) => Booking[];
  getMilestonesForBooking: (bookingId: string) => Milestone[];
  updateBookingDetails: (bookingId: string, bookingData: Partial<Booking>, buyerData: Partial<Omit<Buyer, 'id'>>) => Promise<void>;
  generateShareTokenForBooking: (bookingId: string) => Promise<string>;
  prepareDuplicate: (bookingId: string) => void;
  updateMilestone: (bookingId: string, milestoneId: string, data: Partial<Milestone>) => Promise<void>;
  addMilestone: (bookingId: string, milestoneData: Omit<Milestone, 'id'>[]) => Promise<void>;
  generateResaleTasks: (bookingId: string) => Promise<void>;
  deleteMilestone: (bookingId: string, milestoneId: string) => Promise<void>;
  deleteBooking: (bookingId: string) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  reorderMilestones: (milestones: Milestone[], oldIndex: number, newIndex: number, setter: (milestones: Milestone[]) => void) => void;
  addPayment: (bookingId: string, paymentsData: Omit<Payment, "id">[], document?: { url: string; name: string } | null) => Promise<void>;
  updatePayment: (bookingId: string, updatedPayment: Payment) => Promise<void>;
  deletePayment: (bookingId: string, paymentId: string) => Promise<void>;
  recordBookingBonus: (bookingId: string, bonusData: BookingBonus | null) => Promise<void>;
  updateCommission: (bookingId: string, commissionData: Commission) => Promise<void>;
  updateCommissionStatus: (bookingId: string, agentId: string, newStatus: "paid" | "eligible", isSubAgent: boolean, subAgentName?: string) => Promise<void>;
  recordSubAgentPayout: (bookingId: string, superAgentId: string, subAgentId: string, payoutData: Omit<SubAgentPayout, 'id' | 'subAgentId' | 'subAgentName'>) => Promise<void>;
  recordGeneralPayout: (payoutData: {amount: number, date: Date, referenceNumber?: string, notes?: string, payoutType: 'commission' | 'salary', subAgentInvoice?: {url: string, name: string} | null}, subAgentId: string) => Promise<void>;
  updateSubAgentPayout: (bookingId: string, superAgentId: string, updatedPayout: SubAgentPayout) => Promise<void>;
  deleteSubAgentPayout: (bookingId: string, superAgentId: string, payoutId: string) => Promise<void>;
  deleteGeneralPayout: (sourceTransactionId: string) => Promise<void>;
  markBuyerPassbackAsPaid: (bookingId: string, agentId: string, paymentDetails: Omit<InvoicePayment, 'id'>) => Promise<void>;
  addDeal: (dealData: Omit<Deal, 'id' | 'userId' | 'status' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateDeal: (dealId: string, dealData: Partial<Deal>) => Promise<void>;
  updateDealStatus: (dealId: string, status: Deal['status']) => Promise<void>;
  deleteDeal: (dealId: string) => Promise<void>;
  updateCurrentAgentProfile: (newName: string) => Promise<void>;
  getMilestonesByProject: (projectName: string) => string[];
  addProjectUpdate: (projectName: string, file: File, manualStage?: { stageName: string, markAsComplete: boolean, completionDate?: Date }) => Promise<void>;
  uploadAndAnalyzeDocument: (bookingId: string, docName: string, file: File, buyer: Buyer) => Promise<void>;
  updateDocumentStatus: (bookingId: string, docId: string, newStatus: Document['status']) => Promise<void>;
  updateProjectDefaults: (projectId: string, projectName: string, defaults: Partial<Pick<Project, 'lockInPeriodMonths' | 'defaultCommission' | 'commissionReleaseRules' | 'customPropertyTypes'>>) => Promise<void>;
  applyProjectDefaultsToExistingBookings: (projectId: string) => Promise<void>;
  getInvoiceById: (id: string) => CommissionInvoice | undefined;
  addCommissionInvoice: (invoiceData: Omit<CommissionInvoice, 'id'>) => Promise<void>;
  submitInvoice: (invoiceId: string, submissionDetails: CommissionInvoice['submissionDetails']) => Promise<void>;
  deleteInvoice: (invoiceId: string) => Promise<void>;
  recordInvoicePayment: (invoiceId: string, payment: Omit<InvoicePayment, 'id'>) => Promise<void>;
  updateInvoicePayment: (invoiceId: string, payment: InvoicePayment) => Promise<void>;
  deleteInvoicePayment: (invoiceId: string, paymentId: string) => Promise<void>;
  addAgent: (agentData: Omit<Agent, 'id' | 'creatorId'>) => Promise<string>;
  updateAgentProfile: (agentId: string, agentData: Partial<Agent>) => Promise<void>;
  deleteAgent: (agentId: string) => Promise<void>;
  getAgentCommissionStatus: (booking: Booking, agentId: string, project?: Project) => AgentCommissionStatus;
  mergeBuyers: (masterProfile: Buyer, profilesToDelete: Buyer[]) => Promise<void>;
  mergeProjects: (masterProject: Project, projectsToDelete: Project[]) => Promise<void>;
  createAgentShare: (booking: Booking, shareDetails: Omit<AgentShare, 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'viewCounters' | 'shareToken' | 'status' | 'bookingId' | 'projectId' | 'projectName' | 'unitNumber' | 'superArea' | 'configuration' | 'floor' | 'lockInExpiryDate' | 'possessionStatus' | 'bookingType' | 'totalCost' | 'totalPaid' | 'developerLiabilityAssumed' | 'propertyCategory' | 'propertyType'>) => Promise<void>;
  getShareById: (shareId: string) => Promise<AgentShare | null>;
  syncShareDetails: (shareId: string) => Promise<void>;
  sendConnectRequest: (shareId: string, ownerId: string, requesterName: string) => Promise<void>;
  updateAgentShareStatus: (shareId: string, status: 'active' | 'inactive') => Promise<void>;
  markNotificationsAsRead: () => Promise<void>;
  isLoading: boolean;
  useAgentPerformanceData: () => AgentPerformanceData[];
}

const BookingContext = createContext<BookingContextType | undefined>(undefined);

const fileToDataUri = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
};

export const BookingProvider = ({ children }: { children: ReactNode }) => {
  const { user, loading: authLoading, createBuyerAuthAccount, isUserAgent } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [buyers, setBuyers] = useState<Buyer[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [projectUpdates, setProjectUpdates] = useState<ProjectUpdate[]>([]);
  const [commissionInvoices, setCommissionInvoices] = useState<CommissionInvoice[]>([]);
  const [agentShares, setAgentShares] = useState<AgentShare[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const enrichedBookings = useMemo(() => {
    return bookings.map(b => {
        const derivedTotalDue = b.bookingType === 'resale'
            ? (b.resaleDetails?.totalConsideration || b.financials?.totalCostWithTax || 0)
            : (b.financials?.totalCostWithTax || 0);

        const paymentsForCurrentOwner = (b.payments || []).filter(p => {
            if (b.bookingType === 'primary') return true;
            // Resale logic:
            if (p.paidBy === 'previous_owner') return false; // Ignore seller payments
            if (p.paidBy === 'new_owner') return true; // Always include new owner payments
            // Fallback for older data: associate payment with current owner if paidBy is not set
            return !p.paidBy;
        });

        const derivedTotalPaid = paymentsForCurrentOwner.reduce((sum, p) => sum + (p.grossAmount ?? p.amount), 0);
        const derivedBalance = derivedTotalDue - derivedTotalPaid;
        const derivedCompletionPercentage = derivedTotalDue > 0 ? Math.min((derivedTotalPaid / derivedTotalDue) * 100, 100) : 0;

        const shareToken = b.shareToken || `placeholder_${b.id}`;

        return {
            ...b,
            shareToken,
            derivedTotalDue,
            derivedTotalPaid,
            derivedBalance,
            derivedCompletionPercentage
        };
    });
}, [bookings]);

    
    useEffect(() => {
        if (authLoading || isUserAgent === null || !db) {
            return; 
        }

        setIsLoading(true);
        let unsubscribers: (() => void)[] = [];

        if (user) {
            if (isUserAgent) {
                const agentCollections = [
                    { path: "bookings", setter: setBookings, constraints: [where("userId", "==", user.uid)] },
                    { path: "projects", setter: setProjects, constraints: [where("userId", "==", user.uid)] },
                    { path: "deals", setter: setDeals, constraints: [where("userId", "==", user.uid)] },
                    { path: "commissionInvoices", setter: setCommissionInvoices, constraints: [where("userId", "==", user.uid)] },
                    { path: "projectUpdates", setter: setProjectUpdates, constraints: [where("userId", "==", user.uid)] },
                    { path: "notifications", setter: setNotifications, constraints: [where("userId", "==", user.uid)] },
                    { path: "buyers", setter: setBuyers },
                    { path: "agents", setter: setAgents },
                    { path: "agentShares", setter: setAgentShares },
                ];
                unsubscribers = agentCollections.map(({ path, setter, constraints }) => {
                    const q = constraints ? query(collection(db, path), ...constraints) : collection(db, path);
                    return onSnapshot(q, (snapshot) => {
                        const data = snapshot.docs.map(doc => convertTimestampsToDates({ id: doc.id, ...doc.data() }));
                        setter(data as any); // Cast as any because setters have different types
                    }, (error) => console.error(`Error fetching agent ${path}:`, error));
                });
            } else { // It's a buyer
                 const buyerQuery = query(
                    collection(db, "buyers"), 
                    where("email", "==", user.email)
                );

                const buyerUnsub = onSnapshot(buyerQuery, async (buyerSnapshot) => {
                    if (!buyerSnapshot.empty) {
                        const buyerData = buyerSnapshot.docs[0].data() as Buyer;
                        
                        const bookingsPrimaryQuery = query(collection(db, "bookings"), where("buyerId", "==", buyerData.id));
                        const bookingsJointQuery = query(collection(db, "bookings"), where("jointBuyerId", "==", buyerData.id));

                        const primaryDocs = await getDocs(bookingsPrimaryQuery);
                        const jointDocs = await getDocs(bookingsJointQuery);
                        
                        const allBookingsMap = new Map();
                        primaryDocs.forEach(doc => allBookingsMap.set(doc.id, convertTimestampsToDates({id: doc.id, ...doc.data()})));
                        jointDocs.forEach(doc => allBookingsMap.set(doc.id, convertTimestampsToDates({id: doc.id, ...doc.data()})));
                        
                        setBookings(Array.from(allBookingsMap.values()));
                        setBuyers([buyerData]);

                        const projectNames = Array.from(new Set(Array.from(allBookingsMap.values()).map((b: any) => b.projectInfo.name)));
                        if (projectNames.length > 0) {
                            const projectUpdatesQuery = query(collection(db, "projectUpdates"), where("projectName", "in", projectNames));
                            const updatesUnsub = onSnapshot(projectUpdatesQuery, (updatesSnapshot) => {
                                setProjectUpdates(updatesSnapshot.docs.map(doc => convertTimestampsToDates({id: doc.id, ...doc.data()})));
                            });
                            unsubscribers.push(updatesUnsub);
                        }
                    } else {
                        // Handle case where no buyer profile matches the authenticated email
                        setBookings([]);
                        setBuyers([]);
                        setProjectUpdates([]);
                    }
                }, (error) => console.error("Error fetching buyer profile:", error));
                unsubscribers.push(buyerUnsub);
            }
        } else {
             // Not logged in, clear all data
            setBookings([]);
            setBuyers([]);
            setProjects([]);
            setAgents([]);
            setProjectUpdates([]);
            setCommissionInvoices([]);
            setAgentShares([]);
            setNotifications([]);
            setDeals([]);
        }

        const loadingTimeout = setTimeout(() => setIsLoading(false), 2500);

        return () => {
            unsubscribers.forEach(unsub => unsub());
            clearTimeout(loadingTimeout);
        };
    }, [user, authLoading, isUserAgent]);

    const useAgentPerformanceData = useCallback((): AgentPerformanceData[] => {
        return useMemo(() => {
            if (!user?.uid || agents.length === 0) return [];
        
            const perfMap = new Map<string, AgentPerformanceData>();
        
            // Initialize map with all agents and projects
            agents.forEach(agent => {
                perfMap.set(agent.id, {
                    id: agent.id, name: agent.name, userId: agent.userId,
                    isSuperAgent: agent.userId === user?.uid,
                    totalBookings: 0, totalSalesValue: 0, earnedCommission: 0,
                    pendingCommission: 0, netCommission: 0, totalCommissionReceived: 0,
                    lastBookingDate: null, projects: new Set(), allPayouts: []
                });
            });
            projects.forEach(project => {
                perfMap.set(project.id, {
                    id: project.id, name: project.name, isProject: true,
                    isSuperAgent: false,
                    totalBookings: 0, totalSalesValue: 0, earnedCommission: 0,
                    pendingCommission: 0, netCommission: 0, totalCommissionReceived: 0,
                    lastBookingDate: null, projects: new Set(), allPayouts: []
                });
            });
        
            // Accumulate total payable commission for each sub-agent
            const subAgentTotalCommissionDue = new Map<string, number>();

            bookings.forEach(booking => {
                if (booking.status === 'cancelled' || booking.status === 'resold') return;
                
                const commissionDetails = calculateBookingCommission(booking, projects, agents);
                if (!commissionDetails) return;
        
                commissionDetails.agents.forEach(agentShare => {
                    agentShare.subAgents?.forEach(subAgentShare => {
                        const currentTotal = subAgentTotalCommissionDue.get(subAgentShare.id) || 0;
                        subAgentTotalCommissionDue.set(subAgentShare.id, currentTotal + subAgentShare.payableAmount);
                    });
                });
            });

            // Process main performance data
            bookings.forEach(booking => {
                if (booking.status === 'cancelled' || booking.status === 'resold') return;
                
                const commissionDetails = calculateBookingCommission(booking, projects, agents);
                if (!commissionDetails) return;
        
                const projectPerf = perfMap.get(projects.find(p => p.name === booking.projectInfo.name)?.id || '');
                if (projectPerf) {
                    projectPerf.totalBookings += 1;
                    projectPerf.totalSalesValue += booking.derivedTotalDue || 0;
                    projectPerf.netCommission += commissionDetails.netCommission || 0;
                    if (!projectPerf.lastBookingDate || (booking.bookingDate && isAfter(new Date(booking.bookingDate), new Date(projectPerf.lastBookingDate!)))) {
                        projectPerf.lastBookingDate = booking.bookingDate;
                    }
                }
                
                commissionDetails.agents.forEach(agentShare => {
                    const mainAgentPerf = perfMap.get(agentShare.id);
                    if (mainAgentPerf && mainAgentPerf.userId === user.uid) {
                        mainAgentPerf.netCommission += agentShare.netPayable;
                    }
        
                    agentShare.subAgents?.forEach(subAgentShare => {
                        const subAgentPerf = perfMap.get(subAgentShare.id);
                        if (subAgentPerf) {
                            subAgentPerf.totalBookings += 1;
                            subAgentPerf.projects.add(booking.projectInfo.name);
                             if (!subAgentPerf.lastBookingDate || (booking.bookingDate && isAfter(new Date(booking.bookingDate), new Date(subAgentPerf.lastBookingDate!)))) {
                                subAgentPerf.lastBookingDate = booking.bookingDate;
                            }
                        }
                    });
                });
            });
            
            // Add released commission and calculate final pending amount
            agents.forEach(agent => {
                const agentPerf = perfMap.get(agent.id);
                if (agentPerf && agent.ledger && agent.ledger.length > 0) {
                     const ledgerTotal = agent.ledger.reduce((sum, t) => sum + t.amount, 0);
                     agentPerf.earnedCommission = ledgerTotal;
                }
                if (agentPerf) {
                    const totalDue = subAgentTotalCommissionDue.get(agent.id) || 0;
                    agentPerf.pendingCommission = totalDue - agentPerf.earnedCommission;
                }
            });
        
            return Array.from(perfMap.values());
        }, [bookings, agents, projects, user]);
    }, [bookings, agents, projects, user]);


  const getBuyerById = useCallback(async (id: string): Promise<Buyer | undefined> => {
    if (!id) {
        return undefined;
    }
    if (buyers.length > 0) {
      const buyer = buyers.find((b) => b.id === id);
      if (buyer) return buyer;
    }

    if (db) {
      try {
        const buyerRef = doc(db, "buyers", id);
        const buyerSnap = await getDoc(buyerRef);
        if (buyerSnap.exists()) {
            const fetchedBuyer = convertTimestampsToDates({ id: buyerSnap.id, ...buyerSnap.data() }) as Buyer;
            setBuyers(prev => {
                const existing = prev.find(b => b.id === id);
                if (existing) return prev;
                return [...prev, fetchedBuyer];
            });
            return fetchedBuyer;
        }
      } catch (error) {
          console.error("Error fetching buyer by ID:", error);
      }
    }
    return undefined;
  }, [buyers]);
  
  const getBookingById = useCallback((id: string) => {
    return enrichedBookings.find((b) => b.id === id);
  }, [enrichedBookings]);

  const getMilestonesForBooking = useCallback((bookingId: string): Milestone[] => {
    const booking = bookings.find(b => b.id === bookingId);
    return booking ? booking.milestones : [];
  }, [bookings]);
  
  const getAgentCommissionStatus = useCallback((booking: Booking, agentId: string, project?: Project): AgentCommissionStatus => {
    return getAgentCommissionStatusForBooking(booking, agentId, project);
  }, []);
  

    const getBookingsByBuyerId = useCallback((buyerId: string): Booking[] => {
        return enrichedBookings.filter(b => b.buyerId === buyerId || b.jointBuyerId === buyerId);
    }, [enrichedBookings]);

    const getBookingsByProjectName = useCallback((projectName: string): Booking[] => {
        return enrichedBookings.filter(b => b.projectInfo.name === projectName);
    }, [enrichedBookings]);
  
    const addBooking = useCallback(async (bookingData: Omit<Booking, 'id' | 'buyerId' | 'jointBuyerId' | 'buyerName' | 'userId' | 'derivedTotalDue' | 'derivedTotalPaid' | 'derivedBalance' | 'derivedCompletionPercentage' | 'shareToken'>, buyerData: Omit<Buyer, 'id'>, resaleData?: Partial<ResaleDetails>) => {
        if (!db || !user) {
        throw new Error("Database not initialized or user not logged in.");
        }
        const batch = writeBatch(db);

        const normalizedProjectName = bookingData.projectInfo.name.trim().toLowerCase();
        const normalizedUnitNumber = bookingData.unitInfo.number.trim().toLowerCase();

        if (bookingData.bookingType === 'primary' && normalizedProjectName && normalizedUnitNumber) {
            const isDuplicate = bookings.some(
                b => b.projectInfo.name.trim().toLowerCase() === normalizedProjectName &&
                    b.unitInfo.number.trim().toLowerCase() === normalizedUnitNumber &&
                    b.status === 'active'
            );

            if (isDuplicate) {
                throw new Error(`This unit (${bookingData.unitInfo.number}) is already active in project '${bookingData.projectInfo.name}'.`);
            }
        }
        
        let buyerId = '';
        const buyerName = buyerData.fullName;
        const pan = buyerData.pan;
        
        if (pan) {
            const q = query(collection(db, "buyers"), where("pan", "==", pan));
            const querySnapshot = await getDocs(q);
            if (!querySnapshot.empty) {
                buyerId = querySnapshot.docs[0].id;
                const buyerDocRef = doc(db, "buyers", buyerId);
                batch.set(buyerDocRef, sanitizeForFirestore(buyerData), { merge: true });
            }
        }
        
        if (!buyerId) {
            const newBuyerRef = doc(collection(db, "buyers"));
            buyerId = newBuyerRef.id;
            batch.set(newBuyerRef, { ...sanitizeForFirestore(buyerData), id: buyerId });
            
            if (buyerData.email && buyerData.pan) {
                await createBuyerAuthAccount(buyerData.email, buyerData.pan, buyerId); 
            } else {
                console.warn("Cannot create buyer auth account: Email or PAN is missing.");
            }
        }

        const projectQuery = query(collection(db, "projects"), where("name", "==", bookingData.projectInfo.name), where("userId", "==", user.uid));
        const projectSnapshot = await getDocs(projectQuery);
        let project: Project | null = null;
        if (projectSnapshot.empty) {
            const newProjectRef = doc(collection(db, "projects"));
            const newProjectData = { 
              name: bookingData.projectInfo.name, 
              userId: user.uid,
              customPropertyTypes: {
                [bookingData.unitInfo.propertyCategory!]: bookingData.unitInfo.propertyType ? [bookingData.unitInfo.propertyType] : []
              }
            };
            batch.set(newProjectRef, sanitizeForFirestore(newProjectData));
            project = { id: newProjectRef.id, ...newProjectData };
        } else {
            const projectDoc = projectSnapshot.docs[0];
            project = { id: projectDoc.id, ...projectDoc.data() } as Project;
            
            // Update custom property types if a new one was added
            const category = bookingData.unitInfo.propertyCategory;
            const type = bookingData.unitInfo.propertyType;
            if (category && type) {
                const currentTypes = project.customPropertyTypes?.[category] || [];
                if (!currentTypes.includes(type)) {
                    const updatedCustomTypes = {
                        ...project.customPropertyTypes,
                        [category]: [...new Set([...currentTypes, type])]
                    };
                    batch.update(projectDoc.ref, { customPropertyTypes: sanitizeForFirestore(updatedCustomTypes) });
                }
            }
        }

        if (!bookingData.commission?.value && project?.defaultCommission) {
            bookingData.commission = project.defaultCommission;
        }
        
        if (bookingData.lockInExpiryDate === undefined && project?.lockInPeriodMonths && project.lockInPeriodMonths > 0 && bookingData.bookingDate) {
        bookingData.lockInExpiryDate = addMonths(bookingData.bookingDate, project.lockInPeriodMonths);
        }

        let jointBuyerId: string | undefined = undefined;
        if (buyerData.jointBuyer?.pan) {
            const q = query(collection(db, "buyers"), where("pan", "==", buyerData.jointBuyer.pan));
            const querySnapshot = await getDocs(q);
            if (!querySnapshot.empty) {
                jointBuyerId = querySnapshot.docs[0].id;
            }
        }
        
        const documents = [...(bookingData.documents || [])];
        if (bookingData.applicationForm) {
        documents.push({
            id: 'application-form',
            name: 'Application Form',
            url: bookingData.applicationForm.url,
            status: 'Fully Executed', 
            uploadedAt: new Date(),
        });
        }

        const newBookingPayload: Omit<Booking, 'id'> = {
            ...bookingData,
            documents,
            buyerId,
            jointBuyerId,
            buyerName,
            userId: user.uid,
            shareToken: Math.random().toString(36).substring(2),
            resaleDetails: resaleData || null,
            derivedTotalDue: 0,
            derivedTotalPaid: 0,
            derivedBalance: 0,
            derivedCompletionPercentage: 0,
        };
        
        const newBookingRef = doc(collection(db, "bookings"));
        batch.set(newBookingRef, sanitizeForFirestore(newBookingPayload));

        await batch.commit();

    }, [bookings, user, createBuyerAuthAccount]);

    const resellBooking = useCallback(async (originalBookingId: string, newBuyerData: Partial<Omit<Buyer, 'id'>>, resaleFinancials: Pick<ResaleDetails, 'amountPaidToSeller' | 'developerLiabilityAssumed' | 'totalConsideration' | 'previousOwnerJointName' | 'previousOwnerPurchasePrice'>, resaleDate: Date, takeoverMilestoneId?: string) => {
        if (!db || !user) throw new Error("Database not connected.");

        const batch = writeBatch(db);
        const originalBooking = getBookingById(originalBookingId);
        if (!originalBooking) throw new Error("Original booking not found");
        const originalBuyer = await getBuyerById(originalBooking.buyerId);
        if (!originalBuyer) throw new Error("Original buyer not found");

        let newBuyerId = '';
        if (newBuyerData.pan) {
            const q = query(collection(db, "buyers"), where("pan", "==", newBuyerData.pan));
            const querySnapshot = await getDocs(q);
            if (!querySnapshot.empty) newBuyerId = querySnapshot.docs[0].id;
        }
        if (!newBuyerId) {
            const newBuyerRef = doc(collection(db, "buyers"));
            newBuyerId = newBuyerRef.id;
            batch.set(newBuyerRef, sanitizeForFirestore({ ...newBuyerData, id: newBuyerId }));
            if (newBuyerData.email && newBuyerData.pan) {
                await createBuyerAuthAccount(newBuyerData.email, newBuyerData.pan, newBuyerId);
            }
        }

        const newBookingRef = doc(collection(db, "bookings"));
        
        const takeoverMilestone = takeoverMilestoneId ? originalBooking.milestones.find(m => m.id === takeoverMilestoneId) : undefined;
        const takeoverIndex = takeoverMilestone ? originalBooking.milestones.findIndex(m => m.id === takeoverMilestoneId) : -1;
        
        const updatedMilestones = originalBooking.milestones.map((m, index) => {
            if (takeoverIndex !== -1 && index < takeoverIndex) {
                return { ...m, completed: true, paidBy: 'previous_owner' as const };
            }
            return { ...m, completed: false, amountReceived: 0, paidBy: 'new_owner' as const };
        });

        if (resaleFinancials.amountPaidToSeller > 0) {
            const sellerPaymentMilestone: Milestone = {
                id: `milestone_seller_${Date.now()}`,
                name: 'Payment to Previous Owner',
                date: resaleDate,
                taskType: 'Payment',
                amountDue: resaleFinancials.amountPaidToSeller,
                completed: false, 
                sequenceIndex: -1,
                assignedTo: 'Agent',
                amountReceived: 0, 
                percentage: null,
                reminderEnabled: false, 
                reminderDays: null,
            };
            updatedMilestones.unshift(sellerPaymentMilestone);
        }

        const newBooking: Omit<Booking, 'id'> = {
            ...originalBooking,
            buyerId: newBuyerId,
            jointBuyerId: undefined,
            buyerName: newBuyerData.fullName!,
            bookingType: 'resale',
            status: 'active',
            bookingDate: resaleDate, 
            payments: [], 
            milestones: updatedMilestones,
            shareToken: Math.random().toString(36).substring(2),
            resaleHistory: [
                ...(originalBooking.resaleHistory || []),
                {
                    buyerName: originalBuyer.fullName,
                    price: originalBooking.derivedTotalDue,
                    soldOn: resaleDate,
                }
            ],
            resaleDetails: {
                ...resaleFinancials,
                previousOwnerName: originalBuyer.fullName,
                originalBookingId: originalBookingId,
                resalePrice: resaleFinancials.totalConsideration,
                resaleDate: resaleDate,
                takeoverMilestoneName: takeoverMilestone?.name,
            },
            derivedTotalDue: 0,
            derivedTotalPaid: 0,
            derivedBalance: 0,
            derivedCompletionPercentage: 0,
        };
        batch.set(newBookingRef, sanitizeForFirestore(newBooking));

        const oldBookingRef = doc(db, 'bookings', originalBookingId);
        batch.update(oldBookingRef, sanitizeForFirestore({
            status: 'resold',
            'resaleDetails.soldTo': newBuyerData.fullName,
            'resaleDetails.soldToBookingId': newBookingRef.id,
            'resaleDetails.resalePrice': resaleFinancials.totalConsideration,
            'resaleDetails.resaleDate': resaleDate,
        }));
        
        await batch.commit();
        return newBookingRef.id;
    }, [getBookingById, getBuyerById, user, createBuyerAuthAccount]);
    
    const updateBookingDetails = useCallback(async (bookingId: string, bookingUpdateData: Partial<Booking>, buyerData: Partial<Omit<Buyer, 'id'>>) => {
        if (!db) throw new Error("Database not connected.");
        const booking = await getBookingById(bookingId);
        if (!booking) throw new Error("Booking not found.");

        const batch = writeBatch(db);
        const bookingRef = doc(db, 'bookings', bookingId);
        const buyerRef = doc(db, 'buyers', booking.buyerId);
        
        if (bookingUpdateData.bookingDate && booking.bookingDate && bookingUpdateData.bookingDate.getTime() !== new Date(booking.bookingDate).getTime()) {
            const oldDate = new Date(booking.bookingDate);
            const newDate = new Date(bookingUpdateData.bookingDate);
            const updatedMilestones = booking.milestones.map(m => {
                if (m.date) {
                    const diff = differenceInDays(new Date(m.date), oldDate);
                    return { ...m, date: addDays(newDate, diff) };
                }
                return m;
            });
            bookingUpdateData.milestones = updatedMilestones;
        }

        if (buyerData.hasOwnProperty('jointBuyer') && buyerData.jointBuyer === null) {
            bookingUpdateData.jointBuyerId = undefined;
        }

        batch.update(bookingRef, sanitizeForFirestore(bookingUpdateData));
        batch.update(buyerRef, sanitizeForFirestore(buyerData));
        
        await batch.commit();
    }, [getBookingById]);
    
    const generateShareTokenForBooking = useCallback(async (bookingId: string): Promise<string> => {
        if (!db) throw new Error("Database not connected.");
        const bookingRef = doc(db, 'bookings', bookingId);
        const newShareToken = Math.random().toString(36).substring(2);
        await updateDoc(bookingRef, { shareToken: newShareToken });
        setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, shareToken: newShareToken } : b));
        return newShareToken;
    }, []);

    const prepareDuplicate = useCallback((bookingId: string) => {
        const booking = getBookingById(bookingId);
        if (booking) {
            const newBookingData = { ...booking, id: `new_booking_${Date.now()}` };
            localStorage.setItem("duplicateBooking", JSON.stringify(newBookingData));
        }
    }, [getBookingById]);

    const updateMilestone = useCallback(async (bookingId: string, milestoneId: string, data: Partial<Milestone>) => {
        if (!db) return;
        const bookingRef = doc(db, "bookings", bookingId);
        const booking = getBookingById(bookingId);
        if (!booking) return;

        const updatedMilestones = booking.milestones.map(m => 
            m.id === milestoneId ? { ...m, ...data } : m
        );
        await updateDoc(bookingRef, { milestones: sanitizeForFirestore(updatedMilestones) });
    }, [getBookingById]);
    
    const addMilestone = useCallback(async (bookingId: string, milestoneData: Omit<Milestone, 'id'>[]) => {
      if (!db) throw new Error("Database not connected.");
      const bookingRef = doc(db, 'bookings', bookingId);
      const booking = getBookingById(bookingId);
      if (!booking) throw new Error("Booking not found");
      
      const newMilestones = milestoneData.map((m, index) => ({
          ...m,
          id: `milestone_${Date.now()}_${index}`,
      }));

      await updateDoc(bookingRef, {
        milestones: sanitizeForFirestore([...booking.milestones, ...newMilestones])
      });
    }, [getBookingById]);

    const generateResaleTasks = useCallback(async (bookingId: string) => {
        const booking = getBookingById(bookingId);
        if (!booking || booking.bookingType !== 'resale' || !booking.resaleDetails) {
            throw new Error("This is not a valid resale booking or details are missing.");
        }
        if (booking.milestones.length > 0) {
            throw new Error("Tasks already exist for this booking.");
        }
        const { resaleDetails } = booking;
        const tasks: Omit<Milestone, 'id'>[] = [
            {
                name: 'Payment to Previous Owner',
                date: resaleDetails.resaleDate,
                taskType: 'Payment',
                amountDue: resaleDetails.amountPaidToSeller,
                completed: false, sequenceIndex: 0, assignedTo: 'Agent',
                amountReceived: 0, percentage: null, reminderEnabled: false, reminderDays: null,
            },
            {
                name: 'Developer Liability',
                date: null,
                taskType: 'Payment',
                amountDue: resaleDetails.developerLiabilityAssumed,
                completed: false, sequenceIndex: 1, assignedTo: 'Agent',
                amountReceived: 0, percentage: null, reminderEnabled: false, reminderDays: null,
            }
        ];
        await addMilestone(bookingId, tasks);
    }, [addMilestone, getBookingById]);
    
    const deleteMilestone = useCallback(async (bookingId: string, milestoneId: string) => {
        if (!db) return;
        const bookingRef = doc(db, "bookings", bookingId);
        const booking = getBookingById(bookingId);
        if (!booking) return;

        const updatedMilestones = booking.milestones.filter(m => m.id !== milestoneId);
        await updateDoc(bookingRef, { milestones: sanitizeForFirestore(updatedMilestones) });
    }, [getBookingById]);
    
    const deleteBooking = useCallback(async (bookingId: string) => {
        if (!db) throw new Error("Database not connected.");
        const bookingDocRef = doc(db, "bookings", bookingId);
        await updateDoc(bookingDocRef, { status: 'cancelled' });
    }, []);

    const reorderMilestones = useCallback((milestones: Milestone[], oldIndex: number, newIndex: number, setter: (milestones: Milestone[]) => void) => {
        const reordered = arrayMove(milestones, oldIndex, newIndex);
        setter(reordered.map((item, index) => ({ ...item, sequenceIndex: index })));
    }, []);
    
    const addPayment = useCallback(async (bookingId: string, paymentsData: Omit<Payment, "id">[], document?: { url: string; name: string } | null) => {
        if (!db) throw new Error("Database not connected.");
        
        const bookingRef = doc(db, 'bookings', bookingId);
        const booking = getBookingById(bookingId);
        if (!booking) throw new Error("Booking not found");

        const newPayments: Payment[] = paymentsData.map((p, index) => ({
            ...p,
            id: `payment_${Date.now()}_${index}`,
            paidBy: 'new_owner', 
        }));

        const updatedPayments = [...(booking.payments || []), ...newPayments];
        const updatedDocuments = [...(booking.documents || [])];

        if (document) {
            updatedDocuments.push({
                id: `doc_${Date.now()}`,
                name: document.name,
                status: 'Fully Executed', 
                uploadedAt: new Date(),
            });
        }
        
        const buyer = await getBuyerById(booking.buyerId);
        const recalculatedMilestones = recalculateMilestonesFromPayments({ ...booking, payments: updatedPayments }, buyer);
        
        await updateDoc(bookingRef, {
            payments: sanitizeForFirestore(updatedPayments),
            documents: sanitizeForFirestore(updatedDocuments),
            milestones: sanitizeForFirestore(recalculatedMilestones),
        });
    }, [getBookingById, getBuyerById]);
    
    const updatePayment = useCallback(async (bookingId: string, updatedPayment: Payment) => {
        if (!db) return;
        const bookingRef = doc(db, 'bookings', bookingId);
        const booking = getBookingById(bookingId);
        if (!booking) return;

        const updatedPayments = booking.payments.map(p => p.id === updatedPayment.id ? { ...updatedPayment, paidBy: 'new_owner' } : p);
        
        const buyer = await getBuyerById(booking.buyerId);
        const recalculatedMilestones = recalculateMilestonesFromPayments({ ...booking, payments: updatedPayments }, buyer);
        
        await updateDoc(bookingRef, {
            payments: sanitizeForFirestore(updatedPayments),
            milestones: sanitizeForFirestore(recalculatedMilestones),
        });
    }, [getBookingById, getBuyerById]);

    const deletePayment = useCallback(async (bookingId: string, paymentId: string) => {
        if (!db) throw new Error("Database not connected.");
        
        const bookingRef = doc(db, 'bookings', bookingId);
        const booking = getBookingById(bookingId);
        if (!booking) throw new Error("Booking not found");

        const updatedPayments = (booking.payments || []).filter(p => p.id !== paymentId);
        
        const buyer = await getBuyerById(booking.buyerId);
        const recalculatedMilestones = recalculateMilestonesFromPayments({ ...booking, payments: updatedPayments }, buyer);

        await updateDoc(bookingRef, {
            payments: sanitizeForFirestore(updatedPayments),
            milestones: sanitizeForFirestore(recalculatedMilestones),
        });
    }, [getBookingById, getBuyerById]);

    const recordBookingBonus = useCallback(async (bookingId: string, bonusData: BookingBonus | null) => {
        if (!db) return;
        const bookingRef = doc(db, 'bookings', bookingId);
        await updateDoc(bookingRef, {
            bookingBonus: sanitizeForFirestore(bonusData)
        });
    }, []);
    
    const updateCommission = useCallback(async (bookingId: string, commissionData: Commission) => {
        if (!db) throw new Error("Database not connected.");
        const bookingRef = doc(db, 'bookings', bookingId);
        await updateDoc(bookingRef, {
            commission: sanitizeForFirestore(commissionData)
        });
    }, []);

    const updateCommissionStatus = useCallback(async (bookingId: string, agentId: string, newStatus: "paid" | "eligible", isSubAgent: boolean = false, subAgentName?: string) => {
        if (!db) return;
        const bookingRef = doc(db, "bookings", bookingId);
        const booking = getBookingById(bookingId);
        if (!booking || !booking.commission) return;

        const newCommission = JSON.parse(JSON.stringify(booking.commission));
        const agent = newCommission.agents.find((a: AgentSplit) => a.id === agentId);
        if (!agent) return;
        
        agent.status = newStatus;
        if(newStatus === 'paid') {
            agent.paymentDate = new Date();
            const commissionDetails = calculateBookingCommission(booking, projects, agents);
            const agentShareDetails = commissionDetails?.agents.find(a => a.id === agentId);
            if (agentShareDetails) {
                 agent.commissionReceived = agentShareDetails.shareAmount;
            }
        }

        await updateDoc(bookingRef, { commission: newCommission });

    }, [getBookingById, projects, agents]);
    
    const recordSubAgentPayout = useCallback(async (bookingId: string, superAgentId: string, subAgentId: string, payoutData: Omit<SubAgentPayout, 'id' | 'subAgentId' | 'subAgentName'>) => {
        if (!db) throw new Error("Database not connected.");
        const booking = getBookingById(bookingId);
        if (!booking || !booking.commission) throw new Error("Booking or commission data not found.");
    
        const commissionClone = JSON.parse(JSON.stringify(booking.commission));
        const superAgent = commissionClone.agents.find((a: AgentSplit) => a.id === superAgentId);
        if (!superAgent) throw new Error("Super agent not found for this payout.");
    
        const subAgentIndex = superAgent.subAgents?.findIndex((sa: SubAgent) => sa.id === subAgentId);
        if (subAgentIndex === undefined || subAgentIndex === -1) {
            throw new Error("Sub-agent not found for this payout.");
        }
        
        const subAgent = superAgent.subAgents[subAgentIndex];
    
        const newPayout: SubAgentPayout = {
            id: `payout_${Date.now()}`,
            subAgentId: subAgent.id,
            subAgentName: subAgent.name,
            ...payoutData,
        };
    
        if (!superAgent.subAgents[subAgentIndex].payouts) {
            superAgent.subAgents[subAgentIndex].payouts = [];
        }
        superAgent.subAgents[subAgentIndex].payouts!.push(newPayout);
    
        await updateDoc(doc(db, 'bookings', bookingId), {
            commission: sanitizeForFirestore(commissionClone),
        });
    }, [getBookingById]);
    
    const recordGeneralPayout = useCallback(async (payoutData: {amount: number, date: Date, referenceNumber?: string, notes?: string, payoutType: 'commission' | 'salary', subAgentInvoice?: {url: string, name: string} | null}, subAgentId: string) => {
        if (!db || !user) throw new Error("Database not connected or user not authenticated.");
        
        const batch = writeBatch(db);
        const subAgentRef = doc(db, 'agents', subAgentId);

        const newLedgerEntry: AgentLedgerTransaction = {
            id: `ledger_${Date.now()}`,
            date: payoutData.date,
            amount: payoutData.amount,
            payoutType: payoutData.payoutType,
            notes: payoutData.notes,
            referenceNumber: payoutData.referenceNumber,
            subAgentInvoice: payoutData.subAgentInvoice,
        };

        batch.update(subAgentRef, {
            ledger: arrayUnion(sanitizeForFirestore(newLedgerEntry))
        });

        // --- Allocation Logic ---
        let amountToAllocate = payoutData.amount;
        const eligibleBookings = bookings.filter(b => {
            const agent = b.commission?.agents.find(a => a.userId === user.uid);
            const subAgent = agent?.subAgents?.find(sa => sa.id === subAgentId);
            if (!subAgent) return false;
            
            const commissionDetails = calculateBookingCommission(b, projects, agents);
            const agentSplit = commissionDetails?.agents.find(a => a.id === agent.id);
            const subAgentSplit = agentSplit?.subAgents?.find(sa => sa.id === subAgent.id);
            const subAgentShare = subAgentSplit?.payableAmount ?? 0;
            const paidOut = (subAgent.payouts || []).filter(p => !p.sourceTransactionId).reduce((sum, p) => sum + p.amount, 0);
            return (subAgentShare - paidOut) > 0.01;
        }).sort((a,b) => new Date(a.bookingDate!).getTime() - new Date(b.bookingDate!).getTime());

        for (const booking of eligibleBookings) {
            if (amountToAllocate <= 0) break;
            
            const bookingRef = doc(db, 'bookings', booking.id);
            const commissionClone = JSON.parse(JSON.stringify(booking.commission));
            const agent = commissionClone.agents.find((a: AgentSplit) => a.userId === user.uid);
            const subAgent = agent.subAgents.find((sa: SubAgent) => sa.id === subAgentId);
            
            const commissionDetails = calculateBookingCommission(booking, projects, agents);
            const agentSplit = commissionDetails?.agents.find(a => a.id === agent.id);
            const subAgentSplit = agentSplit?.subAgents?.find(sa => sa.id === subAgent.id);
            const subAgentShare = subAgentSplit?.payableAmount ?? 0;
            const paidOut = (subAgent.payouts || []).filter(p => !p.sourceTransactionId).reduce((sum, p) => sum + p.amount, 0);
            const pendingAmount = subAgentShare - paidOut;

            if (pendingAmount > 0) {
                const amountToApply = Math.min(amountToAllocate, pendingAmount);
                const newPayout: SubAgentPayout = {
                    id: `payout_${Date.now()}`,
                    subAgentId: subAgent.id, subAgentName: subAgent.name,
                    amount: amountToApply, date: payoutData.date, notes: 'Auto-allocated from general payout.',
                    sourceTransactionId: newLedgerEntry.id,
                };
                if (!subAgent.payouts) subAgent.payouts = [];
                subAgent.payouts.push(newPayout);
                amountToAllocate -= amountToApply;
                batch.update(bookingRef, { commission: sanitizeForFirestore(commissionClone) });
            }
        }
        await batch.commit();
        
    }, [bookings, user, projects, agents]);
    
    const updateSubAgentPayout = useCallback(async (bookingId: string, superAgentId: string, updatedPayout: SubAgentPayout) => {
        if (!db) throw new Error("Database not connected.");
        const bookingDoc = await getDoc(doc(db, 'bookings', bookingId));
        if (!bookingDoc.exists()) throw new Error("Booking not found.");
        
        const booking = convertTimestampsToDates(bookingDoc.data()) as Booking;
        if (!booking.commission) throw new Error("Commission data not found.");

        const commissionClone = JSON.parse(JSON.stringify(booking.commission));
        const superAgent = commissionClone.agents.find((a: AgentSplit) => a.id === superAgentId);
        if (!superAgent) throw new Error("Super agent not found for this payout.");

        const subAgent = superAgent.subAgents?.find((sa: SubAgent) => sa.id === updatedPayout.subAgentId);
        if (!subAgent || !subAgent.payouts) throw new Error("Sub-agent or payouts array not found.");
        
        const payoutIndex = subAgent.payouts.findIndex((p: SubAgentPayout) => p.id === updatedPayout.id);
        if (payoutIndex === -1) throw new Error("Payout to update not found.");
        
        subAgent.payouts[payoutIndex] = { ...updatedPayout, subAgentInvoice: updatedPayout.subAgentInvoice || null };

        await updateDoc(doc(db, 'bookings', bookingId), { commission: sanitizeForFirestore(commissionClone) });

    }, []);
    
    const deleteSubAgentPayout = useCallback(async (bookingId: string, superAgentId: string, payoutId: string) => {
        if (!db) throw new Error("Database not connected.");
        const bookingRef = doc(db, "bookings", bookingId);
        const bookingDoc = await getDoc(bookingRef);
        if (!bookingDoc.exists()) throw new Error("Booking not found.");

        const bookingData = convertTimestampsToDates(bookingDoc.data()) as Booking;
        const commissionClone = JSON.parse(JSON.stringify(bookingData.commission));

        const superAgent = commissionClone.agents.find((a: AgentSplit) => a.id === superAgentId);
        if (!superAgent || !superAgent.subAgents) return;

        let payoutFound = false;
        superAgent.subAgents.forEach((sa: SubAgent) => {
            if (sa.payouts) {
                const initialLength = sa.payouts.length;
                sa.payouts = sa.payouts.filter((p: SubAgentPayout) => p.id !== payoutId);
                if (sa.payouts.length < initialLength) {
                    payoutFound = true;
                }
            }
        });

        if (payoutFound) {
            await updateDoc(bookingRef, { commission: sanitizeForFirestore(commissionClone) });
        } else {
            throw new Error("Payout not found to delete.");
        }
    }, []);

    const deleteGeneralPayout = useCallback(async (sourceTransactionId: string) => {
        if (!db || !user) throw new Error("Database not connected or user not authenticated.");
        const batch = writeBatch(db);

        for (const booking of bookings) {
            if (!booking.commission?.agents) continue;

            let commissionNeedsUpdate = false;
            const commissionClone = JSON.parse(JSON.stringify(booking.commission));

            for (const agent of commissionClone.agents) {
                if (agent.subAgents) {
                    for (const subAgent of agent.subAgents) {
                        if (subAgent.payouts) {
                            const originalLength = subAgent.payouts.length;
                            subAgent.payouts = subAgent.payouts.filter((p: SubAgentPayout) => p.sourceTransactionId !== sourceTransactionId);
                            if (subAgent.payouts.length < originalLength) {
                                commissionNeedsUpdate = true;
                            }
                        }
                    }
                }
            }

            if (commissionNeedsUpdate) {
                const bookingRef = doc(db, 'bookings', booking.id);
                batch.update(bookingRef, { commission: sanitizeForFirestore(commissionClone) });
            }
        }
        
        const agentQuery = query(collection(db, "agents"));
        const agentSnapshot = await getDocs(agentQuery);
        agentSnapshot.forEach(agentDoc => {
            const agentData = agentDoc.data() as Agent;
            if (agentData.ledger?.some(t => t.id === sourceTransactionId)) {
                const updatedLedger = (agentData.ledger || []).filter(t => t.id !== sourceTransactionId);
                batch.update(agentDoc.ref, { ledger: updatedLedger });
            }
        });
        
        await batch.commit();
    }, [bookings, user]);

    const markBuyerPassbackAsPaid = useCallback(async (bookingId: string, agentId: string, paymentDetails: Omit<InvoicePayment, 'id'>) => {
        if (!db) return;
        const bookingRef = doc(db, "bookings", bookingId);
        const booking = getBookingById(bookingId);
        if (!booking || !booking.commission) return;
        
        const commissionClone = JSON.parse(JSON.stringify(booking.commission));
        const agent = commissionClone.agents.find((a: AgentSplit) => a.id === agentId);
        if (!agent) return;

        agent.buyerPassbackPaid = true;
        if (!agent.buyerPassbackPayments) {
            agent.buyerPassbackPayments = [];
        }
        agent.buyerPassbackPayments.push({ ...paymentDetails, id: `passback_${Date.now()}` });
        
        await updateDoc(bookingRef, { commission: sanitizeForFirestore(commissionClone) });
    }, [getBookingById]);
    
    const addDeal = useCallback(async (dealData: Omit<Deal, 'id' | 'userId' | 'status' | 'createdAt' | 'updatedAt'>) => {
        if (!db || !user) throw new Error("User not authenticated");
        const dealCollection = collection(db, "deals");
        await addDoc(dealCollection, sanitizeForFirestore({
            ...dealData,
            userId: user.uid,
            status: 'active',
            createdAt: new Date(),
            updatedAt: new Date(),
        }));
    }, [user]);
    
    const updateDeal = useCallback(async (dealId: string, dealData: Partial<Deal>) => {
        if (!db || !user) throw new Error("User not authenticated");
        const dealRef = doc(db, "deals", dealId);
        await updateDoc(dealRef, { ...sanitizeForFirestore(dealData), updatedAt: new Date() });
    }, [user]);

    const updateDealStatus = useCallback(async (dealId: string, status: Deal['status']) => {
        if (!db) throw new Error("Database not connected");
        const dealRef = doc(db, "deals", dealId);
        await updateDoc(dealRef, { status, updatedAt: new Date() });
    }, []);
    
    const deleteDeal = useCallback(async (dealId: string) => {
        if (!db) throw new Error("Database not connected");
        const dealRef = doc(db, "deals", dealId);
        await deleteDoc(dealRef);
    }, []);

    const updateProjectDefaults = useCallback(async (projectId: string, projectName: string, defaults: Partial<Pick<Project, 'lockInPeriodMonths' | 'defaultCommission' | 'commissionReleaseRules' | 'customPropertyTypes'>>) => {
        if (!db) throw new Error("Database not connected.");
        
        const projectRef = doc(db, 'projects', projectId);
        
        // Handle merging of customPropertyTypes
        if (defaults.customPropertyTypes) {
            const projectDoc = await getDoc(projectRef);
            if (projectDoc.exists()) {
                const existingProject = projectDoc.data() as Project;
                const existingCustomTypes = existingProject.customPropertyTypes || {};
                const newCustomTypes = defaults.customPropertyTypes;
                
                const mergedCustomTypes: Project['customPropertyTypes'] = {
                    residential: [...new Set([...(existingCustomTypes.residential || []), ...(newCustomTypes.residential || [])])],
                    commercial: [...new Set([...(existingCustomTypes.commercial || []), ...(newCustomTypes.commercial || [])])],
                    industrial: [...new Set([...(existingCustomTypes.industrial || []), ...(newCustomTypes.industrial || [])])],
                };
                defaults.customPropertyTypes = mergedCustomTypes;
            }
        }

        await updateDoc(projectRef, sanitizeForFirestore(defaults));
    }, []);
    
    const applyProjectDefaultsToExistingBookings = useCallback(async (projectId: string) => {
        if (!db || !user) throw new Error("Database or user not available.");
        
        const project = projects.find(p => p.id === projectId);
        if (!project) throw new Error("Project not found.");

        const batch = writeBatch(db);
        const bookingsInProject = bookings.filter(b => b.projectInfo.name === project.name);

        bookingsInProject.forEach(booking => {
            const bookingRef = doc(db, 'bookings', booking.id);
            const updates: Partial<Booking> = {};
            if (project.defaultCommission) {
                updates.commission = project.defaultCommission;
            }
            if (project.lockInPeriodMonths && booking.bookingDate) {
                updates.lockInExpiryDate = addMonths(new Date(booking.bookingDate), project.lockInPeriodMonths);
            }
            if (Object.keys(updates).length > 0) {
                 batch.update(bookingRef, sanitizeForFirestore(updates));
            }
        });
        
        await batch.commit();
    }, [projects, bookings, user]);
    
    const deleteProject = useCallback(async (projectId: string) => {
        if (!db) throw new Error("Database not connected.");
        
        const projectHasBookings = bookings.some(b => 
            projects.find(p => p.id === projectId)?.name === b.projectInfo.name
        );

        if (projectHasBookings) {
            throw new Error("Cannot delete project with active bookings. Please re-assign or delete them first.");
        }

        const projectRef = doc(db, 'projects', projectId);
        await deleteDoc(projectRef);
    }, [bookings, projects]);

    const updateCurrentAgentProfile = useCallback(async (newName: string) => {
        if (!user || !db) return;
        const agentRef = doc(db, "agents", user.uid);
        await updateDoc(agentRef, { name: newName });
    }, [user]);

    const getMilestonesByProject = useCallback((projectName: string): string[] => {
        const milestoneSet = new Set<string>();
        bookings.filter(b => b.projectInfo.name === projectName).forEach(b => {
            b.milestones.forEach(m => milestoneSet.add(m.name));
        });
        return Array.from(milestoneSet);
    }, [bookings]);

    const addProjectUpdate = useCallback(async (projectName: string, file: File, manualStage?: { stageName: string, markAsComplete: boolean, completionDate?: Date }) => {
        if (!db || !user) throw new Error("Database not connected.");
        
        const filePath = `projectUpdates/${projectName}/${Date.now()}_${file.name}`;
        const pdfDocument = {
            url: await uploadFile(filePath, file),
            name: file.name
        };

        const documentDataUri = await fileToDataUri(file);
        const extractedData = await extractConstructionUpdate({ pdfDataUri: documentDataUri, projectName });

        const updateData: Omit<ProjectUpdate, 'id'> = {
            ...extractedData,
            projectName,
            pdfDocument,
            userId: user.uid,
            date: safeParseDate(extractedData.updateDate || '') || new Date(),
            selectedStageName: manualStage?.stageName,
            stageSelectionType: manualStage ? 'manual' : 'auto',
        };

        const batch = writeBatch(db);
        const updateRef = doc(collection(db, "projectUpdates"));
        batch.set(updateRef, sanitizeForFirestore(updateData));

        const stageToMatch = manualStage?.stageName || extractedData.detailedProgress.find(p => p.status === 'Completed')?.description;

        if (stageToMatch) {
            const bookingsToUpdate = bookings.filter(b => b.projectInfo.name === projectName);
            bookingsToUpdate.forEach(booking => {
                const bookingRef = doc(db, 'bookings', booking.id);
                let milestonesUpdated = false;
                const updatedMilestones = booking.milestones.map(m => {
                    if (m.name === stageToMatch && !m.completed) {
                        milestonesUpdated = true;
                        return { ...m, completed: true, completionDate: manualStage?.completionDate || new Date() };
                    }
                    return m;
                });
                if (milestonesUpdated) {
                    batch.update(bookingRef, { milestones: updatedMilestones });
                }
            });
        }
        await batch.commit();

    }, [bookings, user]);

    const uploadAndAnalyzeDocument = useCallback(async (bookingId: string, docName: string, file: File, buyer: Buyer) => {
        if (!db) throw new Error("Database not connected.");
        const booking = getBookingById(bookingId);
        if (!booking) throw new Error("Booking not found.");

        const archivalDocs = ["Original Allotment Letter", "Developer NOC"];
        const isArchival = archivalDocs.includes(docName);

        const filePath = `documents/${bookingId}/${Date.now()}_${docName.replace(/\s+/g, '_')}.pdf`;
        const url = await uploadFile(filePath, file);

        let newDoc: Document;

        if (isArchival) {
            newDoc = {
                id: `doc_${Date.now()}`,
                name: docName,
                url,
                status: 'Fully Executed', 
                uploadedAt: new Date(),
                analysis: null, 
            };
        } else {
            const documentDataUri = await fileToDataUri(file);
            const analysisInput = {
                documentDataUri,
                buyerName: buyer.fullName,
                jointBuyerName: buyer.jointBuyer?.fullName,
            };
            const analysis = await analyzeSignature(analysisInput);
            newDoc = {
                id: `doc_${Date.now()}`,
                name: docName,
                url,
                status: analysis.developerSigned && analysis.buyerSigned ? 'Fully Executed' : (analysis.buyerSigned ? 'Signed by Buyer' : 'Draft Uploaded'),
                uploadedAt: new Date(),
                analysis,
            };
        }

        const bookingRef = doc(db, 'bookings', bookingId);
        const updatedDocs = [...(booking.documents || []).filter(d => d.name !== docName), newDoc];
        await updateDoc(bookingRef, { documents: sanitizeForFirestore(updatedDocs) });

    }, [getBookingById]);

    const updateDocumentStatus = useCallback(async (bookingId: string, docId: string, newStatus: Document['status']) => {
        if (!db) return;
        const booking = getBookingById(bookingId);
        if (!booking || !booking.documents) return;

        const updatedDocs = booking.documents.map(doc => doc.id === docId ? { ...doc, status: newStatus } : doc);
        await updateDoc(doc(db, 'bookings', bookingId), { documents: sanitizeForFirestore(updatedDocs) });
    }, [getBookingById]);
    
    const getInvoiceById = useCallback((id: string) => {
        return commissionInvoices.find(inv => inv.id === id);
    }, [commissionInvoices]);
    
    const addCommissionInvoice = useCallback(async (invoiceData: Omit<CommissionInvoice, 'id'>) => {
        if (!db) throw new Error("Database not connected.");
        const invoiceRef = doc(collection(db, "commissionInvoices"));
        
        const completeInvoiceData: Omit<CommissionInvoice, 'id'> = {
            ...invoiceData,
        };
        await setDoc(invoiceRef, sanitizeForFirestore(completeInvoiceData));
    }, []);
    
    const submitInvoice = useCallback(async (invoiceId: string, submissionDetails: CommissionInvoice['submissionDetails']) => {
        if (!db) return;
        const invoiceRef = doc(db, 'commissionInvoices', invoiceId);
        await updateDoc(invoiceRef, {
            status: 'submitted',
            submissionDetails: sanitizeForFirestore(submissionDetails),
        });
    }, []);
    
    const reversePaymentAllocations = useCallback(async (batch: any, amountToReverse: number, invoice: CommissionInvoice, currentUserId: string) => {
        const bookingsInInvoice = invoice.bookings
            .map(b => getBookingById(b.bookingId))
            .filter((b): b is Booking => !!b)
            .sort((a,b) => ((b.bookingDate && a.bookingDate) ? new Date(b.bookingDate).getTime() - new Date(a.bookingDate).getTime() : 0));

        for (const booking of bookingsInInvoice) {
            if (amountToReverse <= 0.01) break;

            const bookingRef = doc(db, 'bookings', booking.id);
            const bookingDoc = await getDoc(bookingRef);
            if (!bookingDoc.exists()) continue;

            const currentBookingData = convertTimestampsToDates(bookingDoc.data()) as Booking;
            const commissionClone = JSON.parse(JSON.stringify(currentBookingData.commission)) as Commission | undefined;
            if (!commissionClone?.agents) continue;

            const agent = commissionClone.agents.find((a: AgentSplit) => a.userId === currentUserId);
            if (!agent || !agent.commissionReceived || agent.commissionReceived <= 0) continue;

            const reversalAmount = Math.min(amountToReverse, agent.commissionReceived);
            agent.commissionReceived -= reversalAmount;
            amountToReverse -= reversalAmount;

            const project = projects.find(p => p.name === booking.projectInfo.name);
            agent.status = getAgentCommissionStatusForBooking({ ...booking, commission: commissionClone }, agent.id, project);
            if (agent.status !== 'paid') {
                agent.paymentDate = undefined;
            }

            batch.update(bookingRef, { commission: sanitizeForFirestore(commissionClone) });
        }
    }, [getBookingById, projects]);
    
    const deleteInvoice = useCallback(async (invoiceId: string) => {
        if (!db || !user) return;
        const batch = writeBatch(db);
        const invoiceRef = doc(db, 'commissionInvoices', invoiceId);
        
        const invoiceDoc = await getDoc(invoiceRef);
        if (!invoiceDoc.exists()) throw new Error("Invoice not found.");
        const invoice = convertTimestampsToDates(invoiceDoc.data()) as CommissionInvoice;

        if (invoice.payments && invoice.payments.length > 0) {
            for (const payment of invoice.payments) {
                 await reversePaymentAllocations(batch, payment.grossAmount || payment.amount, invoice, user.uid);
            }
        }
        
        batch.delete(invoiceRef);
        await batch.commit();

    }, [user, reversePaymentAllocations]);


    const recordInvoicePayment = useCallback(async (invoiceId: string, payment: Omit<InvoicePayment, 'id'>) => {
        if (!db || !user) throw new Error("Database not connected or user not authenticated.");
        
        const invoice = getInvoiceById(invoiceId);
        if (!invoice) throw new Error("Invoice not found");
        
        const batch = writeBatch(db);
        const invoiceRef = doc(db, 'commissionInvoices', invoiceId);

        const newPayment: InvoicePayment = { ...payment, id: `inv_pay_${Date.now()}`};
        const updatedPayments = [...(invoice.payments || []), newPayment];
        const totalPaid = updatedPayments.reduce((acc, p) => acc + (p.grossAmount ?? p.amount), 0);
        const balanceDue = invoice.totalAmount - totalPaid;

        batch.update(invoiceRef, {
            payments: sanitizeForFirestore(updatedPayments),
            totalPaid,
            balanceDue,
            paymentStatus: balanceDue <= 0.01 ? 'full' : 'partial',
            status: balanceDue <= 0.01 ? 'paid' : 'submitted',
            paidOn: balanceDue <= 0.01 ? payment.date : null,
        });

        let amountToAllocate = payment.grossAmount || payment.amount;
        
        const bookingsToUpdate = invoice.bookings.map(b => getBookingById(b.bookingId)).filter((b): b is Booking => !!b);
            
        for (const booking of bookingsToUpdate) {
            if (amountToAllocate <= 0.01) break;

            const bookingRef = doc(db, 'bookings', booking.id);
            const bookingDoc = await getDoc(bookingRef); 
            if (!bookingDoc.exists()) continue;

            const currentBookingData = convertTimestampsToDates(bookingDoc.data()) as Booking;
            const commissionClone = JSON.parse(JSON.stringify(currentBookingData.commission)) as Commission | undefined;
            if (!commissionClone?.agents) continue;

            const agent = commissionClone.agents.find((a: AgentSplit) => a.userId === user.uid);
            if (!agent) continue;
            
            const project = projects.find(p => p.name === booking.projectInfo.name);
            const commissionRule = booking.commission?.value ? booking.commission : project?.defaultCommission;
            if (!commissionRule?.value) continue;

            const unitValue = booking.financials.netBasicCost ?? 0;
            let grossBookingCommission = 0;
            if (commissionRule.type === 'percentage') grossBookingCommission = (unitValue * commissionRule.value) / 100;
            else if (commissionRule.type === 'fixed') grossBookingCommission = commissionRule.value;
            else if (commissionRule.type === 'perSqFt' && commissionRule.perSqFtAreaType) {
                const area = parseArea(booking.unitInfo[commissionRule.perSqFtAreaType]);
                if(area) grossBookingCommission = area * commissionRule.value;
            }

            const totalPayableForAgent = (grossBookingCommission * agent.sharePercentage) / 100;
            const alreadyReceived = agent.commissionReceived ?? 0;
            const pendingForAgent = totalPayableForAgent - alreadyReceived;

            if (pendingForAgent > 0) {
                const amountToApply = Math.min(amountToAllocate, pendingForAgent);
                agent.commissionReceived = alreadyReceived + amountToApply;
                amountToAllocate -= amountToApply;
                
                agent.status = getAgentCommissionStatusForBooking({ ...booking, commission: commissionClone }, agent.id, project);

                if (agent.status === 'paid') {
                    agent.paymentDate = payment.date;
                }
                
                batch.update(bookingRef, { commission: sanitizeForFirestore(commissionClone) });
            }
        }
        
        await batch.commit();
    }, [getInvoiceById, getBookingById, user, projects, getAgentCommissionStatusForBooking]);

    const updateInvoicePayment = useCallback(async (invoiceId: string, payment: InvoicePayment) => {
        if (!db || !user) throw new Error("Database not connected or user not authenticated.");
        const invoice = getInvoiceById(invoiceId);
        if (!invoice) throw new Error("Invoice not found");

        const oldPayment = invoice.payments.find(p => p.id === payment.id);
        const oldAmount = oldPayment ? (oldPayment.grossAmount ?? oldPayment.amount) : 0;
        const newAmount = payment.grossAmount ?? payment.amount;
        const amountDifference = newAmount - oldAmount;

        const batch = writeBatch(db);
        const invoiceRef = doc(db, 'commissionInvoices', invoiceId);

        const updatedPayments = invoice.payments.map(p => p.id === payment.id ? payment : p);
        const totalPaid = updatedPayments.reduce((acc, p) => acc + (p.grossAmount ?? p.amount), 0);
        const balanceDue = invoice.totalAmount - totalPaid;

        batch.update(invoiceRef, {
            payments: sanitizeForFirestore(updatedPayments),
            totalPaid,
            balanceDue,
            paymentStatus: balanceDue <= 0.01 ? 'full' : 'partial',
            status: balanceDue <= 0.01 ? 'paid' : 'submitted',
            paidOn: balanceDue <= 0.01 ? (invoice.paidOn || payment.date) : null,
        });

        if (amountDifference > 0) { // Payment increased, allocate more
            // Allocation logic similar to recordInvoicePayment
        } else if (amountDifference < 0) { // Payment decreased, reverse allocation
            await reversePaymentAllocations(batch, Math.abs(amountDifference), invoice, user.uid);
        }

        await batch.commit();
    }, [getInvoiceById, user, reversePaymentAllocations]);
    
    const deleteInvoicePayment = useCallback(async (invoiceId: string, paymentId: string) => {
        if (!db || !user) throw new Error("Database not connected or user not authenticated.");

        const invoice = getInvoiceById(invoiceId);
        if (!invoice) throw new Error("Invoice not found.");

        const paymentToDelete = invoice.payments.find(p => p.id === paymentId);
        if (!paymentToDelete) throw new Error("Payment not found on invoice.");

        const batch = writeBatch(db);
        
        await reversePaymentAllocations(batch, paymentToDelete.grossAmount || paymentToDelete.amount, invoice, user.uid);

        const invoiceRef = doc(db, 'commissionInvoices', invoiceId);
        const updatedPayments = invoice.payments.filter(p => p.id !== paymentId);
        const totalPaid = updatedPayments.reduce((acc, p) => acc + (p.grossAmount ?? p.amount), 0);
        const balanceDue = invoice.totalAmount - totalPaid;
        batch.update(invoiceRef, {
            payments: updatedPayments,
            totalPaid,
            balanceDue,
            paymentStatus: balanceDue <= 0.01 ? (totalPaid > 0 ? 'full' : 'unpaid') : 'partial',
            status: balanceDue <= 0.01 ? 'paid' : 'submitted', 
            paidOn: balanceDue <= 0.01 ? invoice.paidOn : null,
        });

        await batch.commit();

    }, [getInvoiceById, user, reversePaymentAllocations]);
    
    const addAgent = useCallback(async (agentData: Omit<Agent, 'id' | 'creatorId'>) => {
        if (!db || !user) throw new Error("Database not connected or user not authenticated.");
        const agentRef = doc(collection(db, "agents"));
        await setDoc(agentRef, { ...agentData, id: agentRef.id, creatorId: user.uid });
        return agentRef.id;
    }, [user]);
    
    const updateAgentProfile = useCallback(async (agentId: string, agentData: Partial<Agent>) => {
        if (!db) throw new Error("Database not connected.");
        const agentRef = doc(db, "agents", agentId);
        await updateDoc(agentRef, sanitizeForFirestore(agentData));
    }, []);

    const deleteAgent = useCallback(async (agentId: string) => {
        if (!db || !user) throw new Error("Database not connected.");
        const agentDocRef = doc(db, "agents", agentId);
        const agentDoc = await getDoc(agentDocRef);

        if (agentDoc.exists() && agentDoc.data().creatorId === user.uid) {
            await deleteDoc(agentDocRef);
        } else if (agentDoc.exists() && !agentDoc.data().creatorId) {
            // This handles older, potentially corrupted data where the agent might not have a creatorId.
            // An admin or the primary user should be able to claim and delete these.
            await updateDoc(agentDocRef, { creatorId: user.uid });
            await deleteDoc(agentDocRef);
        } else {
            throw new Error("You do not have permission to delete this agent.");
        }
    }, [user]);
    
    const mergeBuyers = useCallback(async (masterProfile: Buyer, profilesToDelete: Buyer[]) => {
        if (!db || !user) throw new Error("Database not connected or user not authenticated.");
        const batch = writeBatch(db);

        const masterRef = doc(db, 'buyers', masterProfile.id);
        batch.set(masterRef, sanitizeForFirestore(masterProfile));
        
        const idsToDelete = profilesToDelete.map(p => p.id);

        const bookingsToUpdateQuery = query(collection(db, "bookings"), where("userId", "==", user.uid), where("buyerId", "in", idsToDelete));
        const bookingsSnapshot = await getDocs(bookingsToUpdateQuery);
        
        bookingsSnapshot.forEach(docSnapshot => {
             batch.update(docSnapshot.ref, { buyerId: masterProfile.id });
        });

        idsToDelete.forEach(id => {
            if (db) {
                const docRef = doc(db, 'buyers', id);
                batch.delete(docRef);
            }
        });
        
        await batch.commit();
    }, [user]);

    const mergeProjects = useCallback(async (masterProject: Project, projectsToDelete: Project[]) => {
        if (!db || !user) throw new Error("Database not connected or user not authenticated.");
        const batch = writeBatch(db);
    
        const masterRef = doc(db, 'projects', masterProject.id);
        const originalProject = projects.find(p => p.id === masterProject.id);
        const originalName = originalProject?.name;
    
        batch.update(masterRef, { name: masterProject.name });
    
        const namesToQuery = projectsToDelete.map(p => p.name);
        if (projectsToDelete.length === 0 && originalName) {
            // This is a rename operation, not a merge
            namesToQuery.push(originalName);
        }
        
        if (namesToQuery.length > 0) {
            const bookingsToUpdateQuery = query(
                collection(db, "bookings"),
                where("userId", "==", user.uid),
                where("projectInfo.name", "in", namesToQuery)
            );
            const bookingsSnapshot = await getDocs(bookingsToUpdateQuery);
            bookingsSnapshot.forEach(docSnapshot => {
                batch.update(docSnapshot.ref, { "projectInfo.name": masterProject.name });
            });
        }
    
        projectsToDelete.forEach(p => {
            const docRef = doc(db, 'projects', p.id);
            batch.delete(docRef);
        });
        
        await batch.commit();
    }, [user, projects]);

    const createAgentShare = useCallback(async (booking: Booking, shareDetails: Omit<AgentShare, 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'viewCounters' | 'shareToken' | 'status' | 'bookingId' | 'projectId' | 'projectName' | 'unitNumber' | 'superArea' | 'configuration' | 'floor' | 'lockInExpiryDate' | 'possessionStatus' | 'bookingType' | 'totalCost' | 'totalPaid' | 'developerLiabilityAssumed' | 'propertyCategory' | 'propertyType'>) => {
        if (!db || !user) throw new Error("Database not connected or user not authenticated.");

        const bookingData = getBookingById(booking.id);
        if (!bookingData) throw new Error("Could not find full booking data to create share.");
        
        const newShareRef = doc(collection(db, 'agentShares'));
        
        let token: string | undefined = undefined;
        if (shareDetails.visibility === 'link') {
            token = Math.random().toString(36).substring(2);
        }

        const completeShareData: Omit<AgentShare, 'id'> = {
            ...shareDetails,
            bookingId: booking.id,
            bookingType: booking.bookingType,
            ownerId: user.uid,
            status: 'active',
            createdAt: new Date(),
            updatedAt: new Date(),
            viewCounters: { link: 0, network: 0 },
            shareToken: token,
            projectId: booking.projectInfo.name,
            projectName: booking.projectInfo.name,
            unitNumber: booking.unitInfo.number,
            superArea: booking.unitInfo.superBuiltUpArea,
            configuration: booking.unitInfo.configuration,
            floor: booking.unitInfo.floor,
            lockInExpiryDate: booking.lockInExpiryDate,
            propertyCategory: booking.unitInfo.propertyCategory,
            propertyType: booking.unitInfo.propertyType,
            possessionStatus: shareDetails.possessionStatus,
            totalCost: bookingData.derivedTotalDue,
            totalPaid: bookingData.derivedTotalPaid,
            developerLiabilityAssumed: booking.bookingType === 'resale' ? booking.resaleDetails?.developerLiabilityAssumed : undefined,
        };
        
        const batch = writeBatch(db);
        batch.set(newShareRef, sanitizeForFirestore(completeShareData));
        
        if (shareDetails.visibility === 'private' && shareDetails.accessList) {
            for (const agentId of shareDetails.accessList) {
                const notificationRef = doc(collection(db, 'notifications'));
                const newNotification: Omit<Notification, 'id'> = {
                    userId: agentId,
                    title: `New Unit Shared By ${user.displayName || 'an agent'}`,
                    message: `Unit ${completeShareData.unitNumber} in ${completeShareData.projectName} is now available for collaboration.`,
                    type: 'share_invite',
                    relatedId: newShareRef.id,
                    isRead: false,
                    createdAt: new Date(),
                    fromAgentName: user.displayName,
                };
                batch.set(notificationRef, sanitizeForFirestore(newNotification));
            }
        }
        
        await batch.commit();

    }, [user, getBookingById]);

    const getShareById = useCallback(async (shareId: string): Promise<AgentShare | null> => {
        if (!db) {
            console.error("Firestore is not initialized.");
            return null;
        }
        const shareRef = doc(db, "agentShares", shareId);
        const shareSnap = await getDoc(shareRef);
        if (shareSnap.exists()) {
            return convertTimestampsToDates({ id: shareSnap.id, ...shareSnap.data() }) as AgentShare;
        }
        return null;
    }, []);
    
    const syncShareDetails = useCallback(async (shareId: string) => {
        if (!db) throw new Error("Database not connected");

        const shareRef = doc(db, 'agentShares', shareId);
        const shareSnap = await getDoc(shareRef);
        if (!shareSnap.exists()) throw new Error("Share not found");
        
        const booking = getBookingById(shareSnap.data().bookingId);
        if (!booking) throw new Error("Original booking not found");

        const updates: Partial<AgentShare> = {
            projectName: booking.projectInfo.name,
            unitNumber: booking.unitInfo.number,
            floor: booking.unitInfo.floor,
            configuration: booking.unitInfo.configuration,
            superArea: booking.unitInfo.superBuiltUpArea,
            lockInExpiryDate: booking.lockInExpiryDate,
            propertyCategory: booking.unitInfo.propertyCategory,
            propertyType: booking.unitInfo.propertyType,
            updatedAt: new Date(),
            totalCost: booking.derivedTotalDue,
            totalPaid: booking.derivedTotalPaid,
            bookingType: booking.bookingType,
            developerLiabilityAssumed: booking.bookingType === 'resale' ? booking.resaleDetails?.developerLiabilityAssumed : undefined,
        };

        await updateDoc(shareRef, sanitizeForFirestore(updates));
    }, [getBookingById]);
    
    const sendConnectRequest = useCallback(async (shareId: string, ownerId: string, requesterName: string) => {
        if (!db || !user) throw new Error("Database not connected or user not authenticated.");
        
        const shareRef = doc(db, 'agentShares', shareId);
        const shareSnap = await getDoc(shareRef);
        if (!shareSnap.exists()) throw new Error("Share not found.");
        const share = shareSnap.data() as AgentShare;

        const notificationRef = doc(collection(db, 'notifications'));
        const newNotification: Omit<Notification, 'id'> = {
            userId: ownerId,
            title: `New Connection Request`,
            message: `${requesterName} wants to connect on your share: ${share.projectName} - ${share.unitNumber}.`,
            type: 'connect_request',
            relatedId: shareId,
            isRead: false,
            createdAt: new Date(),
            fromAgentName: requesterName,
        };
        await setDoc(notificationRef, sanitizeForFirestore(newNotification));
    }, [user]);

    const updateAgentShareStatus = useCallback(async (shareId: string, status: 'active' | 'inactive') => {
        if (!db) throw new Error("Database not connected.");
        const shareRef = doc(db, 'agentShares', shareId);
        await updateDoc(shareRef, { status, updatedAt: new Date() });
    }, []);
    
    const markNotificationsAsRead = useCallback(async () => {
        if (!db || !user) return;
        
        const unreadNotifications = notifications.filter(n => !n.isRead && n.userId === user.uid);
        if (unreadNotifications.length === 0) return;

        const batch = writeBatch(db);
        unreadNotifications.forEach(n => {
            const notifRef = doc(db, 'notifications', n.id);
            batch.update(notifRef, { isRead: true });
        });
        await batch.commit();

    }, [notifications, user]);

    return (
        <BookingContext.Provider value={{ bookings: enrichedBookings, buyers, projects, agents, deals, projectUpdates, commissionInvoices, agentShares, notifications, addBooking, resellBooking, getBookingById, getBuyerById, getBookingsByBuyerId, getBookingsByProjectName, getMilestonesForBooking, updateBookingDetails, prepareDuplicate, updateMilestone, addMilestone, generateResaleTasks, deleteMilestone, deleteBooking, deleteProject, reorderMilestones, addPayment, updatePayment, deletePayment, recordBookingBonus, updateCommission, updateCommissionStatus, recordSubAgentPayout, recordGeneralPayout, updateSubAgentPayout, deleteSubAgentPayout, deleteGeneralPayout, markBuyerPassbackAsPaid, addDeal, updateDeal, updateDealStatus, deleteDeal, updateCurrentAgentProfile, getMilestonesByProject, addProjectUpdate, uploadAndAnalyzeDocument, updateDocumentStatus, updateProjectDefaults, applyProjectDefaultsToExistingBookings, getInvoiceById, addCommissionInvoice, submitInvoice, deleteInvoice, recordInvoicePayment, updateInvoicePayment, deleteInvoicePayment, addAgent, updateAgentProfile, deleteAgent, getAgentCommissionStatus, mergeBuyers, mergeProjects, createAgentShare, getShareById, syncShareDetails, sendConnectRequest, updateAgentShareStatus, markNotificationsAsRead, generateShareTokenForBooking, isLoading, useAgentPerformanceData }}>
        {children}
        </BookingContext.Provider>
    );
};

export const useBookings = () => {
    const context = useContext(BookingContext);
    if (context === undefined) {
        throw new Error("useBookings must be used within a BookingProvider");
    }
    return context;
};



