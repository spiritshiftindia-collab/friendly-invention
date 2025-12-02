
"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Booking, AgentSplit, SubAgent, AgentCommissionStatus, Project, SubAgentPayout, LeadSource, InvoicePayment, Agent, PayoutType } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Settings, CheckCircle, Circle, MoreHorizontal, AlertTriangle, ChevronsRight, CornerDownRight, IndianRupee, Edit, Trash2, FileText, UserPlus, PlusCircle, User, ExternalLink, MinusCircle, Star, ChevronDown, FileSignature } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CommissionSetupSheet } from "./CommissionSetupSheet";
import { SubAgentPayoutSheet } from "./SubAgentPayoutSheet";
import { useBookings } from "@/context/BookingContext";
import { useAuth } from "@/context/AuthContext";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/tooltip";
import { EditBookingModal } from "./EditBookingModal";
import { calculateBookingCommission } from "@/lib/commission-logic";
import { RecordPassbackSheet } from "./RecordPassbackSheet";
import { RecordBookingBonusSheet } from "./RecordBookingBonusSheet";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible";


const formatCurrency = (value: number) => `₹${value.toLocaleString('en-IN')}`;

interface CommissionLedgerProps {
  booking: Booking;
}

const statusConfig: Record<AgentCommissionStatus, { label: string; color: string; icon: React.ReactNode }> = {
    pending_release: { label: "Pending", color: "text-slate-500", icon: <Circle className="mr-2 h-3 w-3" /> },
    eligible: { label: "Eligible", color: "text-amber-600", icon: <ChevronsRight className="mr-2 h-3 w-3" /> },
    paid: { label: "Paid", color: "text-green-600", icon: <CheckCircle className="mr-2 h-3 w-3" /> },
};

const PayoutRow = ({ payout, onEdit, onDelete }: { payout: SubAgentPayout & { agent: AgentSplit, subAgent: SubAgent }, onEdit: () => void, onDelete: () => void }) => (
    <TableRow className="text-sm bg-background hover:bg-muted/50">
        <TableCell className="pl-12 text-muted-foreground" colSpan={2}>
             <div className="flex items-center gap-2">
                <CornerDownRight className="h-4 w-4" />
                <span>
                    {payout.payoutType === 'bonus' ? 'Bonus to' : 'Payout to'} {payout.subAgentName} on {format(new Date(payout.date), 'dd MMM yyyy')}
                </span>
            </div>
        </TableCell>
        <TableCell className="text-right font-medium text-red-500">- {formatCurrency(payout.amount)}</TableCell>
        <TableCell><Badge variant='default' className="bg-green-100 text-green-800">Paid</Badge></TableCell>
        <TableCell className="text-right">
            <DropdownMenu>
                <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-6 w-6"><MoreHorizontal className="h-4 w-4"/></Button></DropdownMenuTrigger>
                <DropdownMenuContent>
                    <DropdownMenuItem onClick={onEdit}><Edit className="mr-2 h-4 w-4"/> Edit</DropdownMenuItem>
                    {payout.proofDocument && (<DropdownMenuItem asChild><a href={payout.proofDocument.url} target="_blank" rel="noopener noreferrer"><FileText className="mr-2 h-4 w-4" /> View Proof</a></DropdownMenuItem>)}
                    <DropdownMenuItem className="text-destructive" onClick={onDelete}><Trash2 className="mr-2 h-4 w-4"/> Delete</DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </TableCell>
    </TableRow>
);

