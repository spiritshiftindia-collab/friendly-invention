

"use client";

import { useState, useRef } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useBookings } from "@/context/BookingContext";
import { useToast } from "@/hooks/use-toast";
import { uploadFile } from "@/lib/storage";
import { Booking, Payment, PaymentMode, Document as DocType, PAYMENT_MODES } from "@/lib/types";
import { processPaymentLedger } from "@/services/pdf-parser";
import { safeParseDate, formatDate } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { SearchableDatePicker } from "@/components/ui/searchable-date-picker";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, UploadCloud, FileText, AlertTriangle, Info } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert";
import { isAfter } from "date-fns";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { Card, CardContent } from "../ui/card";

const paymentEntrySchema = z.object({
  include: z.boolean().default(true),
  paymentDate: z.date({ required_error: "Date is required." }),
  amount: z.coerce.number().positive("Amount must be positive."),
  mode: z.enum(PAYMENT_MODES),
  notes: z.string().optional(),
  isBounced: z.boolean().optional(),
});

const formSchema = z.object({
  payments: z.array(paymentEntrySchema),
});

type FormSchema = z.infer<typeof formSchema>;

const fileToDataUri = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
};

interface LedgerScannerProps {
    booking: Booking;
    onComplete: () => void;
}

export function LedgerScanner({ booking, onComplete }: LedgerScannerProps) {
  const { addPayment } = useBookings();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  
  const [isScanning, setIsScanning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [ledgerFile, setLedgerFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<FormSchema>({
    resolver: zodResolver(formSchema),
    defaultValues: { payments: [] },
  });

  const { fields, append, remove, update } = useFieldArray({
    control: form.control,
    name: "payments",
  });
  
  const handleFileSelect = async (file: File | null | undefined) => {
    if (!file) {
      setLedgerFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setLedgerFile(file);
    setIsScanning(true);
    setScanError(null);
    remove(); // Clear previous results
    toast({ title: "Scanning Ledger...", description: "AI is extracting payment entries. This may take a moment." });

    try {
        const documentDataUri = await fileToDataUri(file);
        const result = await processPaymentLedger({ documentDataUri });

        const validPayments = result.payments.filter(p => !p.isBounced);
        const today = new Date();

        if (validPayments.length > 0) {
            validPayments.forEach(p => {
                let paymentDate = safeParseDate(p.paymentDate);
                if (paymentDate && isAfter(paymentDate, today)) {
                    paymentDate.setFullYear(paymentDate.getFullYear() - 1);
                }
                if (paymentDate) {
                    append({
                        include: true,
                        paymentDate: paymentDate,
                        amount: p.amount,
                        mode: p.paymentMode,
                        notes: p.notes,
                        isBounced: p.isBounced,
                    });
                }
            });
            toast({ title: "Scan Complete!", description: `${validPayments.length} payment entries found. Please review.`});
        } else {
            setScanError("The AI could not identify any valid payment entries. This can happen with blurry images or handwritten documents.");
            toast({ title: "No Payments Found", variant: "destructive" });
        }
    } catch (error) {
        console.error("Ledger scan failed:", error);
        setScanError("Could not process the document. The AI works best with clear, digital or typed statements and may fail on handwritten or blurry documents.");
        toast({ title: "Scan Failed", description: "Please try a clearer document or enter payments manually.", variant: "destructive" });
    } finally {
        setIsScanning(false);
    }
  };

  const onSubmit = async (data: FormSchema) => {
    setIsSaving(true);
    const paymentsToAdd = data.payments.filter(p => p.include);

    if (paymentsToAdd.length === 0) {
        toast({ title: "No payments selected", variant: "destructive" });
        setIsSaving(false);
        return;
    }

    try {
        let ledgerDocument = null;
        if (ledgerFile) {
            const filePath = `uploadedLedgers/${booking.id}/${Date.now()}_${ledgerFile.name}`;
            const url = await uploadFile(filePath, ledgerFile);
            ledgerDocument = { url, name: `Scanned Ledger - ${formatDate(new Date())}` };
        }

        const paymentDataList = paymentsToAdd.map(p => {
            const paymentData: Omit<Payment, "id"> = {
                amount: p.amount,
                date: p.paymentDate,
                mode: p.mode,
                notes: `(From Ledger) ${p.notes || ""}`,
                receipt: ledgerDocument,
                grossAmount: p.amount,
                tdsDeducted: false,
                tdsAmount: 0,
            };
            return paymentData;
        });
        
        await addPayment(booking.id, paymentDataList, ledgerDocument);
        
        toast({ title: "Payments Added!", description: `${paymentsToAdd.length} payments have been recorded successfully.` });
        onComplete();
    } catch (error) {
        console.error("Failed to save ledger payments:", error);
        toast({ title: "Save Failed", description: "An error occurred while saving the payments.", variant: "destructive" });
    } finally {
        setIsSaving(false);
    }
  };
  
    const renderDesktopView = () => (
         <div className="mt-4 rounded-md border">
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead className="w-12"><Checkbox checked={fields.every(f => f.include)} onCheckedChange={(checked) => {
                            fields.forEach((_, index) => {
                                update(index, { ...fields[index], include: !!checked });
                            });
                        }} /></TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Mode</TableHead>
                        <TableHead>Notes / Reference</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {fields.map((field, index) => (
                        <TableRow key={field.id}>
                            <TableCell>
                                <FormField control={form.control} name={`payments.${index}.include`} render={({ field }) => (
                                    <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                                )}/>
                            </TableCell>
                            <TableCell>
                                <FormField control={form.control} name={`payments.${index}.paymentDate`} render={({ field }) => (
                                    <SearchableDatePicker date={field.value} setDate={field.onChange} />
                                )} />
                            </TableCell>
                            <TableCell>
                                <FormField control={form.control} name={`payments.${index}.amount`} render={({ field }) => (
                                    <Input type="number" {...field} className="h-8 text-xs" />
                                )} />
                            </TableCell>
                            <TableCell>
                                    <FormField control={form.control} name={`payments.${index}.mode`} render={({ field }) => (
                                    <Select onValueChange={field.onChange} value={field.value}>
                                        <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            {PAYMENT_MODES.map(mode => <SelectItem key={mode} value={mode} className="text-xs">{mode}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                )} />
                            </TableCell>
                                <TableCell>
                                <FormField control={form.control} name={`payments.${index}.notes`} render={({ field }) => (
                                    <Input {...field} value={field.value ?? ''} className="h-8 text-xs" />
                                )} />
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
    
    const renderMobileView = () => (
         <div className="mt-4 space-y-4">
            {fields.map((field, index) => (
                <Card key={field.id} className="bg-muted/50">
                    <CardContent className="p-4 space-y-4">
                        <FormField control={form.control} name={`payments.${index}.include`} render={({ field: checkboxField }) => (
                            <div className="flex items-start space-x-3">
                                <Checkbox
                                    checked={checkboxField.value}
                                    onCheckedChange={checkboxField.onChange}
                                    className="mt-1"
                                />
                                <div className="grid gap-2 flex-1">
                                    <FormField control={form.control} name={`payments.${index}.amount`} render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Amount</FormLabel>
                                            <FormControl><Input type="number" {...field} /></FormControl>
                                        </FormItem>
                                    )} />
                                     <FormField control={form.control} name={`payments.${index}.paymentDate`} render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Date</FormLabel>
                                            <FormControl><SearchableDatePicker date={field.value} setDate={field.onChange} /></FormControl>
                                        </FormItem>
                                    )} />
                                    <FormField control={form.control} name={`payments.${index}.mode`} render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Mode</FormLabel>
                                            <Select onValueChange={field.onChange} value={field.value}>
                                                <FormControl><SelectTrigger><SelectValue/></SelectTrigger></FormControl>
                                                <SelectContent>
                                                    {PAYMENT_MODES.map(mode => <SelectItem key={mode} value={mode}>{mode}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </FormItem>
                                    )} />
                                     <FormField control={form.control} name={`payments.${index}.notes`} render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Notes</FormLabel>
                                            <FormControl><Input {...field} value={field.value ?? ''} /></FormControl>
                                        </FormItem>
                                    )} />
                                </div>
                            </div>
                        )} />
                    </CardContent>
                </Card>
            ))}
        </div>
    );

  return (
    <div className="space-y-4">
        <h3 className="text-lg font-semibold">Scan Customer Ledger</h3>
        <Button type="button" variant="outline" className="w-full" onClick={() => fileInputRef.current?.click()} disabled={isScanning || isSaving}>
            {isScanning ? <Loader2 className="animate-spin mr-2"/> : <UploadCloud className="mr-2" />}
            {ledgerFile ? `Rescan '${ledgerFile.name}'` : "Scan Ledger / Upload Ledger"}
        </Button>
        <input type="file" ref={fileInputRef} onChange={e => handleFileSelect(e.target.files?.[0])} className="hidden" accept="application/pdf,image/jpeg,image/png,image/jpg" />
        
        {scanError && (
             <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Scan Failed</AlertTitle>
                <AlertDescription>
                    {scanError}
                </AlertDescription>
            </Alert>
        )}

        {fields.length > 0 && (
            <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)}>
                    <Alert>
                        <Info className="h-4 w-4" />
                        <AlertTitle>Review Extracted Payments</AlertTitle>
                        <AlertDescription>
                            Please review the entries extracted by the AI. Uncheck any you do not wish to import.
                        </AlertDescription>
                    </Alert>

                   {isMobile ? renderMobileView() : renderDesktopView()}

                     <div className="flex justify-end pt-4">
                        <Button type="submit" disabled={isSaving || isScanning}>
                            {isSaving && <Loader2 className="animate-spin mr-2" />}
                            Add Selected Payments
                        </Button>
                    </div>
                </form>
            </Form>
        )}
    </div>
  )
}
