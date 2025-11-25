
"use client";

import { useMemo } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { ExternalLink, IndianRupee, BookOpen, MoreVertical, Edit, Trash2, PlusCircle, FileText, Star, FileWarning } from "lucide-react";
import type { Booking, AgentSplit, SubAgent, SubAgentPayout, Agent } from "@/lib/types";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/context/AuthContext";
import { useBookings } from "@/context/BookingContext";
import { calculateBookingCommission } from "@/lib/commission-logic";
import { Tooltip, TooltipProvider, TooltipTrigger, TooltipContent } from "../ui/tooltip";


interface PayoutHistoryProps {
  payouts: SubAgentPayout[];
  onOpenPayoutSheet: (payout?: SubAgentPayout) => void;
  onDeletePayout: (payoutId: string, sourceTransactionId?: string) => void;
}

const PayoutHistory = ({ payouts, onOpenPayoutSheet, onDeletePayout }: PayoutHistoryProps) => {
    if (!payouts || payouts.length === 0) {
        return (
            <div className="text-center p-4 bg-muted/50 rounded-md text-xs text-muted-foreground">
                No payouts recorded for this booking yet.
            </div>
        );
    }
    
    return (
        <div className="rounded-md border">
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Notes/Reference</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {payouts.map(p => (
                        <TableRow key={p.id} className="text-sm">
                            <TableCell>{format(new Date(p.date), 'dd MMM yyyy')}</TableCell>
                            <TableCell className="font-semibold text-green-600">₹{p.amount.toLocaleString()}</TableCell>
                            <TableCell>
                                <div className="flex items-center gap-2">
                                <Badge variant={p.payoutType === 'bonus' ? 'default' : 'secondary'} className={p.payoutType === 'bonus' ? 'bg-amber-100 text-amber-800' : ''}>
                                    {p.payoutType === 'bonus' ? 'Bonus' : 'Commission'}
                                </Badge>
                                {!p.subAgentInvoice?.url && (
                                    <TooltipProvider>
                                        <Tooltip>
                                            <TooltipTrigger>
                                                <FileWarning className="h-4 w-4 text-amber-500" />
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                <p>Invoice not uploaded</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    </TooltipProvider>
                                )}
                                </div>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">{p.notes || p.referenceNumber}</TableCell>
                            <td className="p-2 text-right">
                                <div className="flex items-center justify-end">
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button variant="ghost" size="icon" className="h-6 w-6"><MoreVertical className="h-4 w-4"/></Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent>
                                            {p.subAgentInvoice?.url && (
                                                <DropdownMenuItem asChild>
                                                    <a href={p.subAgentInvoice.url} target="_blank" rel="noopener noreferrer"><FileText className="mr-2 h-4 w-4" /> View Invoice</a>
                                                </DropdownMenuItem>
                                            )}
                                            <DropdownMenuItem onClick={() => onOpenPayoutSheet(p)}><Edit className="mr-2 h-4 w-4"/>Edit / Add Invoice</DropdownMenuItem>
                                            <DropdownMenuItem className="text-destructive" onClick={() => onDeletePayout(p.id, p.sourceTransactionId)}><Trash2 className="mr-2 h-4 w-4"/>Delete</DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </div>
                            </td>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
}

interface SubAgentBookingCardProps {
  booking: Booking;
  agentId: string;
  onOpenPayoutSheet: (booking: Booking, agent: AgentSplit, subAgent?: Agent, payout?: SubAgentPayout) => void;
  onDeletePayout: (payoutId: string, bookingId?: string, sourceTransactionId?: string) => void;
}

export function SubAgentBookingCard({ booking, agentId, onOpenPayoutSheet, onDeletePayout }: SubAgentBookingCardProps) {
    const { user } = useAuth();
    const { projects, agents } = useBookings();
    
  const { subAgent, commissionAmount, totalPaid, balanceDue, totalBonusPaid, superAgent } = useMemo(() => {
    if (!user) return { subAgent: null, commissionAmount: 0, totalPaid: 0, balanceDue: 0, totalBonusPaid: 0, superAgent: null };
    
    const commissionDetails = calculateBookingCommission(booking, projects, agents);
    if (!commissionDetails) return { subAgent: null, commissionAmount: 0, totalPaid: 0, balanceDue: 0, totalBonusPaid: 0, superAgent: null };

    const superAgentSplit = commissionDetails.agents.find(a => a.subAgents?.some(sa => sa.id === agentId));
    if (!superAgentSplit) return { subAgent: null, commissionAmount: 0, totalPaid: 0, balanceDue: 0, totalBonusPaid: 0, superAgent: null };
    
    const subAgentData = superAgentSplit.subAgents?.find(sa => sa.id === agentId);
    if (!subAgentData) return { subAgent: null, commissionAmount: 0, totalPaid: 0, balanceDue: 0, totalBonusPaid: 0, superAgent: null };

    const commissionPaid = (subAgentData.payouts || []).filter(p => p.payoutType !== 'bonus').reduce((sum, p) => sum + p.amount, 0);
    const bonusPaid = (subAgentData.payouts || []).filter(p => p.payoutType === 'bonus').reduce((sum, p) => sum + p.amount, 0);

    return { 
        subAgent: subAgentData, 
        commissionAmount: subAgentData.payableAmount,
        totalPaid: commissionPaid,
        balanceDue: subAgentData.payableAmount - commissionPaid,
        totalBonusPaid: bonusPaid,
        superAgent: superAgentSplit
    };
  }, [booking, agentId, user, projects, agents]);

  const agentProfile = agents.find(a => a.id === agentId);

  if (!subAgent || !superAgent || !agentProfile) return null;

  return (
    <Card className="shadow-sm w-full">
      <CardHeader>
        <div className="flex justify-between items-start gap-4">
          <div>
            <CardTitle className="text-base font-bold">{booking.projectInfo.name} - Unit {booking.unitInfo.number}</CardTitle>
            <CardDescription>Buyer: {booking.buyerName}</CardDescription>
          </div>
          <Button variant="ghost" size="sm" asChild>
              <Link href={`/booking/${booking.id}`}>
                  View Booking
                  <ExternalLink className="ml-2 h-3 w-3" />
              </Link>
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
          <div className="flex items-center gap-3">
            <IndianRupee className="h-8 w-8 text-primary" />
            <div>
              <p className="text-muted-foreground">Commission Due</p>
              <p className="font-bold text-lg">₹{commissionAmount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
             <IndianRupee className="h-8 w-8 text-green-500" />
            <div>
              <p className="text-muted-foreground">Commission Paid</p>
              <p className="font-bold text-lg text-green-600">₹{totalPaid.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
            </div>
          </div>
           <div className="flex items-center gap-3">
            <IndianRupee className="h-8 w-8 text-destructive" />
            <div>
              <p className="text-muted-foreground">Commission Pending</p>
              <p className="font-bold text-lg text-destructive">₹{balanceDue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
            </div>
          </div>
        </div>
        
        {totalBonusPaid > 0 && (
            <div className="flex items-center gap-3 p-3 bg-amber-50 rounded-lg border border-amber-200">
                <Star className="h-6 w-6 text-amber-500" />
                <div>
                    <p className="text-muted-foreground text-sm">Bonus Paid</p>
                    <p className="font-bold text-lg text-amber-600">₹{totalBonusPaid.toLocaleString('en-IN')}</p>
                </div>
            </div>
        )}
        
        <Separator />
        
        <div>
            <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-semibold text-muted-foreground">Payout History</p>
                <Button size="sm" variant="outline" onClick={() => onOpenPayoutSheet(booking, superAgent!, agentProfile)}>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Record Payout
                </Button>
            </div>
            <PayoutHistory 
              payouts={subAgent.payouts || []}
              onOpenPayoutSheet={(payout) => onOpenPayoutSheet(booking, superAgent!, agentProfile, payout)}
              onDeletePayout={(payoutId, sourceTransactionId) => onDeletePayout(payoutId, booking.id, sourceTransactionId)}
            />
        </div>
      </CardContent>
    </Card>
  );
}