const DesktopView = ({ commissionData, booking, financialSummary, onOpenPayoutSheet, onOpenPassbackSheet, setPayoutToDelete, setIsRecordBonusSheetOpen, setIsSetupSheetOpen }: {
    commissionData: NonNullable<ReturnType<typeof calculateBookingCommission>>,
    booking: Booking,
    financialSummary: any,
    onOpenPayoutSheet: (agent: AgentSplit, subAgent: SubAgent, payout?: SubAgentPayout) => void,
    onOpenPassbackSheet: (agent: AgentSplit) => void,
    setPayoutToDelete: (payout: {payout: SubAgentPayout, agent: AgentSplit}) => void,
    setIsRecordBonusSheetOpen: (open: boolean) => void,
    setIsSetupSheetOpen: (open: boolean) => void,
}) => (
     <div className="border-t">
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead className="w-[30%]">Agent Name / Payout Type</TableHead>
                    <TableHead className="w-[25%]">Share / Rule</TableHead>
                    <TableHead className="w-[15%] text-right">Payable (₹)</TableHead>
                    <TableHead className="w-[15%]">Status</TableHead>
                    <TableHead className="w-[15%] text-right">Actions</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {commissionData.agents.map(agent => (
                   <React.Fragment key={agent.id}>
                       <TableRow className="font-semibold bg-muted/30">
                           <TableCell>{agent.name}</TableCell>
                           <TableCell>{agent.sharePercentage}%</TableCell>
                           <TableCell className="text-right">{formatCurrency(agent.shareAmount)}</TableCell>
                           <TableCell>
                               <div className={cn("flex items-center", statusConfig[agent.status].color)}>
                                   {statusConfig[agent.status].icon} {statusConfig[agent.status].label}
                               </div>
                           </TableCell>
                           <TableCell className="text-right"></TableCell>
                       </TableRow>
                       {agent.buyerPassbackAmount && agent.buyerPassbackAmount > 0 && (
                           <TableRow>
                               <TableCell className="pl-12"><div className="flex items-center gap-2 text-muted-foreground"><MinusCircle className="h-4 w-4 text-red-500" /> Buyer Passback</div></TableCell>
                               <TableCell></TableCell>
                               <TableCell className="text-right font-medium text-red-500">- {formatCurrency(agent.buyerPassbackAmount)}</TableCell>
                               <TableCell>
                                   {(agent.buyerPassbackPayments || []).length > 0
                                        ? <Badge variant='default' className='bg-green-100 text-green-800'>Paid</Badge>
                                        : <Badge variant='secondary'>Pending</Badge>
                                   }
                               </TableCell>
                               <TableCell className="text-right">
                                   {(agent.buyerPassbackPayments || []).length === 0 ? (
                                       <Button variant="outline" size="sm" onClick={() => onOpenPassbackSheet(agent)}>Record Payment</Button>
                                   ) : (
                                      (agent.buyerPassbackPayments || []).map(p => (
                                          <DropdownMenu key={p.id}>
                                              <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-6 w-6"><MoreHorizontal className="h-4 w-4"/></Button></DropdownMenuTrigger>
                                              <DropdownMenuContent>
                                                  {p.proofDocument && (<DropdownMenuItem asChild><a href={p.proofDocument.url} target="_blank" rel="noopener noreferrer"><FileText className="mr-2 h-4 w-4" /> View Proof</a></DropdownMenuItem>)}
                                              </DropdownMenuContent>
                                          </DropdownMenu>
                                      ))
                                   )}
                               </TableCell>
                           </TableRow>
                       )}
                       {(agent.subAgents || []).map(subAgent => {
                           const commissionPayouts = (subAgent.payouts || []).filter(p => p.payoutType !== 'bonus');
                           return (
                            <React.Fragment key={subAgent.id}>
                                <TableRow>
                                    <TableCell className="pl-12"><div className="flex items-center gap-2"><CornerDownRight className="h-4 w-4 text-muted-foreground"/> {subAgent.name} <Badge variant="outline">Sub-Agent</Badge></div></TableCell>
                                    <TableCell><TooltipProvider><Tooltip><TooltipTrigger className="text-xs text-muted-foreground text-left cursor-help">{subAgent.appliedRule}<br/>{subAgent.hurdleDetails?.found && `(Hurdle: ${subAgent.hurdleDetails.met ? 'Met' : 'Not Met'})`}</TooltipTrigger><TooltipContent><p>{subAgent.appliedRule}</p></TooltipContent></Tooltip></TooltipProvider></TableCell>
                                    <TableCell className="text-right font-medium text-red-500">- {formatCurrency(subAgent.payableAmount)}</TableCell>
                                    <TableCell>{commissionPayouts.length} payout(s) recorded</TableCell>
                                    <TableCell className="text-right">
                                        <Button variant="outline" size="sm" onClick={() => onOpenPayoutSheet(agent, subAgent)}>
                                           <PlusCircle className="mr-2 h-4 w-4"/> Payout
                                        </Button>
                                    </TableCell>
                                </TableRow>
                                 {commissionPayouts.map(p => (
                                     <PayoutRow key={p.id} payout={{...p, agent, subAgent}} onEdit={() => onOpenPayoutSheet(agent, subAgent, p)} onDelete={() => setPayoutToDelete({payout: p, agent})} />
                                 ))}
                            </React.Fragment>
                        )})}
                   </React.Fragment>
                ))}

                {booking.bookingBonus && booking.bookingBonus.amount > 0 && (
                    <>
                         <TableRow className="font-semibold bg-muted/30 border-t-2 border-primary/20">
                           <TableCell>Booking Bonus</TableCell>
                           <TableCell></TableCell>
                           <TableCell className="text-right text-green-600">+ {formatCurrency(booking.bookingBonus.amount)}</TableCell>
                           <TableCell><Badge variant="secondary" className="bg-green-100 text-green-800">Received</Badge></TableCell>
                           <TableCell className="text-right">
                                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setIsRecordBonusSheetOpen(true)}>
                                    <Edit className="h-4 w-4" />
                                </Button>
                           </TableCell>
                       </TableRow>
                       {commissionData.agents.flatMap(a => (a.subAgents || []).flatMap(sa => (sa.payouts || []).filter(p => p.payoutType === 'bonus').map(p => ({...p, agent: a, subAgent: sa })) )).map(payout => (
                           <PayoutRow key={payout.id} payout={payout} onEdit={() => onOpenPayoutSheet(payout.agent, payout.subAgent, payout)} onDelete={() => setPayoutToDelete({payout, agent: payout.agent})} />
                       ))}
                    </>
                )}
            </TableBody>
        </Table>
    </div>
);

