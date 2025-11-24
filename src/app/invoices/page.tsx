
"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { useBookings } from "@/context/BookingContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { PlusCircle, FileText, Send, CheckCircle, IndianRupee } from "lucide-react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { CommissionInvoice } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";

const statusConfig: Record<CommissionInvoice['status'], { label: string; color: string; icon: React.ReactNode }> = {
    draft: { label: 'Draft', color: 'bg-slate-100 text-slate-800', icon: <FileText className="h-3 w-3" /> },
    submitted: { label: 'Submitted', color: 'bg-blue-100 text-blue-800', icon: <Send className="h-3 w-3" /> },
    paid: { label: 'Paid', color: 'bg-green-100 text-green-800', icon: <CheckCircle className="h-3 w-3" /> },
    rejected: { label: 'Rejected', color: 'bg-red-100 text-red-800', icon: <FileText className="h-3 w-3" /> },
};

function InvoiceCard({ invoice }: { invoice: CommissionInvoice }) {
    const statusInfo = statusConfig[invoice.status];

    const { totalPaid, balanceDue } = useMemo(() => {
        const paid = (invoice.payments || []).reduce((sum, p) => sum + (p.grossAmount ?? p.amount), 0);
        return {
            totalPaid: paid,
            balanceDue: invoice.totalAmount - paid,
        };
    }, [invoice.payments, invoice.totalAmount]);

    const paymentProgress = invoice.totalAmount > 0 ? (totalPaid / invoice.totalAmount) * 100 : 0;
    
    return (
        <Card className="flex flex-col">
            <CardHeader>
                <div className="flex justify-between items-start gap-2">
                    <CardTitle className="text-base font-semibold">{invoice.invoiceTitle}</CardTitle>
                     <Badge variant='outline' className={cn("border-transparent whitespace-nowrap", statusInfo.color)}>
                        {statusInfo.icon}
                        <span className="ml-1.5">{statusInfo.label}</span>
                    </Badge>
                </div>
                <CardDescription>
                    {formatDate(invoice.invoiceDate)}
                </CardDescription>
            </CardHeader>
            <CardContent className="flex-grow space-y-3">
                 <div>
                    <div className="flex justify-between text-xs mb-1">
                        <span className="text-muted-foreground">Progress</span>
                        <span>{paymentProgress.toFixed(0)}%</span>
                    </div>
                    <Progress value={paymentProgress} className="h-2" />
                </div>
                <Separator />
                 <div className="text-sm space-y-1">
                    <div className="flex justify-between">
                        <span className="text-muted-foreground">Total</span>
                        <span className="font-semibold">₹{invoice.totalAmount.toLocaleString('en-IN')}</span>
                    </div>
                     <div className="flex justify-between">
                        <span className="text-muted-foreground">Received</span>
                        <span className="font-semibold text-green-600">₹{totalPaid.toLocaleString('en-IN')}</span>
                    </div>
                     <div className="flex justify-between">
                        <span className="text-muted-foreground">Pending</span>
                        <span className="font-semibold text-destructive">₹{balanceDue.toLocaleString('en-IN')}</span>
                    </div>
                </div>
            </CardContent>
            <CardFooter className="bg-muted/50 p-3 mt-4">
                 <Button asChild variant="secondary" size="sm" className="ml-auto w-full">
                    <Link href={`/invoices/${invoice.id}`}>
                        View Details
                    </Link>
                </Button>
            </CardFooter>
        </Card>
    )
}

export default function InvoicesPage() {
    const router = useRouter();
    const { commissionInvoices, isLoading } = useBookings();

    const sortedInvoices = useMemo(() => {
        return [...commissionInvoices].sort((a,b) => new Date(b.invoiceDate).getTime() - new Date(a.invoiceDate).getTime());
    }, [commissionInvoices]);

    if (isLoading) {
        return (
            <div className="flex h-48 items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold font-headline">Commission Invoices</h1>
                    <p className="text-sm text-muted-foreground">
                        Create, track, and manage all your commission invoices.
                    </p>
                </div>
                <Button asChild>
                    <Link href="/invoices/create">
                        <PlusCircle className="mr-2 h-4 w-4" />
                        Create Invoice
                    </Link>
                </Button>
            </div>

            {sortedInvoices.length === 0 ? (
                <div className="flex flex-col items-center justify-center pt-10">
                    <Card className="text-center w-full max-w-lg">
                        <CardHeader>
                            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                                <FileText className="h-6 w-6 text-muted-foreground" />
                            </div>
                        </CardHeader>
                        <CardContent className="pb-8">
                            <CardTitle className="mb-2">No Invoices Yet</CardTitle>
                            <CardDescription>
                                This page will list all your draft, submitted, and paid invoices. <br />
                                Click "Create Invoice" to get started.
                            </CardDescription>
                        </CardContent>
                    </Card>
                </div>
            ) : (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {sortedInvoices.map(invoice => (
                        <InvoiceCard key={invoice.id} invoice={invoice} />
                    ))}
                </div>
            )}
        </div>
    );
}
