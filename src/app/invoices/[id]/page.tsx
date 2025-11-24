
"use client";

import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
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
import { useIsMobile } from "@/hooks/use-is-mobile";
import { InvoiceDetailPage } from "@/components/invoices/InvoiceDetailPage";

export default function InvoicePage() {
    const params = useParams();
    const { getInvoiceById, isLoading } = useBookings();
    
    const invoiceId = params.id as string;
    const invoice = useMemo(() => getInvoiceById(invoiceId), [invoiceId, getInvoiceById]);

    if(isLoading) {
        return <div className="flex-grow flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
    }

    if (!invoice) {
        return <div className="text-center">Invoice not found.</div>
    }

    return <InvoiceDetailPage invoice={invoice} />;
}