const MobileView = ({ commissionData, booking, financialSummary, onOpenPayoutSheet, onOpenPassbackSheet, setPayoutToDelete }: {
    commissionData: NonNullable<ReturnType<typeof calculateBookingCommission>>,
    booking: Booking,
    financialSummary: any,
    onOpenPayoutSheet: (agent: AgentSplit, subAgent: SubAgent, payout?: SubAgentPayout) => void,
    onOpenPassbackSheet: (agent: AgentSplit) => void,
    setPayoutToDelete: (payout: {payout: SubAgentPayout, agent: AgentSplit}) => void,
}) => (
    <div className="p-4 space-y-4">
        {commissionData.agents.map(agent => (
            <Card key={agent.id} className="bg-muted/50">
                <CardHeader className="pb-3">
                    <div className="flex justify-between items-start">
                        <CardTitle className="text-base">{agent.name}</CardTitle>
                        <div className={cn("flex items-center text-sm font-semibold", statusConfig[agent.status].color)}>
                            {statusConfig[agent.status].icon} {statusConfig[agent.status].label}
                        </div>
                    </div>
                    <CardDescription>{agent.sharePercentage}% Share</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                    <div className="flex justify-between items-baseline">
                        <span className="text-sm">Commission Share</span>
                        <span className="font-bold text-lg">{formatCurrency(agent.shareAmount)}</span>
                    </div>
                    {agent.buyerPassbackAmount && agent.buyerPassbackAmount > 0 && (
                        <div className="flex justify-between items-baseline text-sm">
                            <span className="text-muted-foreground">Buyer Passback</span>
                            <span className="font-semibold text-red-500">- {formatCurrency(agent.buyerPassbackAmount)}</span>
                        </div>
                    )}
                     <Collapsible>
                        <CollapsibleContent className="space-y-3 pt-3 border-t">
                             {(agent.subAgents || []).map(subAgent => {
                                 const commissionPayouts = (subAgent.payouts || []).filter(p => p.payoutType !== 'bonus');
                                 return (
                                     <div key={subAgent.id} className="text-sm pl-2 border-l-2">
                                         <div className="flex justify-between items-baseline">
                                             <span className="text-muted-foreground">{subAgent.name} (Sub-Agent)</span>
                                             <span className="font-semibold text-red-500">- {formatCurrency(subAgent.payableAmount)}</span>
                                         </div>
                                         {commissionPayouts.map(p => (
                                             <div key={p.id} className="flex justify-between items-baseline pl-4">
                                                <span className="text-xs text-muted-foreground">Payout on {format(new Date(p.date), 'dd MMM')}</span>
                                                <span className="text-xs font-semibold">{formatCurrency(p.amount)}</span>
                                            </div>
                                         ))}
                                          <Button variant="link" size="sm" className="p-0 h-auto text-xs" onClick={() => onOpenPayoutSheet(agent, subAgent)}>
                                            <PlusCircle className="mr-1 h-3 w-3" /> Record Payout
                                         </Button>
                                     </div>
                                 )
                             })}
                        </CollapsibleContent>
                        {(agent.subAgents || []).length > 0 && (
                             <CollapsibleTrigger asChild>
                                <Button variant="link" size="sm" className="p-0 h-auto text-xs mt-2">
                                    Show Sub-Agent Details <ChevronDown className="h-3 w-3 ml-1" />
                                </Button>
                            </CollapsibleTrigger>
                        )}
                    </Collapsible>
                </CardContent>
                <CardFooter className="bg-background p-2 border-t text-sm justify-between font-bold">
                    <span>Net for {agent.name}</span>
                    <span>{formatCurrency(agent.netPayable)}</span>
                </CardFooter>
            </Card>
        ))}
         {booking.bookingBonus && booking.bookingBonus.amount > 0 && (
            <Card className="bg-green-500/10 border-green-500/20">
                <CardHeader>
                     <CardTitle className="text-base flex justify-between">Booking Bonus <span className="text-green-600">{formatCurrency(booking.bookingBonus.amount)}</span></CardTitle>
                </CardHeader>
            </Card>
         )}
    </div>
);


