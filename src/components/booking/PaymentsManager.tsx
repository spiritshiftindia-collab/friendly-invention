

"use client";

import { useMemo, useState, useEffect } from "react";
import { format, startOfDay, isBefore } from "date-fns";
import { Booking, Payment, Buyer } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { FileText, Download, MoreHorizontal, Edit, Trash2, Loader2, User, CheckCircle2, PlusCircle, Building, UserSquare } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { useBookings } from "@/context/BookingContext";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { EditPaymentSheet } from "./EditPaymentSheet";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/tooltip";


interface PaymentsManagerProps {
  booking: Booking;
  buyer: Buyer | null;
  onAddPayment: () => void;
}

export function PaymentsManager({ booking, buyer, onAddPayment }: PaymentsManagerProps) {
  const { toast } = useToast();
  const { deletePayment } = useBookings();
  const isMobile = useIsMobile();
  
  const [paymentToEdit, setPaymentToEdit] = useState<Payment | null>(null);
  const [paymentToDelete, setPaymentToDelete] = useState<Payment | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [filters, setFilters] = useState({ paidBy: 'all', paidTo: 'all' });
  
  const { payerOptions, payeeOptions } = useMemo(() => {
    const payers = new Set<string>();
    const payees = new Set<string>();
    (booking.payments || []).forEach(p => {
        if (p.payerName) payers.add(p.payerName);
        if (p.payeeName) payees.add(p.payeeName);
    });
    if (booking.buyerName) payers.add(booking.buyerName);
    if (buyer?.jointBuyer?.fullName) payers.add(buyer.jointBuyer.fullName);
    payees.add('Developer');
    if (booking.resaleDetails?.previousOwnerName) payees.add(booking.resaleDetails.previousOwnerName);

    return { payerOptions: Array.from(payers), payeeOptions: Array.from(payees) };
  }, [booking, buyer]);

  const filteredPayments = useMemo(() => {
    let payments = [...(booking.payments || [])].sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    
    if (filters.paidBy !== 'all') {
        payments = payments.filter(p => p.payerName === filters.paidBy);
    }
    
    if (filters.paidTo !== 'all') {
        payments = payments.filter(p => (p.paidTo === filters.paidTo.toLowerCase()) || (p.payeeName === filters.paidTo));
    }
    
    return payments;
  }, [booking.payments, filters]);

  const summary = useMemo(() => {
    const totalPaid = filteredPayments.reduce((sum, p) => sum + (p.grossAmount ?? p.amount), 0);
    const balanceDue = booking.derivedTotalDue - totalPaid;
    return { totalPaid, balanceDue };
  }, [filteredPayments, booking.derivedTotalDue]);

  if (isMobile === undefined) {
    return null;
  }

  const handleExport = () => {
    toast({
      title: "Coming Soon!",
      description: "CSV export functionality is under development.",
    });
  };

  const handleConfirmDelete = async () => {
    if (!paymentToDelete) return;
    setIsDeleting(true);
    try {
        await deletePayment(booking.id, paymentToDelete.id);
        toast({ title: "Payment Deleted", description: "The payment has been removed and milestones recalculated." });
    } catch(error) {
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        toast({ title: "Deletion Failed", description: errorMessage, variant: "destructive" });
    } finally {
        setIsDeleting(false);
        setPaymentToDelete(null);
    }
  };

  const renderContent = () => {
      if (!booking.payments || booking.payments.length === 0) {
          return (
              <div className="px-6 py-10 text-center text-muted-foreground border-t">
                  <p>No payments recorded for this booking yet.</p>
                  <p className="text-sm">Use the "Add Payment" button to record one.</p>
              </div>
          );
      }

      if (isMobile) {
          return (
              <div className="p-4 space-y-4">
                  {filteredPayments.map(payment => (
                      <Card key={payment.id} className="bg-muted/50">
                          <CardContent className="p-4 space-y-3">
                              <div className="flex justify-between items-start">
                                  <div>
                                      <p className="font-bold text-lg">₹{(payment.grossAmount ?? payment.amount).toLocaleString('en-IN')}</p>
                                      <p className="text-xs text-muted-foreground">{format(new Date(payment.date), "dd MMM yyyy")}</p>
                                  </div>
                                  <Badge variant="secondary">{payment.mode}</Badge>
                              </div>
                              <div className="text-sm space-y-1 pt-2 border-t">
                                  <div className="flex justify-between">
                                      <span className="text-muted-foreground">Paid By</span>
                                      <span className="font-semibold">{payment.payerName || buyer?.fullName || 'N/A'}</span>
                                  </div>
                                  <div className="flex justify-between">
                                      <span className="text-muted-foreground">Paid To</span>
                                       <span className="font-semibold">{payment.payeeName || 'Developer'}</span>
                                  </div>
                              </div>
                              <div className="flex justify-end gap-2 pt-2 border-t">
                                  {payment.receipt && (
                                      <Button asChild variant="ghost" size="sm">
                                          <a href={payment.receipt.url} target="_blank" rel="noopener noreferrer"><FileText className="h-4 w-4 mr-2" />Receipt</a>
                                      </Button>
                                  )}
                                  <Button variant="secondary" size="sm" onClick={() => setPaymentToEdit(payment)}>
                                      <Edit className="h-4 w-4 mr-2" />Edit
                                  </Button>
                              </div>
                          </CardContent>
                      </Card>
                  ))}
              </div>
          );
      }

      return (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Paid By</TableHead>
                <TableHead>Paid To</TableHead>
                <TableHead>Details</TableHead>
                <TableHead>Gross Amount</TableHead>
                <TableHead>Receipt</TableHead>
                <TableHead className="text-right w-[80px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredPayments.map((payment) => {
                 const sellerDisplayName = booking.resaleDetails?.previousOwnerJointName
                    ? `${booking.resaleDetails.previousOwnerName} & ${booking.resaleDetails.previousOwnerJointName}`
                    : booking.resaleDetails?.previousOwnerName;

                 return (
                    <TableRow key={payment.id}>
                        <TableCell>{format(new Date(payment.date), "dd MMM yyyy")}</TableCell>
                        <TableCell>
                           {payment.payerName || buyer?.fullName}
                        </TableCell>
                        <TableCell>
                            <div className="flex items-center gap-2">
                                {payment.paidTo === 'seller' ? <UserSquare className="h-4 w-4 text-primary" /> : <Building className="h-4 w-4 text-muted-foreground" />}
                                <span className="font-medium">
                                    {payment.paidTo === 'seller' 
                                        ? (payment.payeeName || sellerDisplayName) 
                                        : 'Developer'
                                    }
                                </span>
                            </div>
                        </TableCell>
                         <TableCell className="text-sm">
                            {payment.category === 'other_charges' ? (
                                <Badge variant="outline">{payment.notes || 'Other Charges'}</Badge>
                            ) : (
                                <span className="text-muted-foreground">{payment.linkedMilestoneName || 'Auto-matched'}</span>
                            )}
                        </TableCell>
                        <TableCell className="font-semibold">
                            <span>₹{(payment.grossAmount ?? payment.amount ?? 0).toLocaleString('en-IN')}</span>
                        </TableCell>
                        <TableCell>
                            {payment.receipt ? (
                            <Button asChild variant="ghost" size="icon">
                                <a href={payment.receipt.url} target="_blank" rel="noopener noreferrer" aria-label="View receipt">
                                <FileText className="h-4 w-4" />
                                </a>
                            </Button>
                            ) : "-"}
                        </TableCell>
                        <TableCell className="text-right">
                           <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                    <MoreHorizontal className="h-4 w-4" />
                                    <span className="sr-only">Payment actions</span>
                                </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => setPaymentToEdit(payment)}>
                                    <Edit className="mr-2 h-4 w-4" />
                                    <span>Edit</span>
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => setPaymentToDelete(payment)} className="text-destructive focus:text-destructive">
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    <span>Delete</span>
                                </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </TableCell>
                    </TableRow>
                 )
              })}
            </TableBody>
          </Table>
      )
  }

  return (
    <>
    <Card className="shadow-lg">
      <CardHeader>
        <div className="flex justify-between items-center">
          <div>
            <CardTitle>Payment History</CardTitle>
            <CardDescription>
              A record of all payments and their allocation.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={onAddPayment}>
                <PlusCircle className="mr-2 h-4 w-4" /> Add Payment
            </Button>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="mr-2 h-4 w-4" />
              Export CSV
            </Button>
          </div>
        </div>
        <div className="mt-4 pt-4 border-t flex flex-col md:flex-row gap-2">
            <Select value={filters.paidBy} onValueChange={(value) => setFilters(prev => ({...prev, paidBy: value}))}>
                <SelectTrigger className="w-full md:w-[200px]"><SelectValue placeholder="Filter by Payer" /></SelectTrigger>
                <SelectContent>
                    <SelectItem value="all">All Payers</SelectItem>
                    {payerOptions.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                </SelectContent>
            </Select>
            <Select value={filters.paidTo} onValueChange={(value) => setFilters(prev => ({...prev, paidTo: value}))}>
                <SelectTrigger className="w-full md:w-[200px]"><SelectValue placeholder="Filter by Payee" /></SelectTrigger>
                <SelectContent>
                    <SelectItem value="all">All Payees</SelectItem>
                    {payeeOptions.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                </SelectContent>
            </Select>
        </div>
      </CardHeader>
      <CardContent className="px-0 pt-0">
          {renderContent()}
      </CardContent>
      {booking.payments && booking.payments.length > 0 && (
        <CardFooter className="flex-col items-start gap-4 border-t pt-6 bg-muted/50 rounded-b-lg p-4">
          <div className="w-full font-medium text-sm">
            <div className="flex justify-between">
              <span>Total Unit Cost</span>
              <span>₹{booking.derivedTotalDue.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between">
              <span>Total Paid This Booking</span>
              <span className="font-semibold text-green-600">₹{summary.totalPaid.toLocaleString('en-IN')}</span>
            </div>
            <Separator className="my-2 bg-border" />
            <div className={cn("flex justify-between text-base font-bold", summary.balanceDue > 0 ? "text-destructive" : "text-foreground")}>
              <span>{summary.balanceDue > 0 ? 'Balance Due' : (summary.balanceDue < 0 ? 'Overpaid by' : 'Balance Cleared')}</span>
              <span>₹{Math.abs(summary.balanceDue).toLocaleString('en-IN')}</span>
            </div>
          </div>
        </CardFooter>
      )}
    </Card>

    {paymentToEdit && buyer && (
        <EditPaymentSheet 
            isOpen={!!paymentToEdit}
            onOpenChange={(open) => !open && setPaymentToEdit(null)}
            booking={booking}
            buyer={buyer}
            payment={paymentToEdit}
        />
    )}

    <AlertDialog open={!!paymentToDelete} onOpenChange={(open) => !open && setPaymentToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this payment. All milestone progress based on this payment will be reversed and recalculated. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className={buttonVariants({ variant: "destructive" })}
              onClick={handleConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Yes, delete payment
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
