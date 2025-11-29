
'use client';

import { useMemo, useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useBookings } from "@/context/BookingContext";
import { useToast } from "@/hooks/use-toast";
import { uploadFile } from "@/lib/storage";
import { extractPaymentInfo } from "@/ai/flows/extractPaymentInfo";
import { safeParseDate } from "@/lib/utils";
import type { Agent, SubAgentInvoice } from "@/lib/types";

import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SearchableDatePicker } from "@/components/ui/searchable-date-picker";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Loader2, WandSparkles, FileUp, FileText, Trash2, MoreHorizontal } from "lucide-react";
import { format } from "date-fns";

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

export function InvoiceManager({ agent }: { agent: Agent }) {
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
