
"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useBookings } from "@/context/BookingContext";
import { useToast } from "@/hooks/use-toast";
import { format, isBefore } from "date-fns";
import { Loader2, ArrowLeft, Send, CheckCircle, FileText, Download, MoreVertical, Edit, PlusCircle, IndianRupee, Trash2, Calendar, Clock, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn, formatDate } from "@/lib/utils";
import type { CommissionInvoice, InvoicePayment } from "@/lib/types";
import { RecordPaymentSheet } from "@/components/invoices/RecordPaymentSheet";
import { EditInvoicePaymentSheet } from "@/components/invoices/EditInvoicePaymentSheet";
import { useIsMobile } from "@/hooks/use-is-mobile";
import Link from 'next/link';

const statusConfig: Record<CommissionInvoice['status'], { label: string; color: string; icon: React.ReactNode }> = {
    draft: { label: 'Draft', color: 'bg-slate-100 text-slate-800', icon: <FileText className="h-3 w-3" /> },
    submitted: { label: 'Submitted', color: 'bg-blue-100 text-blue-800', icon: <Send className="h-3 w-3" /> },
    paid: { label: 'Paid', color: 'bg-green-100 text-green-800', icon: <CheckCircle className="h-3 w-3" /> },
    rejected: { label: 'Rejected', color: 'bg-red-100 text-red-800', icon: <FileText className="h-3 w-3" /> },
};

function DetailItem({ label, value, icon, valueClassName }: { label: string, value: React.ReactNode, icon: React.ReactNode, valueClassName?: string }) {
    return (
        <div className="flex items-center gap-3">
            <div className="text-muted-foreground">{icon}</div>
            <div>
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className={cn("font-semibold", valueClassName)}>{value || 'N/A'}</p>
            </div>
        </div>
    )
}

