
import { Booking, Project, Buyer } from './types';
import { calculateBookingCommission } from './commission-logic';

// Mock data based on your types
const mockProject: Project = {
    id: 'proj1',
    name: 'Test Project',
    userId: 'user1',
    defaultCommission: {
        type: 'percentage',
        value: 2,
        payableOn: 'booking',
        agents: [{
            id: 'agent1',
            name: 'Super Agent',
            userId: 'user1',
            sharePercentage: 100,
            status: 'pending_release',
        }]
    }
};

const mockPrimaryBooking: Booking = {
    id: 'book1',
    userId: 'user1',
    buyerId: 'buyer1',
    buyerName: 'Primary Buyer',
    bookingDate: new Date('2024-01-01'),
    bookingType: 'primary',
    status: 'active',
    projectInfo: { name: 'Test Project' },
    unitInfo: { number: '101' },
    financials: {
        totalCostWithTax: 5000000,
        netBasicCost: 4000000,
    },
    payments: [],
    milestones: [],
    applicationForm: null,
    derivedTotalDue: 5000000,
    derivedTotalPaid: 0,
    derivedBalance: 5000000,
    derivedCompletionPercentage: 0,
};

const mockResaleBooking: Booking = {
    id: 'book2',
    userId: 'user1',
    buyerId: 'buyer2',
    buyerName: 'Resale Buyer',
    bookingDate: new Date('2024-06-01'),
    bookingType: 'resale',
    status: 'active',
    projectInfo: { name: 'Test Project' },
    unitInfo: { number: '101' },
    financials: { // Original financials
        totalCostWithTax: 5000000,
        netBasicCost: 4000000,
    },
    resaleDetails: {
        originalBookingId: 'book1',
        previousOwnerName: 'Primary Buyer',
        resaleDate: new Date('2024-06-01'),
        resalePrice: 6000000,
        amountPaidToSeller: 2000000,
        developerLiabilityAssumed: 4000000,
        totalConsideration: 6000000,
    },
    payments: [],
    milestones: [],
    applicationForm: null,
    derivedTotalDue: 6000000, // This should be the resale price
    derivedTotalPaid: 0,
    derivedBalance: 6000000,
    derivedCompletionPercentage: 0,
};

describe('calculateBookingCommission', () => {

    it('should calculate percentage-based commission for a primary sale', () => {
        const result = calculateBookingCommission(mockPrimaryBooking, [mockProject]);
        
        // 2% of 4,000,000 (netBasicCost) = 80,000
        expect(result?.grossCommission).toBe(80000);
        expect(result?.agents[0].shareAmount).toBe(80000);
    });

    it('should calculate commission based on the original netBasicCost for a resale booking', () => {
        // The commission from the developer is always based on the original agreement.
        const result = calculateBookingCommission(mockResaleBooking, [mockProject]);
        
        // Still should be 2% of 4,000,000, not the resale price.
        expect(result?.grossCommission).toBe(80000);
        expect(result?.agents[0].shareAmount).toBe(80000);
    });

    it('should handle fixed commission', () => {
        const projectWithFixedCommission: Project = {
            ...mockProject,
            defaultCommission: {
                ...mockProject.defaultCommission!,
                type: 'fixed',
                value: 100000,
            }
        };
        const result = calculateBookingCommission(mockPrimaryBooking, [projectWithFixedCommission]);
        expect(result?.grossCommission).toBe(100000);
        expect(result?.agents[0].shareAmount).toBe(100000);
    });

    it('should handle per sq. ft. commission', () => {
        const projectWithSqFtCommission: Project = {
            ...mockProject,
            defaultCommission: {
                ...mockProject.defaultCommission!,
                type: 'perSqFt',
                value: 100,
                perSqFtAreaType: 'superBuiltUpArea',
            }
        };
        const bookingWithArea: Booking = {
            ...mockPrimaryBooking,
            unitInfo: {
                ...mockPrimaryBooking.unitInfo,
                superBuiltUpArea: '1200 sq. ft.'
            }
        };
        const result = calculateBookingCommission(bookingWithArea, [projectWithSqFtCommission]);
        // 1200 sq. ft. * 100/sq.ft = 120,000
        expect(result?.grossCommission).toBe(120000);
    });

    it('should return null if no commission rule applies', () => {
        const projectWithoutCommission = { ...mockProject, defaultCommission: undefined };
        const bookingWithoutCommission = { ...mockPrimaryBooking, commission: null };
        
        const result = calculateBookingCommission(bookingWithoutCommission, [projectWithoutCommission]);
        expect(result).toBeNull();
    });

    it('should correctly split commission between multiple agents', () => {
        const projectWithSplit: Project = {
            ...mockProject,
            defaultCommission: {
                ...mockProject.defaultCommission!,
                agents: [
                    { id: 'agent1', name: 'Agent A', userId: 'user1', sharePercentage: 60, status: 'pending_release' },
                    { id: 'agent2', name: 'Agent B', userId: 'user2', sharePercentage: 40, status: 'pending_release' },
                ]
            }
        };
        const result = calculateBookingCommission(mockPrimaryBooking, [projectWithSplit]);
        expect(result?.grossCommission).toBe(80000);
        expect(result?.agents.find(a => a.name === 'Agent A')?.shareAmount).toBe(48000); // 60% of 80,000
        expect(result?.agents.find(a => a.name === 'Agent B')?.shareAmount).toBe(32000); // 40% of 80,000
    });
});
