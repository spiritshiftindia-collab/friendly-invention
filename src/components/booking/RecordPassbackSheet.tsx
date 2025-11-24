
"use client";

import { useState, useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useBookings } from "@/context/BookingContext";
import { useToast } from "@/hooks/use-toast";
import { Booking, AgentSplit, InvoicePayment } from "@/lib/types";
import { uploadFile } from "@/lib/storage";

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  SheetClose,
} from "@/components/ui/sheet";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { SearchableDatePicker } from "@/components/ui/searchable-date-picker";
import { Loader2, IndianRupee, FileUp, FileText } from "lucide-react";
import { Separator } from "../ui/separator";

const formSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than zero."),
  date: z.date({ required_error: "A payment date is required." }),
  referenceNumber: z.string().optional(),
  notes: z.string().optional(),
});

interface RecordPassbackSheetProps {
  booking: Booking;
  agent: AgentSplit;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RecordPassbackSheet({ booking, agent, isOpen, onOpenChange }: RecordPassbackSheetProps) {
  const { markBuyerPassbackAsPaid } = useBookings();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [invoiceFile, setInvoiceFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
  });

  useEffect(() => {
    if (isOpen) {
        form.reset({
            date: new Date(),
            amount: agent.buyerPassbackAmount,
        });
        setInvoiceFile(null);
    }
  }, [isOpen, agent, form]);

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setIsSubmitting(true);
    let proofDocument = null;
    if(invoiceFile) {
        try {
            const filePath = `passbackInvoices/${booking.id}/${Date.now()}_${invoiceFile.name}`;
            const url = await uploadFile(filePath, invoiceFile);
            proofDocument = { url, name: invoiceFile.name };
        } catch(e) {
            toast({ title: "File Upload Failed", description: "Could not upload invoice. Please try again.", variant: "destructive" });
            setIsSubmitting(false);
            return;
        }
    }

    try {
        const paymentData: Omit<InvoicePayment, 'id'> = {
            amount: values.amount,
            date: values.date,
            referenceNumber: values.referenceNumber || null,
            notes: values.notes || null,
            proofDocument,
        }
        await markBuyerPassbackAsPaid(booking.id, agent.id, paymentData);
        toast({
            title: "Passback Recorded",
            description: `Payment to buyer has been recorded.`,
        });
        onOpenChange(false);
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        toast({ title: "Failed to Record Payment", description: errorMessage, variant: "destructive" });
    } finally {
        setIsSubmitting(false);
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="md:max-w-xl md:mx-auto">
            <SheetHeader>
                <SheetTitle>Record Buyer Passback</SheetTitle>
                <SheetDescription>
                    Confirm the details of the rebate paid to the buyer for this booking.
                </SheetDescription>
            </SheetHeader>
            <div className="py-4 max-h-[70vh] overflow-y-auto px-1">
                 <div className="rounded-lg bg-muted/50 p-4 mb-6">
                    <div className="flex justify-between items-center">
                        <span className="text-sm font-medium">Total Passback Agreed</span>
                        <span className="text-lg font-bold text-destructive">₹{(agent.buyerPassbackAmount || 0).toLocaleString('en-IN')}</span>
                    </div>
                </div>
                <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    <FormItem>
                        <FormLabel>Buyer Invoice (Optional)</FormLabel>
                        <FormControl>
                            <Button type="button" variant="outline" className="w-full" onClick={() => fileInputRef.current?.click()}>
                                <FileUp className="mr-2 h-4 w-4" />
                                {invoiceFile ? 'Replace Invoice' : 'Upload Buyer Invoice'}
                            </Button>
                        </FormControl>
                        <input
                            type="file"
                            ref={fileInputRef}
                            className="hidden"
                            accept="application/pdf,image/png,image/jpeg"
                            onChange={(e) => setInvoiceFile(e.target.files?.[0] || null)}
                        />
                        {invoiceFile && <p className="text-xs text-muted-foreground mt-2 flex items-center gap-2"><FileText className="h-4 w-4"/> {invoiceFile.name}</p>}
                    </FormItem>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <FormField
                            control={form.control}
                            name="amount"
                            render={({ field }) => (
                            <FormItem>
                                <FormLabel>Amount Paid to Buyer</FormLabel>
                                <FormControl>
                                <Input type="number" {...field} value={field.value ?? ''} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                            )}
                        />
                         <FormField
                            control={form.control}
                            name="date"
                            render={({ field }) => (
                            <FormItem className="flex flex-col">
                                <FormLabel>Date of Payment</FormLabel>
                                <SearchableDatePicker date={field.value} setDate={field.onChange} />
                                <FormMessage />
                            </FormItem>
                            )}
                        />
                    </div>
                    
                    <FormField
                        control={form.control}
                        name="referenceNumber"
                        render={({ field }) => (
                        <FormItem>
                            <FormLabel>Reference / UTR Number (optional)</FormLabel>
                            <FormControl>
                            <Input placeholder="e.g. Bank transaction ID" {...field} value={field.value ?? ''} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                        )}
                    />
                    
                    <FormField
                    control={form.control}
                    name="notes"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Notes (optional)</FormLabel>
                        <FormControl>
                            <Textarea placeholder="e.g. Full and final settlement of passback." {...field} value={field.value ?? ''} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                    
                    <SheetFooter className="pt-4">
                        <SheetClose asChild>
                            <Button type="button" variant="ghost">Cancel</Button>
                        </SheetClose>
                        <Button type="submit" disabled={isSubmitting}>
                            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Record Payment
                        </Button>
                    </SheetFooter>
                </form>
                </Form>
            </div>
        </SheetContent>
    </Sheet>
  );
}
