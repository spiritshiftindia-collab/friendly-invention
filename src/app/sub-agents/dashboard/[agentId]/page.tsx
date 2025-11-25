

'use client';

import { useParams, useRouter, notFound } from "next/navigation";
import { useBookings } from "@/context/BookingContext";
import { useAuth } from "@/context/AuthContext";
import { useMemo, useState, useEffect, useRef } from "react";
import type { Booking, SubAgentPayout, ConsolidatedTransaction, Agent, AgentSplit, SubAgent, SubAgentInvoice } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { ArrowLeft, BookOpen, IndianRupee, TrendingUp, Share2, Loader2, PlusCircle, Briefcase, FileUp, FileText, Trash2, MoreHorizontal, WandSparkles } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { SubAgentBookingCard } from "@/components/agent/SubAgentBookingCard";
import { RecordGeneralPayoutSheet } from "@/components/agent/RecordGeneralPayoutSheet";
import { SubAgentLedger } from "@/components/agent/SubAgentLedger";
import { SubAgentPayoutSheet } from "@/components/booking/SubAgentPayoutSheet";
import { uploadFile } from "@/lib/storage";
import Link from 'next/link';
import { calculateBookingCommission, getAgentCommissionStatusForBooking } from "@/lib/commission-logic";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { SearchableDatePicker } from "@/components/ui/searchable-date-picker";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { format } from "date-fns";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { extractPaymentInfo } from "@/ai/flows/extractPaymentInfo";
import { safeParseDate } from "@/lib/utils";

const formatCurrency = (value: number) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const fileToDataUri = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
};

const invoiceFormSchema = z.object({
  invoiceNumber: z.string().optional(),
  amount: z.coerce.number().positive("Amount must be positive."),
  date: z.date({ required_error: "Invoice date is required." }),
  notes: z.string().optional(),
});

