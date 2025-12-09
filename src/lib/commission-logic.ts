

import { Booking, Milestone, Agent, Project, AgentCommissionStatus, AgentSplit, SubAgentPayout, Payment, SubAgent, ResaleHistoryItem, AgentLedgerTransaction, ResaleDetails, Buyer, LeadSource, CommissionInvoice, CommissionDeduction } from './types';
import { parseArea } from './utils';
import { User } from 'firebase/auth';
import { startOfDay, isBefore, isAfter } from 'date-fns';

/**
 * Calculates all commission details for a specific booking.
 * This is the single source of truth for commission calculations.
 * @param booking - The booking to calculate commission for.
 * @param allProjects - A list of all available projects to find rule context.
 * @returns An object with gross commission and detailed agent shares, or null if no commission applies.
 */
export const calculateBookingCommission = (booking: Booking, allProjects: Project[], allAgents: Agent[]) => {
    const project = allProjects.find(p => p.name === booking.projectInfo.name);
    const commissionRule = booking.commission?.value ? booking.commission : project?.defaultCommission;

    if (!commissionRule || !commissionRule.value || !allAgents || allAgents.length === 0) {
        return null;
    }

    const unitValue = (booking.financials.netBasicCost ?? 0);
    let grossBookingCommission = 0;

    if (commissionRule.type === 'percentage') {
        grossBookingCommission = (unitValue * commissionRule.value) / 100;
    } else if (commissionRule.type === 'fixed') {
        grossBookingCommission = commissionRule.value;
    } else if (commissionRule.type === 'perSqFt' && commissionRule.perSqFtAreaType) {
        const area = parseArea(booking.unitInfo[commissionRule.perSqFtAreaType]);
        if (area > 0) grossBookingCommission = area * commissionRule.value;
    }

    // Step 2: Calculate Deduction Amount
    let deductionAmount = 0;
    if (commissionRule.deduction) {
        const { type, value, perSqFtAreaType } = commissionRule.deduction;
        if (type === 'fixed') {
            deductionAmount = value;
        } else if (type === 'percentage') {
            deductionAmount = (grossBookingCommission * value) / 100;
        } else if (type === 'perSqFt' && perSqFtAreaType) {
            const area = parseArea(booking.unitInfo[perSqFtAreaType]);
            if (area > 0) deductionAmount = area * value;
        }
    }

    // Step 3: Determine Net Commission to be Split
    const netCommissionToSplit = grossBookingCommission - deductionAmount;


    const agentsWithDetails = commissionRule.agents.map(agentSplit => {
        const agentProfile = allAgents.find(a => a.id === agentSplit.id);
        const agentShareGross = (netCommissionToSplit * agentSplit.sharePercentage) / 100;
        
        const subAgentsWithDetails = (agentSplit.subAgents || []).map(sa => {
            const subAgentProfile = allAgents.find(a => a.id === sa.id);
            let payableAmount = 0;
            let appliedRule = "N/A";
            let hurdleDetails: any = { found: false };

            const agentShareAfterPassback = agentShareGross - (agentSplit.buyerPassbackAmount || 0);

            if (sa.overrideRule) {
                 if (sa.overrideRule.type === 'percentage') {
                    payableAmount = (agentShareAfterPassback * sa.overrideRule.value) / 100;
                    appliedRule = `Manual Override: ${sa.overrideRule.value}% of Agent's Share`;
                } else if (sa.overrideRule.type === 'fixed') {
                    payableAmount = sa.overrideRule.value;
                    appliedRule = `Manual Override: Fixed ₹${sa.overrideRule.value.toLocaleString()}`;
                } else if (sa.overrideRule.type === 'perSqFt' && sa.overrideRule.perSqFtAreaType) {
                     const area = parseArea(booking.unitInfo[sa.overrideRule.perSqFtAreaType]);
                     if (area > 0) payableAmount = area * sa.overrideRule.value;
                     appliedRule = `Manual Override: ₹${sa.overrideRule.value}/sq.ft. on ${sa.overrideRule.perSqFtAreaType}`;
                }
            } else if (subAgentProfile) {
                if (subAgentProfile.compensationType === 'salary') {
                    appliedRule = "Salary Only";
                } else { 
                    let hurdleAmount = 0;
                    const isHurdleApplicable = subAgentProfile.compensationType === 'hybrid' && subAgentProfile.baseSalary && subAgentProfile.salaryHurdleMultiplier;
                    
                    if (isHurdleApplicable) {
                         hurdleAmount = (subAgentProfile.baseSalary || 0) * (subAgentProfile.salaryHurdleMultiplier || 0);
                         hurdleDetails = {
                            found: true,
                            required: hurdleAmount,
                            dealValue: agentShareAfterPassback,
                            met: agentShareAfterPassback > hurdleAmount
                        };
                    }
                    
                    if (isHurdleApplicable && agentShareAfterPassback <= hurdleAmount) {
                         payableAmount = 0;
                         appliedRule = `Salary Only (Hurdle Not Met: > ₹${hurdleAmount.toLocaleString()})`;
                    } else {
                         const leadSource = sa.leadSource || 'our_lead'; 
                         const subAgentRevenueShare = (leadSource === 'their_lead' ? subAgentProfile.secondaryRevenueShare : subAgentProfile.primaryRevenueShare) || 0;
                         
                         if (subAgentRevenueShare > 0) {
                            const commissionableAmount = isHurdleApplicable ? agentShareAfterPassback - hurdleAmount : agentShareAfterPassback;
                            payableAmount = (commissionableAmount * subAgentRevenueShare) / 100;
                            appliedRule = isHurdleApplicable 
                                ? `${subAgentRevenueShare}% of amount above hurdle (₹${(commissionableAmount).toLocaleString()})`
                                : `${subAgentRevenueShare}% of Agent's Share`;
                         } else {
                            appliedRule = "No applicable revenue share %";
                         }
                    }
                }
            } else {
                appliedRule = "Profile not found";
            }
            
            // Correctly sum only payouts related to THIS booking.
            const bookingSpecificPayouts = (sa.payouts || []).filter(p => !p.sourceTransactionId);
            const totalPaidToSubAgent = bookingSpecificPayouts.reduce((sum, p) => sum + p.amount, 0);

            return { ...sa, payableAmount, appliedRule, hurdleDetails, totalPaid: totalPaidToSubAgent, balanceDue: payableAmount - totalPaidToSubAgent };
        });

        const subAgentTotalPayable = subAgentsWithDetails.reduce((sum, sa) => sum + (sa.payableAmount || 0), 0);
        const allPayoutsToSubAgents = subAgentsWithDetails.flatMap(sa => sa.payouts || []).reduce((sum, p) => sum + p.amount, 0);

        const agentNetPayable = agentShareGross - (agentSplit.buyerPassbackAmount || 0) - subAgentTotalPayable;
        
        return { 
            ...agentSplit, 
            shareAmount: agentShareGross, 
            netPayable: agentNetPayable, 
            subAgents: subAgentsWithDetails,
            totalPaidToSubAgents: allPayoutsToSubAgents,
        };
    });

    return {
        grossCommission: grossBookingCommission,
        deductionAmount: deductionAmount,
        netCommission: netCommissionToSplit,
        agents: agentsWithDetails,
    };
};