const CommissionItemsTable = ({ bookings }: { bookings: CommissionInvoice['bookings'] }) => (
     <div className="rounded-md border">
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Unit</TableHead>
                    <TableHead>Buyer Name</TableHead>
                    <TableHead className="text-right">Commission Amount</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {bookings.map(b => (
                    <TableRow key={b.bookingId}>
                        <TableCell className="font-medium">{b.unitNumber}</TableCell>
                        <TableCell>{b.buyerName}</TableCell>
                        <TableCell className="text-right font-medium">
                            ₹{b.commissionToInvoice.toLocaleString()}
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    </div>
);

const CommissionItemsCards = ({ bookings }: { bookings: CommissionInvoice['bookings'] }) => (
    <div className="space-y-3">
        {bookings.map(b => (
            <Card key={b.bookingId} className="bg-background">
                <CardContent className="p-3">
                    <div className="flex justify-between items-center">
                        <div>
                             <p className="font-semibold">{b.unitNumber}</p>
                             <p className="text-xs text-muted-foreground">{b.buyerName}</p>
                        </div>
                        <Link href={`/booking/${b.bookingId}`} className={cn(buttonVariants({variant: 'ghost', size: 'sm'}))}>View</Link>
                    </div>
                    <div className="flex justify-between items-baseline pt-2 mt-2 border-t">
                        <span className="text-sm text-muted-foreground">Commission</span>
                        <span className="font-bold text-base">₹{b.commissionToInvoice.toLocaleString()}</span>
                    </div>
                </CardContent>
            </Card>
        ))}
    </div>
);

const PaymentHistoryTable = ({ payments, onEdit, onDelete }: { payments: InvoicePayment[], onEdit: (p: InvoicePayment) => void, onDelete: (p: InvoicePayment) => void }) => (
    <div className="rounded-md border bg-background">
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Net Received</TableHead>
                    <TableHead>TDS</TableHead>
                    <TableHead className="text-right">Gross Amount</TableHead>
                    <TableHead className="w-12 text-right">Actions</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {payments.map(p => (
                <TableRow key={p.id}>
                    <TableCell>{format(new Date(p.date), "dd MMM yyyy")}</TableCell>
                    <TableCell>{p.referenceNumber || '-'}</TableCell>
                    <TableCell>₹{p.amount.toLocaleString()}</TableCell>
                    <TableCell>₹{(p.tdsAmount || 0).toLocaleString()}</TableCell>
                    <TableCell className="text-right font-medium">₹{(p.grossAmount || p.amount).toLocaleString()}</TableCell>
                    <TableCell className="text-right">
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8"><MoreVertical className="h-4 w-4"/></Button></DropdownMenuTrigger>
                            <DropdownMenuContent>
                                <DropdownMenuItem onClick={() => onEdit(p)}>
                                    <Edit className="mr-2 h-4 w-4" /> Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => onDelete(p)} className="text-destructive focus:text-destructive">
                                    <Trash2 className="mr-2 h-4 w-4" /> Delete Payment
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </TableCell>
                </TableRow>
                ))}
            </TableBody>
        </Table>
    </div>
);

const PaymentHistoryCards = ({ payments, onEdit, onDelete }: { payments: InvoicePayment[], onEdit: (p: InvoicePayment) => void, onDelete: (p: InvoicePayment) => void }) => (
    <div className="space-y-3">
        {payments.map(p => (
             <Card key={p.id} className="bg-background">
                <CardContent className="p-3">
                    <div className="flex justify-between items-start">
                        <div>
                            <p className="font-bold text-lg">₹{(p.grossAmount || p.amount).toLocaleString()}</p>
                            <p className="text-xs text-muted-foreground">{format(new Date(p.date), "PPP")}</p>
                        </div>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8 -mr-2"><MoreVertical className="h-4 w-4" /></Button></DropdownMenuTrigger>
                            <DropdownMenuContent>
                                 <DropdownMenuItem onClick={() => onEdit(p)}>
                                    <Edit className="mr-2 h-4 w-4" /> Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => onDelete(p)} className="text-destructive focus:text-destructive">
                                    <Trash2 className="mr-2 h-4 w-4" /> Delete
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                     <div className="text-xs text-muted-foreground mt-2 pt-2 border-t space-y-1">
                        <p>Net: ₹{p.amount.toLocaleString()}</p>
                        <p>TDS: ₹{(p.tdsAmount || 0).toLocaleString()}</p>
                        {p.referenceNumber && <p>Ref: {p.referenceNumber}</p>}
                     </div>
                </CardContent>
            </Card>
        ))}
    </div>
);

export function InvoiceDetailPage({ invoice }: { invoice: CommissionInvoice }) {
    const router = useRouter();
    const { submitInvoice, deleteInvoice, deleteInvoicePayment } = useBookings();
    const { toast } = useToast();
    const isMobile = useIsMobile();
    
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isConfirmingSubmit, setIsConfirmingSubmit] = useState(false);
    const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
    const [isPaymentSheetOpen, setIsPaymentSheetOpen] = useState(false);
    const [paymentToEdit, setPaymentToEdit] = useState<InvoicePayment | null>(null);
    const [paymentToDelete, setPaymentToDelete] = useState<InvoicePayment | null>(null);

    const { totalPaid, balanceDue, totalTds } = useMemo(() => {
        const paid = (invoice.payments || []).reduce((sum, p) => sum + (p.grossAmount ?? p.amount), 0);
        const tds = (invoice.payments || []).reduce((sum, p) => sum + (p.tdsAmount ?? 0), 0);
        return {
            totalPaid: paid,
            balanceDue: invoice.totalAmount - paid,
            totalTds: tds
        };
    }, [invoice.payments, invoice.totalAmount]);

    const statusInfo = statusConfig[invoice.status];
    const isOverdue = invoice.dueDate && isBefore(new Date(invoice.dueDate), new Date()) && invoice.status !== 'paid';

    const handleSubmit = async () => {
        setIsConfirmingSubmit(false);
        setIsSubmitting(true);
        try {
            await submitInvoice(invoice.id, { mode: 'manual', submittedOn: new Date() });
            toast({ title: "Invoice Submitted!", description: "The invoice status has been updated." });
        } catch(error) {
            const errorMessage = error instanceof Error ? error.message : "An unknown error occurred";
            toast({ title: "Submission Failed", description: errorMessage, variant: "destructive" });
        } finally {
            setIsSubmitting(false);
        }
    };
    
    const handleDelete = async () => {
        setIsConfirmingDelete(false);
        setIsDeleting(true);
        try {
            await deleteInvoice(invoice.id);
            toast({ title: "Invoice Deleted", description: "The invoice has been removed." });
            router.push('/invoices');
        } catch(error) {
            const errorMessage = error instanceof Error ? error.message : "An unknown error occurred";
            toast({ title: "Deletion Failed", description: errorMessage, variant: "destructive" });
        } finally {
            setIsDeleting(false);
        }
    }

    const handleDeletePayment = async () => {
        if (!paymentToDelete) return;
        setIsDeleting(true);
        try {
            await deleteInvoicePayment(invoice.id, paymentToDelete.id);
            toast({ title: "Payment Deleted", description: "The payment has been removed and commissions recalculated." });
        } catch(error) {
            const errorMessage = error instanceof Error ? error.message : "An unknown error occurred";
            toast({ title: "Deletion Failed", description: errorMessage, variant: "destructive" });
        } finally {
            setIsDeleting(false);
            setPaymentToDelete(null);
        }
    }

    const hasGstBreakdown = invoice.subtotal !== undefined && invoice.gstAmount !== undefined;

    return (
        <>
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start gap-4">
                <Button variant="ghost" onClick={() => router.push('/invoices')}>
                    <ArrowLeft className="mr-2 h-4 w-4" /> Back to Invoices
                </Button>
                <div className="flex gap-2">
                    {invoice.status === 'draft' && (
                        <Button onClick={() => setIsConfirmingSubmit(true)} disabled={isSubmitting}>
                            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            <Send className="mr-2 h-4 w-4" /> Submit Invoice
                        </Button>
                    )}
                    {invoice.status === 'submitted' && invoice.paymentStatus !== 'full' && (
                        <Button onClick={() => setIsPaymentSheetOpen(true)}>
                            <PlusCircle className="mr-2 h-4 w-4" /> Record Payment
                        </Button>
                    )}
                </div>
            </div>

            <Card className="shadow-lg">
                <CardHeader>
                    <div className="flex flex-col gap-4 sm:flex-row sm:justify-between sm:items-start">
                        <div>
                            <CardTitle>{invoice.invoiceTitle}</CardTitle>
                            <CardDescription>
                                Invoice Date: {formatDate(invoice.invoiceDate)}
                            </CardDescription>
                        </div>
                        <div className="flex items-center gap-2">
                             <Badge variant='outline' className={cn("text-base border-transparent py-1.5", statusInfo.color, isOverdue && 'bg-red-100 text-red-800')}>
                                {isOverdue ? <AlertTriangle className="mr-1.5 h-3 w-3" /> : statusInfo.icon}
                                <span className="ml-1.5">{isOverdue ? 'Overdue' : statusInfo.label}</span>
                            </Badge>
                             <Button variant="outline" size="icon" className="h-8 w-8">
                                <Download className="h-4 w-4" />
                                <span className="sr-only">Download</span>
                             </Button>
                             <DropdownMenu>
                                 <DropdownMenuTrigger asChild>
                                     <Button variant="ghost" size="icon" className="h-8 w-8">
                                         <MoreVertical className="h-4 w-4" />
                                     </Button>
                                 </DropdownMenuTrigger>
                                 <DropdownMenuContent>
                                     <DropdownMenuItem onClick={() => toast({ title: "Coming Soon!", description: "Editing submitted invoices will be available soon." })} disabled={invoice.status !== 'draft'}>
                                         <Edit className="mr-2 h-4 w-4" /> Edit
                                     </DropdownMenuItem>
                                     <DropdownMenuItem onClick={() => setIsConfirmingDelete(true)} className="text-destructive focus:text-destructive">
                                         <Trash2 className="mr-2 h-4 w-4" /> Delete
                                     </DropdownMenuItem>
                                 </DropdownMenuContent>
                             </DropdownMenu>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-4">
                            <CardTitle className="text-lg">Commission Items</CardTitle>
                             {isMobile ? <CommissionItemsCards bookings={invoice.bookings} /> : <CommissionItemsTable bookings={invoice.bookings} />}
                        </div>

                        <div className="space-y-4">
                            <CardTitle className="text-lg">Financial Summary</CardTitle>
                            <div className="rounded-lg border bg-muted/50 p-4 space-y-3">
                                {hasGstBreakdown && (
                                    <>
                                        <div className="flex justify-between text-sm">
                                            <span className="text-muted-foreground">Subtotal</span>
                                            <span>₹{invoice.subtotal.toLocaleString()}</span>
                                        </div>
                                        <div className="flex justify-between text-sm">
                                            <span className="text-muted-foreground">GST (18%)</span>
                                            <span>₹{invoice.gstAmount.toLocaleString()}</span>
                                        </div>
                                        <Separator/>
                                    </>
                                )}
                                <div className="flex justify-between font-bold text-lg">
                                    <span>Total Invoice</span>
                                    <span>₹{invoice.totalAmount.toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between text-sm">
                                    <span className="text-muted-foreground">Paid to Date</span>
                                    <span className="text-green-600 font-semibold">₹{totalPaid.toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between text-sm">
                                    <span className="text-muted-foreground">Total TDS</span>
                                    <span className="text-blue-600 font-semibold">₹{totalTds.toLocaleString()}</span>
                                </div>
                                <Separator/>
                                <div className="flex justify-between font-bold text-lg text-destructive">
                                    <span>Balance Due</span>
                                    <span>₹{balanceDue.toLocaleString()}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </CardContent>
                <CardFooter className="bg-muted/50 p-4 mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
                     <DetailItem label="Invoice Date" value={formatDate(invoice.invoiceDate)} icon={<Calendar className="h-4 w-4" />} />
                     <DetailItem label="Submitted On" value={formatDate(invoice.submissionDetails?.submittedOn)} icon={<Send className="h-4 w-4" />} />
                     <DetailItem label="Due Date" value={formatDate(invoice.dueDate)} icon={<AlertTriangle className="h-4 w-4" />} valueClassName={isOverdue ? 'text-destructive' : ''} />
                     <DetailItem label="Paid On" value={formatDate(invoice.paidOn)} icon={<CheckCircle className="h-4 w-4" />} valueClassName="text-green-600" />
                </CardFooter>
                 <div className="p-6">
                    <h4 className="font-semibold mb-2">Payment History</h4>
                     {invoice.payments && invoice.payments.length > 0 ? (
                        isMobile ? (
                            <PaymentHistoryCards payments={invoice.payments} onEdit={setPaymentToEdit} onDelete={setPaymentToDelete} />
                        ) : (
                            <PaymentHistoryTable payments={invoice.payments} onEdit={setPaymentToEdit} onDelete={setPaymentToDelete} />
                        )
                     ) : (
                        <p className="text-sm text-muted-foreground text-center py-4">No payments recorded for this invoice yet.</p>
                     )}
                 </div>
            </Card>
        </div>

        <AlertDialog open={isConfirmingSubmit} onOpenChange={setIsConfirmingSubmit}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Submit this invoice?</AlertDialogTitle>
                    <AlertDialogDescription>
                        This will mark the invoice as submitted and lock it from editing. This action cannot be undone.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleSubmit}>
                        Yes, Submit
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
      </AlertDialog>
      
      <AlertDialog open={isConfirmingDelete} onOpenChange={setIsConfirmingDelete}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                    <AlertDialogDescription>
                        This will permanently delete this invoice. This action cannot be undone.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDelete} className={buttonVariants({ variant: "destructive" })} disabled={isDeleting}>
                        {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Yes, Delete
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
      </AlertDialog>
      
      <AlertDialog open={!!paymentToDelete} onOpenChange={(open) => !open && setPaymentToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this payment?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the payment of ₹{paymentToDelete?.amount.toLocaleString()}. All related commission allocations will be reversed. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeletePayment} className={buttonVariants({ variant: "destructive" })} disabled={isDeleting}>
              {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Yes, delete payment
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <RecordPaymentSheet 
        invoice={invoice}
        isOpen={isPaymentSheetOpen}
        onOpenChange={setIsPaymentSheetOpen}
      />
      {paymentToEdit && (
        <EditInvoicePaymentSheet
            invoice={invoice}
            payment={paymentToEdit}
            isOpen={!!paymentToEdit}
            onOpenChange={(open) => !open && setPaymentToEdit(null)}
        />
      )}
      </>
    );
}

    