function InvoiceManager({ agent }: { agent: Agent }) {
    const { addAgentInvoice, deleteAgentInvoice } = useBookings();
    const { toast } = useToast();
    const [isProcessing, setIsProcessing] = useState(false);
    const [invoiceToDelete, setInvoiceToDelete] = useState<SubAgentInvoice | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [invoiceFile, setInvoiceFile] = useState<File | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const form = useForm<z.infer<typeof invoiceFormSchema>>({
        resolver: zodResolver(invoiceFormSchema),
        defaultValues: { date: new Date() },
    });

    const handleFileSelect = async (file: File | null) => {
        if (!file) return;
        setInvoiceFile(file);
        setIsProcessing(true);
        toast({ title: "Scanning Invoice...", description: "AI is extracting the details." });
        
        try {
            const documentDataUri = await fileToDataUri(file);
            const result = await extractPaymentInfo({ documentDataUri });

            if(result.amount) form.setValue('amount', result.amount, { shouldValidate: true });
            if(result.paymentDate) form.setValue('date', safeParseDate(result.paymentDate) || new Date(), { shouldValidate: true });
            if(result.notes) form.setValue('invoiceNumber', result.notes, { shouldValidate: true });

            toast({ title: "Details Extracted!", description: "Please review the auto-filled details and save." });
        } catch(e: any) {
            toast({ title: "Scan Failed", description: e.message, variant: "destructive" });
        } finally {
            setIsProcessing(false);
        }
    }
    
    const onSave = async (values: z.infer<typeof invoiceFormSchema>) => {
        if (!invoiceFile) {
            toast({ title: "Missing File", description: "Please select an invoice file to upload.", variant: "destructive" });
            return;
        }

        setIsProcessing(true);
        try {
            const filePath = `subAgentInvoices/${agent.id}/${Date.now()}_${invoiceFile.name}`;
            const url = await uploadFile(filePath, invoiceFile);
            
            await addAgentInvoice(agent.id, {
                ...values,
                file: { url, name: invoiceFile.name },
            });
            toast({ title: "Invoice Uploaded!", description: "The invoice has been saved." });
            form.reset({ date: new Date(), amount: undefined, invoiceNumber: '', notes: '' });
            setInvoiceFile(null);
            if (fileInputRef.current) fileInputRef.current.value = "";
        } catch (e: any) {
            toast({ title: "Upload Failed", description: e.message, variant: "destructive" });
        } finally {
            setIsProcessing(false);
        }
    }
    
    const handleDelete = async () => {
        if (!invoiceToDelete) return;
        setIsDeleting(true);
        try {
            await deleteAgentInvoice(agent.id, invoiceToDelete.id);
            toast({ title: "Invoice Deleted" });
        } catch (e: any) {
            toast({ title: "Delete Failed", description: e.message, variant: "destructive" });
        } finally {
            setIsDeleting(false);
            setInvoiceToDelete(null);
        }
    }
    
    const totalInvoiced = useMemo(() => {
        return (agent.invoices || []).reduce((sum, inv) => sum + inv.amount, 0);
    }, [agent.invoices]);

    return (
        <Card>
            <CardHeader>
                <CardTitle>Invoice Management</CardTitle>
                <CardDescription>Track invoices received from this sub-agent.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSave)} className="p-4 border rounded-lg bg-muted/30 space-y-4">
                        <h4 className="font-semibold text-sm">Upload New Invoice</h4>
                         <input type="file" ref={fileInputRef} className="hidden" accept="application/pdf,image/jpeg,image/png" onChange={(e) => handleFileSelect(e.target.files?.[0] || null)} />
                         <Button type="button" variant="outline" className="w-full" onClick={() => fileInputRef.current?.click()} disabled={isProcessing}>
                            {isProcessing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <WandSparkles className="mr-2 h-4 w-4" />}
                            {invoiceFile ? `Re-scan '${invoiceFile.name}'` : 'Scan Invoice & Auto-fill'}
                        </Button>
                        
                         <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <FormField control={form.control} name="amount" render={({ field }) => (<FormItem><FormLabel>Invoice Amount</FormLabel><FormControl><Input type="number" placeholder="e.g. 150000" {...field} value={field.value ?? ""} /></FormControl><FormMessage/></FormItem>)} />
                            <FormField control={form.control} name="date" render={({ field }) => (<FormItem><FormLabel>Invoice Date</FormLabel><FormControl><SearchableDatePicker date={field.value} setDate={field.onChange} /></FormControl><FormMessage/></FormItem>)} />
                            <FormField control={form.control} name="invoiceNumber" render={({ field }) => (<FormItem><FormLabel>Invoice Number (Optional)</FormLabel><FormControl><Input placeholder="e.g. INV-007" {...field} value={field.value ?? ""} /></FormControl><FormMessage/></FormItem>)} />
                             <FormField control={form.control} name="notes" render={({ field }) => (<FormItem><FormLabel>Notes (Optional)</FormLabel><FormControl><Input placeholder="e.g. Q2 Commissions" {...field} value={field.value ?? ""} /></FormControl><FormMessage/></FormItem>)} />
                        </div>
                        <Button type="submit" className="w-full" disabled={isProcessing || !invoiceFile}>
                           {isProcessing ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <FileUp className="mr-2 h-4 w-4"/>}
                            Save Invoice
                        </Button>
                    </form>
                </Form>

                <div>
                    <h4 className="font-semibold text-sm mb-2">Uploaded Invoices</h4>
                    {agent.invoices && agent.invoices.length > 0 ? (
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Date</TableHead>
                                        <TableHead>Number</TableHead>
                                        <TableHead className="text-right">Amount</TableHead>
                                        <TableHead className="text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {agent.invoices.map(inv => (
                                        <TableRow key={inv.id}>
                                            <TableCell>{format(new Date(inv.date), 'dd MMM, yyyy')}</TableCell>
                                            <TableCell>{inv.invoiceNumber || '-'}</TableCell>
                                            <TableCell className="text-right font-medium">{formatCurrency(inv.amount)}</TableCell>
                                            <TableCell className="text-right">
                                                 <DropdownMenu>
                                                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-7 w-7"><MoreHorizontal className="h-4 w-4"/></Button></DropdownMenuTrigger>
                                                    <DropdownMenuContent>
                                                        <DropdownMenuItem asChild><a href={inv.file.url} target="_blank" rel="noopener noreferrer"><FileText className="mr-2 h-4 w-4"/>View File</a></DropdownMenuItem>
                                                        <DropdownMenuItem className="text-destructive" onClick={() => setInvoiceToDelete(inv)}><Trash2 className="mr-2 h-4 w-4"/>Delete</DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                                <CardFooter>
                                    <TableRow>
                                        <TableCell colSpan={2} className="font-bold">Total Invoiced</TableCell>
                                        <TableCell colSpan={2} className="text-right font-bold">{formatCurrency(totalInvoiced)}</TableCell>
                                    </TableRow>
                                </CardFooter>
                            </Table>
                        </div>
                    ) : (
                        <p className="text-sm text-center text-muted-foreground p-6 border rounded-md">No invoices uploaded yet.</p>
                    )}
                </div>
            </CardContent>
             <AlertDialog open={!!invoiceToDelete} onOpenChange={(open) => !open && setInvoiceToDelete(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader><AlertDialogTitle>Delete this invoice?</AlertDialogTitle><AlertDialogDescription>This action will permanently delete the invoice record and its associated file. It cannot be undone.</AlertDialogDescription></AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDelete} disabled={isDeleting}>
                            {isDeleting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin"/> Deleting...</> : "Yes, Delete"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Card>
    )
}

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
  const totalInvoiced = (agentProfile?.invoices || []).reduce((sum, inv) => sum + inv.amount, 0);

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

        {agentProfile && <InvoiceManager agent={agentProfile} />}
        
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

