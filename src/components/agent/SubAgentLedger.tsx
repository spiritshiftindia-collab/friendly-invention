
"use client";

import * as React from "react";
import { useMemo } from "react";
import { format } from "date-fns";
import type { SubAgentPayout, AgentSplit, Booking, Agent } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FileText, MoreHorizontal, ArrowRight, Edit, Trash2, FileWarning } from "lucide-react";
import Link from "next/link";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { useBookings } from "@/context/BookingContext";
import { Tooltip, TooltipProvider, TooltipContent, TooltipTrigger } from "../ui/tooltip";


export type ConsolidatedTransaction = SubAgentPayout & {
  isAllocation: boolean;
  projectName?: string;
  unitNumber?: string;
  transactionType?: 'Booking-Specific' | 'General Payout' | 'Allocation'
};

interface SubAgentLedgerProps {
  transactions: ConsolidatedTransaction[];
  onOpenPayoutSheet: (booking: Booking, agent: AgentSplit, subAgent?: Agent, payout?: SubAgentPayout) => void;
  onDeletePayout: (payoutId: string, bookingId?: string, sourceTransactionId?: string) => void;
}

const formatCurrency = (value: number) => `₹${value.toLocaleString('en-IN')}`;

const DesktopView = ({ groupedTransactions, renderDetails, onOpenPayoutSheet, onDeletePayout }: {
  groupedTransactions: (ConsolidatedTransaction | {isGroup: true, items: ConsolidatedTransaction[], sourceTransactionId: string})[],
  renderDetails: (t: ConsolidatedTransaction) => React.ReactNode,
  onOpenPayoutSheet: (booking: Booking, agent: AgentSplit, subAgent?: Agent, payout?: SubAgentPayout) => void;
  onDeletePayout: (payoutId: string, bookingId?: string, sourceTransactionId?: string) => void,
}) => {
    const { getBookingById, agents } = useBookings();

    const handleEdit = (payout: SubAgentPayout) => {
        if (!payout.bookingId) return;
        const booking = getBookingById(payout.bookingId);
        const superAgent = booking?.commission?.agents.find(a => a.subAgents?.some(sa => sa.id === payout.subAgentId));
        const subAgent = agents.find(a => a.id === payout.subAgentId);
        if (booking && superAgent) {
            onOpenPayoutSheet(booking, superAgent, subAgent, payout);
        }
    }

    const renderRow = (t: ConsolidatedTransaction, isAllocation = false) => (
      <TableRow key={t.id} className={isAllocation ? 'bg-muted/30' : ''}>
        <TableCell className={isAllocation ? 'pl-8' : ''}>{format(new Date(t.date), 'dd MMM, yyyy')}</TableCell>
        <TableCell>
            <div className="flex items-center gap-2">
            {!isAllocation && (
              <Badge variant={t.transactionType === 'General Payout' ? 'default' : 'secondary'}>
                {t.transactionType || 'Booking-Specific'}
              </Badge>
            )}
            {!t.subAgentInvoice?.url && (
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
        <TableCell>{renderDetails(t)}</TableCell>
        <TableCell className="font-semibold text-right">{formatCurrency(t.amount)}</TableCell>
        <TableCell className="text-right">
           <DropdownMenu>
             <DropdownMenuTrigger asChild>
               <Button variant="ghost" size="icon" className="h-8 w-8"><MoreHorizontal className="h-4 w-4"/></Button>
             </DropdownMenuTrigger>
             <DropdownMenuContent>
                {t.subAgentInvoice?.url && (
                    <DropdownMenuItem asChild>
                    <a href={t.subAgentInvoice.url} target="_blank" rel="noopener noreferrer"><FileText className="mr-2 h-4 w-4"/> View Invoice</a>
                    </DropdownMenuItem>
                )}
                 {!t.isAllocation && t.bookingId && (
                     <DropdownMenuItem onClick={() => handleEdit(t)}>
                        <Edit className="mr-2 h-4 w-4"/> Edit / Add Invoice
                     </DropdownMenuItem>
                 )}
                 <DropdownMenuItem className="text-destructive" onClick={() => onDeletePayout(t.id, t.bookingId, t.sourceTransactionId)}>
                     <Trash2 className="mr-2 h-4 w-4"/> Delete
                 </DropdownMenuItem>
             </DropdownMenuContent>
           </DropdownMenu>
        </TableCell>
      </TableRow>
    );

    return (
        <div className="rounded-md border">
            <Table>
            <TableHeader>
                <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Details</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right">Actions</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {groupedTransactions.map((item, index) => {
                    if ('isGroup' in item) {
                        const totalAmount = item.items.reduce((sum, i) => sum + i.amount, 0);
                        const parent = item.items[0];
                        return (
                            <React.Fragment key={`group-${item.sourceTransactionId}-${index}`}>
                                <TableRow className="bg-muted font-semibold">
                                     <TableCell>{format(new Date(parent.date), 'dd MMM, yyyy')}</TableCell>
                                     <TableCell>
                                        <div className="flex items-center gap-2">
                                            <Badge variant='secondary'>{parent.transactionType}</Badge>
                                             {!parent.subAgentInvoice?.url && (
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
                                     <TableCell>{parent.notes || parent.referenceNumber}</TableCell>
                                     <TableCell className="text-right">{formatCurrency(totalAmount)}</TableCell>
                                     <TableCell className="text-right">
                                         <DropdownMenu>
                                            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8"><MoreHorizontal className="h-4 w-4"/></Button></DropdownMenuTrigger>
                                            <DropdownMenuContent>
                                                {parent.subAgentInvoice?.url && (
                                                    <DropdownMenuItem asChild>
                                                    <a href={parent.subAgentInvoice.url} target="_blank" rel="noopener noreferrer"><FileText className="mr-2 h-4 w-4"/> View Invoice</a>
                                                    </DropdownMenuItem>
                                                )}
                                                <DropdownMenuItem className="text-destructive" onClick={() => onDeletePayout(item.sourceTransactionId, undefined, item.sourceTransactionId)}>
                                                    <Trash2 className="mr-2 h-4 w-4"/> Delete General Payout
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                     </TableCell>
                                </TableRow>
                                {item.items.map(alloc => renderRow(alloc, true))}
                            </React.Fragment>
                        );
                    }
                    return renderRow(item);
                })}
            </TableBody>
            </Table>
        </div>
    )
}

const MobileView = ({ groupedTransactions, renderDetails, onOpenPayoutSheet, onDeletePayout }: {
  groupedTransactions: (ConsolidatedTransaction | {isGroup: true, items: ConsolidatedTransaction[], sourceTransactionId: string})[],
  renderDetails: (t: ConsolidatedTransaction) => React.ReactNode,
  onOpenPayoutSheet: (booking: Booking, agent: AgentSplit, subAgent?: Agent, payout?: SubAgentPayout) => void;
  onDeletePayout: (payoutId: string, bookingId?: string, sourceTransactionId?: string) => void,
}) => {
    const { getBookingById, agents } = useBookings();
    
    const handleEdit = (payout: SubAgentPayout) => {
        if (!payout.bookingId) return;
        const booking = getBookingById(payout.bookingId);
        const superAgent = booking?.commission?.agents.find(a => a.subAgents?.some(sa => sa.id === payout.subAgentId));
        const subAgent = agents.find(a => a.id === payout.subAgentId);
        if (booking && superAgent) {
            onOpenPayoutSheet(booking, superAgent, subAgent, payout);
        }
    }

    const renderCard = (t: ConsolidatedTransaction, isAllocation: boolean = false) => (
         <Card key={t.id} className={isAllocation ? "bg-muted/50 ml-4" : "bg-background"}>
            <CardContent className="p-3">
                 <div className="flex justify-between items-start">
                    <div>
                        <p className="font-semibold">{t.transactionType || 'Booking Payout'}</p>
                        <p className="text-xs text-muted-foreground">{format(new Date(t.date), 'dd MMM, yyyy')}</p>
                    </div>
                    <p className="font-bold text-lg text-primary">{formatCurrency(t.amount)}</p>
                </div>
                <div className="text-sm mt-2 pt-2 border-t flex justify-between items-center">
                    {renderDetails(t)}
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8"><MoreHorizontal className="h-4 w-4"/></Button></DropdownMenuTrigger>
                        <DropdownMenuContent>
                             {!t.isAllocation && t.bookingId && <DropdownMenuItem onClick={() => handleEdit(t)}><Edit className="mr-2 h-4 w-4"/>Edit / Add Invoice</DropdownMenuItem>}
                            <DropdownMenuItem className="text-destructive" onClick={() => onDeletePayout(t.id, t.bookingId, t.sourceTransactionId)}><Trash2 className="mr-2 h-4 w-4"/>Delete</DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </CardContent>
         </Card>
    );
    
    return (
        <div className="space-y-4">
            {groupedTransactions.map((item, index) => {
                if ('isGroup' in item) {
                    const totalAmount = item.items.reduce((sum, i) => sum + i.amount, 0);
                    const parent = item.items[0];
                    return (
                        <Card key={`group-${item.sourceTransactionId}-${index}`}>
                            <CardContent className="p-3">
                                 <div className="flex justify-between items-start">
                                    <div>
                                        <p className="font-semibold">{parent.transactionType}</p>
                                        <p className="text-xs text-muted-foreground">{format(new Date(parent.date), 'dd MMM, yyyy')}</p>
                                    </div>
                                    <p className="font-bold text-lg text-primary">{formatCurrency(totalAmount)}</p>
                                </div>
                                 <p className="text-sm text-muted-foreground mt-1">{parent.notes || parent.referenceNumber}</p>
                                 <div className="mt-2 pt-2 border-t space-y-2">
                                    <p className="text-xs font-semibold text-muted-foreground">ALLOCATIONS</p>
                                    {item.items.map(alloc => (
                                         <div key={alloc.id} className="flex justify-between items-center text-sm pl-2 border-l-2">
                                            {renderDetails(alloc)}
                                            <span className="font-medium">{formatCurrency(alloc.amount)}</span>
                                        </div>
                                    ))}
                                 </div>
                            </CardContent>
                        </Card>
                    )
                }
                return renderCard(item);
            })}
        </div>
    )
}

export function SubAgentLedger({ transactions, onOpenPayoutSheet, onDeletePayout }: SubAgentLedgerProps) {
  const isMobile = useIsMobile();
  
  const groupedTransactions = useMemo(() => {
    const groups: Record<string, ConsolidatedTransaction[]> = {};
    
    transactions.forEach(t => {
      if (t.sourceTransactionId) {
        if (!groups[t.sourceTransactionId]) {
          groups[t.sourceTransactionId] = [];
        }
        groups[t.sourceTransactionId].push(t);
      }
    });

    const finalRenderList: (ConsolidatedTransaction | {isGroup: true, items: ConsolidatedTransaction[], sourceTransactionId: string})[] = [];
    const renderedGroupIds = new Set<string>();
    
    transactions.forEach(t => {
      if (t.sourceTransactionId && !renderedGroupIds.has(t.sourceTransactionId)) {
        finalRenderList.push({ isGroup: true, items: groups[t.sourceTransactionId], sourceTransactionId: t.sourceTransactionId });
        renderedGroupIds.add(t.sourceTransactionId);
      } else if (!t.sourceTransactionId) {
        finalRenderList.push(t);
      }
    });

    return finalRenderList;
  }, [transactions]);
  
  if (isMobile === undefined) {
    return null;
  }

  const renderDetails = (t: ConsolidatedTransaction) => {
    if (t.isAllocation && t.bookingId) {
      return (
        <div className="flex items-center gap-1.5 text-xs">
          <ArrowRight className="h-3 w-3 text-muted-foreground" />
          <Link href={`/booking/${t.bookingId}`} className="text-primary hover:underline font-medium">
             {t.projectName} - Unit {t.unitNumber}
          </Link>
        </div>
      )
    }
    if (t.transactionType === 'Booking-Specific' && t.bookingId) {
      return (
        <Link href={`/booking/${t.bookingId}`} className="text-primary hover:underline text-sm font-medium">
            {t.projectName} - Unit {t.unitNumber}
        </Link>
      )
    }
    return <p className="text-sm">{t.notes || 'General Payout'}</p>;
  }
  
  return (
    <Card>
      <CardHeader>
        <CardTitle>Payout Ledger</CardTitle>
        <CardDescription>A complete record of all payouts made to this sub-agent.</CardDescription>
      </CardHeader>
      <CardContent>
        {transactions.length > 0 ? (
          isMobile ? (
            <MobileView groupedTransactions={groupedTransactions} renderDetails={renderDetails} onOpenPayoutSheet={onOpenPayoutSheet} onDeletePayout={onDeletePayout} />
          ) : (
            <DesktopView groupedTransactions={groupedTransactions} renderDetails={renderDetails} onOpenPayoutSheet={onOpenPayoutSheet} onDeletePayout={onDeletePayout} />
          )
        ) : (
          <div className="text-center p-6 text-muted-foreground border rounded-lg">
            <p>No payouts have been recorded for this agent yet.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