/**
 * Checks if a booking's commission is eligible for release based on project rules.
 * @param booking The booking to check.
 * @param project The project containing the release rules.
 * @returns True if the commission is eligible, false otherwise.
 */
export const isCommissionEligible = (booking: Booking, project?: Project): boolean => {
    const rules = project?.commissionReleaseRules;
    if (!rules || !rules.conditions || rules.conditions.length === 0) {
        return true; // No rules, so it's immediately eligible
    }

    const { conditions, type: releaseLogic } = rules;

    const checkCondition = (condition: any): boolean => {
        if (condition.type === 'milestone_completed') {
            const milestone = booking.milestones.find(m => m.name === condition.value);
            return !!milestone?.completed;
        }
        if (condition.type === 'payment_received_percent') {
            const totalPaid = booking.derivedTotalPaid;
            const totalCost = booking.derivedTotalDue;
            if (totalCost === 0) return false;
            const paidPercentage = (totalPaid / totalCost) * 100;
            return paidPercentage >= (condition.value as number);
        }
        return false;
    };

    if (releaseLogic === 'all') {
        return conditions.every(checkCondition);
    } else { // 'any'
        return conditions.some(checkCondition);
    }
};

/**
 * Determines the current commission status for a specific agent on a specific booking.
 * @param booking The booking in question.
 * @param agentId The ID of the agent.
 * @param project The project context.
 * @returns The calculated commission status.
 */
export const getAgentCommissionStatusForBooking = (booking: Booking, agentId: string, project?: Project): AgentCommissionStatus => {
    const agent = booking.commission?.agents.find(a => a.id === agentId);
    if (!agent) return 'pending_release';
    
    // If the agent's commission has been marked as received (pre-paid), it's considered 'paid' regardless of rules.
    if ((agent.commissionReceived || 0) > 0) {
        const commissionDetails = calculateBookingCommission(booking, [], []);
        const agentShareDetails = commissionDetails?.agents.find(a => a.id === agentId);
        if (agentShareDetails && Math.abs((agent.commissionReceived || 0) - agentShareDetails.shareAmount) < 1) {
            return 'paid';
        }
    }
    
    if (isCommissionEligible(booking, project)) {
        return 'eligible';
    }

    return 'pending_release';
};


/**
 * Recalculates milestone statuses based on a list of payments.
 * This is a pure function that takes the current milestones and payments and returns a new array of milestones.
 * @param booking The full booking object.
 * @param currentBuyer The full buyer object for the current owner.
 * @returns A new array of milestones with updated `amountReceived` and `completed` statuses.
 */
