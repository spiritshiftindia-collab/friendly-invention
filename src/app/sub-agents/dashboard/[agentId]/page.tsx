

'use client';

import { useParams, useRouter, notFound } from "next/navigation";
import { useBookings } from "@/context/BookingContext";
import { useAuth } from "@/context/AuthContext";
import { useMemo, useState, useEffect } from "react";
import type { Booking, SubAgentPayout, ConsolidatedTransaction, Agent, AgentSplit, SubAgent } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { ArrowLeft, BookOpen, IndianRupee, TrendingUp, Share2, Loader2, PlusCircle, Briefcase } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { SubAgentBookingCard } from "@/components/agent/SubAgentBookingCard";
import { RecordGeneralPayoutSheet } from "@/components/agent/RecordGeneralPayoutSheet";
import { SubAgentLedger } from "@/components/agent/SubAgentLedger";
import { SubAgentPayoutSheet } from "@/components/booking/SubAgentPayoutSheet";
import Link from 'next/link';
import { calculateBookingCommission, getAgentCommissionStatusForBooking } from "@/lib/commission-logic";

const formatCurrency = (value: number) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

export default function SubAgentBookingsPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const { 
      bookings, isLoading, deleteSubAgentPayout, deleteGeneralPayout,
      getBookingById, agents, projects, getAgentCommissionStatus
  } = useBookings();
  const { toast } = useToast();
  const [isMounted, setIsMounted] = useState(false);
  
  const [generalPayoutState, setGeneralPayoutState] = useState<{isOpen: boolean, subAgent: Agent | null}>({isOpen: false, subAgent: null});
  const [editPayoutState, setEditPayoutState] = useState<{ isOpen: boolean; booking: Booking; agent: AgentSplit; payout?: SubAgentPayout; subAgent?: Agent; }>({ isOpen: false, booking: {} as Booking, agent: {} as AgentSplit });
  const [deleteState, setDeleteState] = useState<{ payoutId: string; bookingId?: string; sourceTransactionId?: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const agentId = params.agentId as string;
  
  const agentPerf = useMemo(() => {
    const agentProfile = agents.find(a => a.id === agentId);
    if (!agentProfile || !user) return null;

    let totalDueToSubAgent = 0;
    
    const relevantBookings = bookings.filter(b => 
        b.commission?.agents.some(a => a.subAgents?.some(sa => sa.id === agentId))
    );

    relevantBookings.forEach(booking => {
        const commissionDetails = calculateBookingCommission(booking, projects, agents);
        if (!commissionDetails) return;
        
        const superAgentSplit = commissionDetails.agents.find(a => a.subAgents?.some(sa => sa.id === agentId));
        if (!superAgentSplit) return;

        const subAgentSplit = superAgentSplit.subAgents?.find(sa => sa.id === agentId);
        if(!subAgentSplit) return;
        
        totalDueToSubAgent += subAgentSplit.payableAmount;
    });
    
    const totalReleasedToSubAgent = (agentProfile.ledger || []).reduce((sum, t) => sum + t.amount, 0);
    const totalPendingForSubAgent = totalDueToSubAgent - totalReleasedToSubAgent;

    return {
        id: agentProfile.id,
        name: agentProfile.name,
        totalBookings: relevantBookings.length,
        totalCommissionDue: totalDueToSubAgent,
        earnedCommission: totalReleasedToSubAgent,
        pendingCommission: totalPendingForSubAgent,
    };
  }, [agentId, agents, bookings, projects, user]);
  
  
  const subAgentBookings = useMemo(() => {
    if (!agentPerf) return [];
    
    return bookings.filter(b => 
      b.commission?.agents.some(a => a.subAgents?.some(sa => sa.id === agentId))
    );
  }, [agentPerf, bookings, agentId]);


  const handleShare = () => {
    if (!isMounted) return;
    const shareUrl = window.location.href;
    navigator.clipboard.writeText(shareUrl).then(() => {
      toast({
        title: "Link Copied!",
        description: "A shareable link to this dashboard has been copied.",
      });
    }).catch(err => {
      console.error('Failed to copy text: ', err);
      toast({
        title: "Copy Failed",
        description: "Could not copy the link. Please try again.",
        variant: "destructive",
      });
    });
  };

  const handleOpenPayoutSheet = (booking: Booking, agent: AgentSplit, subAgent?: Agent, payout?: SubAgentPayout) => {
    setEditPayoutState({ isOpen: true, booking, agent, subAgent, payout });
  };
  
  const handleDeletePayout = (payoutId: string, bookingId?: string, sourceTransactionId?: string) => {
    setDeleteState({ payoutId, bookingId, sourceTransactionId });
  };

  const handleConfirmDelete = async () => {
    if (!deleteState) return;
    setIsDeleting(true);

    try {
        if (deleteState.sourceTransactionId) {
             await deleteGeneralPayout(deleteState.sourceTransactionId);
             toast({ title: "General Payout Deleted", description: "The general payout and all its allocations have been removed." });
        } else if (deleteState.bookingId) {
             const booking = subAgentBookings.find(b => b.id === deleteState.bookingId);
             if (!booking) throw new Error("Could not find booking for this payout");
             const superAgent = booking.commission?.agents.find(a => a.subAgents?.some(sa => sa.id === agentId));
             if (!superAgent) throw new Error("Could not find super-agent for this transaction");
             await deleteSubAgentPayout(deleteState.bookingId, superAgent.id, deleteState.payoutId);
             toast({title: "Payout Deleted", description: "The payout record has been removed."});
        }
    } catch(err) {
        const errorMessage = err instanceof Error ? err.message : `An unknown error occurred: ${err}`;
        toast({ title: "Deletion Failed", description: errorMessage, variant: "destructive" });
    } finally {
        setIsDeleting(false);
        setDeleteState(null);
    }
  }

  const consolidatedTransactions = useMemo((): ConsolidatedTransaction[] => {
    if (!agentPerf) return [];
    
    const agentProfileData = agents.find(a => a.id === agentId);
    
    // Get general payouts from the agent's own ledger
    const generalPayouts = (agentProfileData?.ledger || []).map(t => ({
        ...t,
        id: t.id,
        isAllocation: false,
        subAgentId: agentId,
        subAgentName: agentPerf.name,
        transactionType: 'General Payout',
    } as ConsolidatedTransaction));

    // Get booking-specific payouts from all bookings
    const bookingPayouts = subAgentBookings.flatMap(b => {
        const agent = b.commission?.agents.find(a => a.subAgents?.some(sa => sa.id === agentId));
        if (!agent) return [];
        const subAgent = agent.subAgents?.find(sa => sa.id === agentId);
        return (subAgent?.payouts || []).map(p => ({
            ...p,
            isAllocation: !!p.sourceTransactionId,
            bookingId: b.id,
            projectName: b.projectInfo.name,
            unitNumber: b.unitInfo.number,
            transactionType: p.payoutType === 'bonus' ? 'Bonus' : (p.sourceTransactionId ? 'Allocation' : 'Booking-Specific'),
        }));
    });
    
    return [...generalPayouts, ...bookingPayouts].sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [agentPerf, subAgentBookings, agents, agentId]);

  if (isLoading || !agentPerf) {
    return (
        <div className="flex-grow flex items-center justify-center bg-background">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
    );
  }

  const agentProfile = agents.find(a => a.id === agentId);

  return (
    <>
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <Button variant="ghost" onClick={() => router.back()}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
        <div className="flex gap-2 w-full sm:w-auto">
            {agentProfile && (
                <Button variant="outline" className="flex-1 sm:flex-initial" onClick={() => setGeneralPayoutState({isOpen: true, subAgent: agentProfile})}>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Record Payout
                </Button>
            )}
            <Button onClick={handleShare} disabled={!isMounted} className="flex-1 sm:flex-initial">
                <Share2 className="mr-2 h-4 w-4" />
                Share
            </Button>
        </div>
      </div>

      <div>
        <h1 className="text-2xl font-bold font-headline text-foreground">
          {agentPerf.name}'s Dashboard
        </h1>
        <p className="text-sm text-muted-foreground">
          A detailed breakdown of all bookings and commission.
        </p>
      </div>
      
       <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Bookings</CardTitle>
              <BookOpen className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{agentPerf.totalBookings}</div>
            </CardContent>
          </Card>
           <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Commission Due</CardTitle>
              <IndianRupee className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(agentPerf.totalCommissionDue)}</div>
            </CardContent>
          </Card>
           <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Released Commission</CardTitle>
              <TrendingUp className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{formatCurrency(agentPerf.earnedCommission)}</div>
            </CardContent>
          </Card>
           <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending Commission</CardTitle>
              <IndianRupee className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">{formatCurrency(agentPerf.pendingCommission)}</div>
            </CardContent>
          </Card>
       </div>
        
        {subAgentBookings.map(booking => {
            const superAgent = booking.commission?.agents.find(a => a.subAgents?.some(sa => sa.id === agentId));
            if (!superAgent) return null;
            const subAgent = agents.find(a => a.id === agentId);
            if (!subAgent) return null;

            return (
                <SubAgentBookingCard 
                    key={booking.id}
                    booking={booking}
                    agentId={agentId}
                    onOpenPayoutSheet={(booking, agent, _, payout) => handleOpenPayoutSheet(booking, agent, subAgent, payout)}
                    onDeletePayout={handleDeletePayout}
                />
            );
        })}

        <SubAgentLedger 
            transactions={consolidatedTransactions}
            onOpenPayoutSheet={(booking, agent, _, payout) => handleOpenPayoutSheet(booking, agent, agentProfile, payout)}
            onDeletePayout={handleDeletePayout}
        />
    </div>
    <SubAgentPayoutSheet 
        isOpen={editPayoutState.isOpen}
        onOpenChange={(open) => !open && setEditPayoutState({ isOpen: false, booking: {} as Booking, agent: {} as AgentSplit })}
        booking={editPayoutState.booking}
        agent={editPayoutState.agent}
        subAgent={editPayoutState.subAgent as SubAgent}
        payout={editPayoutState.payout}
    />
     <AlertDialog open={!!deleteState} onOpenChange={(open) => !open && setDeleteState(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this payout record. If this is part of a general payout, all related allocations will also be deleted. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Yes, delete payout
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {generalPayoutState.isOpen && generalPayoutState.subAgent && (
        <RecordGeneralPayoutSheet
            isOpen={generalPayoutState.isOpen}
            onOpenChange={(open) => !open && setGeneralPayoutState({isOpen: false, subAgent: null})}
            subAgent={generalPayoutState.subAgent}
        />
      )}
    </>
  );
}