export function CommissionLedger({ booking }: CommissionLedgerProps) {
  const { user } = useAuth();
  const { projects, agents, deleteSubAgentPayout } = useBookings();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  
  const [isSetupSheetOpen, setIsSetupSheetOpen] = useState(false);
  const [isRecordBonusSheetOpen, setIsRecordBonusSheetOpen] = useState(false);
  const [isRecordPassbackOpen, setIsRecordPassbackOpen] = useState(false);
  const [passbackAgent, setPassbackAgent] = useState<AgentSplit | null>(null);
  const [isEditBookingOpen, setIsEditBookingOpen] = useState(false);
  const [payoutSheetState, setPayoutSheetState] = useState<{ isOpen: boolean; agent?: AgentSplit; payout?: SubAgentPayout; subAgent?: SubAgent; }>({ isOpen: false });
  const [payoutToDelete, setPayoutToDelete] = useState<{payout: SubAgentPayout, agent: AgentSplit} | null>(null);

  const commissionData = useMemo(() => {
    if (!agents || agents.length === 0 || !projects || projects.length === 0) return null;
    return calculateBookingCommission(booking, projects, agents);
  }, [booking, projects, agents]);
  
  const handleDeletePayout = async () => {
    if (!payoutToDelete) return;
    const { payout, agent } = payoutToDelete;
    try {
        await deleteSubAgentPayout(booking.id, agent.id, payout.id);
        toast({title: "Payout Deleted", description: "The payout record has been removed."});
    } catch(err) {
        const errorMessage = err instanceof Error ? err.message : "An unknown error occurred.";
        toast({ title: "Deletion Failed", description: errorMessage, variant: "destructive" });
    } finally {
        setPayoutToDelete(null);
    }
  }
  
  const handleOpenPayoutSheet = (agent: AgentSplit, subAgent: SubAgent, payout?: SubAgentPayout) => {
    setPayoutSheetState({ isOpen: true, agent, subAgent, payout });
  };
  
  const handleOpenPassbackSheet = (agent: AgentSplit) => {
    setPassbackAgent(agent);
    setIsRecordPassbackOpen(true);
  }
  
  const financialSummary = useMemo(() => {
    if (!commissionData || !user) return { totalReceivable: 0, totalPaidByYou: 0, totalToBePaid: 0, netPositionForYou: 0 };
    
    const userAgentSplit = commissionData.agents.find(a => a.userId === user.uid);
    if (!userAgentSplit) return { totalReceivable: 0, totalPaidByYou: 0, totalToBePaid: 0, netPositionForYou: 0 };

    const commissionReceivable = userAgentSplit.shareAmount;
    const bonusReceivable = booking.bookingBonus?.amount || 0;
    const totalReceivable = commissionReceivable + bonusReceivable;

    const passbackAlreadyPaid = (userAgentSplit.buyerPassbackPayments || []).reduce((sum, p) => sum + (p.grossAmount ?? p.amount), 0);
    const subAgentPayouts = (userAgentSplit.subAgents || []).flatMap(sa => sa.payouts || []);
    const totalPaidByYou = passbackAlreadyPaid + subAgentPayouts.reduce((sum, p) => sum + p.amount, 0);
    
    const pendingPassback = (userAgentSplit.buyerPassbackAmount || 0) - passbackAlreadyPaid;
    const pendingCommissionToSubAgents = (userAgentSplit.subAgents || []).reduce((sum, sa) => {
        const totalPayable = sa.payableAmount || 0;
        const totalPaid = (sa.payouts || []).filter(p => p.payoutType !== 'bonus').reduce((pSum, p) => pSum + p.amount, 0);
        return sum + (totalPayable - totalPaid);
    }, 0);
    const totalToBePaid = (pendingPassback > 0 ? pendingPassback : 0) + (pendingCommissionToSubAgents > 0 ? pendingCommissionToSubAgents : 0);

    const netPositionForYou = totalReceivable - totalPaidByYou - totalToBePaid;

    return {
        totalReceivable,
        totalPaidByYou,
        totalToBePaid,
        netPositionForYou
    };
}, [commissionData, user, booking.bookingBonus]);

  if (isMobile === undefined) return null;

  return (
    <>
      <Card className="shadow-lg">
        <CardHeader>
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2">
            <div>
              <CardTitle>Commission &amp; Brokerage</CardTitle>
              <CardDescription>Manage and track commission and bonus payouts for this booking.</CardDescription>
            </div>
            <div className="flex gap-2 self-end sm:self-center flex-wrap">
              <Button asChild variant="outline" size="sm">
                <Link href={`/invoices/create?bookingId=${booking.id}`}>
                  <FileSignature className="mr-2 h-4 w-4" /> Create Invoice
                </Link>
              </Button>
              <Button variant="outline" size="sm" onClick={() => setIsRecordBonusSheetOpen(true)}>
                <Star className="mr-2 h-4 w-4" /> Record Bonus
              </Button>
              <Button variant="outline" size="sm" onClick={() => setIsSetupSheetOpen(true)}><Settings className="mr-2 h-4 w-4" />{booking.commission?.value ? 'Edit Setup' : 'Setup Commission'}</Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {!commissionData ? (
             <div className="px-6 py-10 text-center text-muted-foreground border-t"><p>Commission not set up for this booking yet.</p></div>
          ) : (
            isMobile ? (
                 <MobileView 
                    commissionData={commissionData}
                    booking={booking}
                    financialSummary={financialSummary}
                    onOpenPayoutSheet={handleOpenPayoutSheet}
                    onOpenPassbackSheet={handleOpenPassbackSheet}
                    setPayoutToDelete={setPayoutToDelete}
                 />
            ) : (
                 <DesktopView 
                    commissionData={commissionData}
                    booking={booking}
                    financialSummary={financialSummary}
                    onOpenPayoutSheet={handleOpenPayoutSheet}
                    onOpenPassbackSheet={handleOpenPassbackSheet}
                    setPayoutToDelete={setPayoutToDelete}
                    setIsRecordBonusSheetOpen={setIsRecordBonusSheetOpen}
                    setIsSetupSheetOpen={setIsSetupSheetOpen}
                 />
            )
          )}
        </CardContent>
         {commissionData && (
            <CardFooter className="bg-muted/30 p-4 border-t">
                <div className="w-full ml-auto sm:w-auto sm:max-w-sm space-y-2">
                    <div className="flex justify-between text-sm">
                        <span>Total Receivable From Developer</span>
                        <span className="font-semibold">{formatCurrency(financialSummary.totalReceivable)}</span>
                    </div>
                     <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Total Paid Out By You</span>
                        <span className="font-medium text-destructive">- {formatCurrency(financialSummary.totalPaidByYou)}</span>
                    </div>
                     <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Total To Be Paid (Outstanding)</span>
                        <span className="font-medium text-amber-600">- {formatCurrency(financialSummary.totalToBePaid)}</span>
                    </div>
                     <Separator />
                     <div className="flex justify-between font-bold text-lg text-primary">
                        <span>Your Final Net Earning</span>
                        <span>{formatCurrency(financialSummary.netPositionForYou)}</span>
                    </div>
                </div>
            </CardFooter>
         )}
      </Card>
      
      <CommissionSetupSheet booking={booking} isOpen={isSetupSheetOpen} onOpenChange={setIsSetupSheetOpen} />
      <RecordBookingBonusSheet booking={booking} isOpen={isRecordBonusSheetOpen} onOpenChange={setIsRecordBonusSheetOpen} />
      {payoutSheetState.agent && (
        <SubAgentPayoutSheet 
            isOpen={payoutSheetState.isOpen}
            onOpenChange={(open) => { if (!open) setPayoutSheetState({ isOpen: false })}}
            booking={booking}
            agent={payoutSheetState.agent}
            subAgent={payoutSheetState.subAgent}
            payout={payoutSheetState.payout}
        />
      )}
       {passbackAgent && (
        <RecordPassbackSheet isOpen={isRecordPassbackOpen} onOpenChange={setIsRecordPassbackOpen} booking={booking} agent={passbackAgent} />
       )}

       <AlertDialog open={!!payoutToDelete} onOpenChange={(open) => !open && setPayoutToDelete(null)}>
            <AlertDialogContent>
                <AlertDialogHeader><AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle><AlertDialogDescription>This will permanently delete this payout record of ₹{payoutToDelete?.payout.amount.toLocaleString()} to {payoutToDelete?.payout.subAgentName}. This action cannot be undone.</AlertDialogDescription></AlertDialogHeader>
                <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={handleDeletePayout} className="bg-destructive hover:bg-destructive/90 text-destructive-foreground">Yes, delete payout</AlertDialogAction></AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    </>
  );
}

    