export const recalculateMilestonesFromPayments = (
    booking: Booking,
    currentBuyer?: Buyer | null
): Milestone[] => {
    // 1. Filter payments relevant to the current state of the booking
    const relevantPayments = (booking.payments || []).filter(p => {
        if (p.category === 'other_charges') return false; // Exclude 'other_charges' from milestone calculations
        if (booking.bookingType === 'primary') return true;
        // Resale logic:
        if (p.paidBy === 'previous_owner') return false; // Ignore seller payments
        if (p.paidBy === 'new_owner') return true; // Always include new owner payments
        // Fallback for older data: associate payment with current owner if paidBy is not set
        return !p.paidBy;
    });

    // 2. Reset all payment-related milestones that are not marked as completed by a previous owner.
    let tempMilestones = (booking.milestones || [])
        .filter(m => !m.id.startsWith('tds-cert-'))
        .map(m => {
            let updatedMilestone = { ...m };
            // Do not reset milestones completed by the previous owner in a resale.
            if (m.completed && m.paidBy === 'previous_owner') {
                 updatedMilestone = { ...updatedMilestone, amountReceived: m.amountDue ?? 0 };
            } else if (m.taskType === 'Payment') {
                updatedMilestone = { ...updatedMilestone, amountReceived: 0, completed: false, linkedPaymentId: null, completionDate: null };
            }
            
            // Explicitly set null for undefined properties
            updatedMilestone.completionDate = updatedMilestone.completionDate || null;
            updatedMilestone.linkedPaymentId = updatedMilestone.linkedPaymentId || null;

            return updatedMilestone;
        });

    // 3. Sort payments chronologically to apply them in the correct order.
    const sortedPayments = [...relevantPayments].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    
    // 4. Process each payment and allocate it to milestones.
    for (const payment of sortedPayments) {
        let amountToAllocate = payment.grossAmount ?? payment.amount;

        // Determine which milestones to target for this payment.
        const allocationTargets = (payment.linkedMilestoneId && payment.linkedMilestoneId !== 'auto')
            ? tempMilestones.filter(m => m.id === payment.linkedMilestoneId)
            : tempMilestones
                .filter(m => {
                    const isCorrectPaymentTarget = 
                        (payment.paidTo === 'seller' && m.name.toLowerCase().includes('previous owner')) ||
                        (payment.paidTo !== 'seller' && !m.name.toLowerCase().includes('previous owner'));

                    return m.taskType === 'Payment' && !m.completed && m.paidBy !== 'previous_owner' && isCorrectPaymentTarget;
                })
                .sort((a, b) => {
                    const dateA = a.date ? startOfDay(new Date(a.date)).getTime() : Infinity;
                    const dateB = b.date ? startOfDay(new Date(b.date)).getTime() : Infinity;
                    if (dateA !== dateB) return dateA - dateB;
                    return a.sequenceIndex - b.sequenceIndex;
                });

        // Allocate the payment amount to the target milestones.
        for (const target of allocationTargets) {
            if (amountToAllocate <= 0.01) break; // Stop if payment is fully allocated.
            
            const milestoneToUpdate = tempMilestones.find(m => m.id === target.id);
            if (!milestoneToUpdate) continue;

            const amountDue = milestoneToUpdate.amountDue ?? 0;
            const alreadyReceived = milestoneToUpdate.amountReceived ?? 0;
            const remainingDue = amountDue - alreadyReceived;

            if (remainingDue > 0) {
                const amountToApply = Math.min(amountToAllocate, remainingDue);
                milestoneToUpdate.amountReceived = alreadyReceived + amountToApply;
                milestoneToUpdate.linkedPaymentId = payment.id;
                amountToAllocate -= amountToApply;

                // Check if the milestone is now fully paid and mark as complete.
                if (milestoneToUpdate.amountReceived >= (amountDue - 0.01)) { // Use a small tolerance for floating point issues
                    milestoneToUpdate.completed = true;
                    milestoneToUpdate.completionDate = new Date(payment.date);
                    // Ensure amountReceived doesn't exceed amountDue due to floating point issues.
                    if (milestoneToUpdate.amountDue) {
                       milestoneToUpdate.amountReceived = milestoneToUpdate.amountDue;
                    }
                }
            }
        }
        
        // 5. If TDS was part of this payment, create a task to get Form 16B.
        if (payment.tdsDeducted && payment.tdsAmount && payment.tdsAmount > 0) {
            const nextSequenceIndex = tempMilestones.length > 0 ? Math.max(...tempMilestones.map(m => m.sequenceIndex)) + 1 : 0;
            const tdsMilestone: Milestone = {
                id: `tds-cert-${payment.id}`,
                name: `Submit Form 16B for ₹${payment.tdsAmount.toLocaleString('en-IN')}`,
                date: new Date(), // Task is due now.
                completed: false,
                taskType: 'Document',
                assignedTo: 'Agent',
                linkedPaymentId: payment.id,
                sequenceIndex: nextSequenceIndex,
                amountDue: null, amountReceived: 0, percentage: null,
                reminderEnabled: false, reminderDays: null,
                completionDate: null,
            };
            tempMilestones.push(tdsMilestone);
        }
    }

    return tempMilestones;
};
