
"use client";

import { useState, useMemo, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useBookings } from "@/context/BookingContext";
import { useToast } from "@/hooks/use-toast";
import { CommissionInvoice, InvoicePayment } from "@/lib/types";

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  SheetClose,
} from "@/components/ui/sheet";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { SearchableDatePicker } from "@/components/ui/searchable-date-picker";
import { Loader2 } from "lucide-react";
import { Separator } from "../ui/separator";
import { Switch } from "../ui/switch";

const formSchema = z.object({
  netAmountReceived: z.coerce.number().positive("Amount must be greater than zero."),
  tdsAmount: z.coerce.number().min(0, "TDS must be a positive number.").optional(),
  date: z.date({ required_error: "A payment date is required." }),
  referenceNumber: z.string().optional(),
  notes: z.string().optional(),
});

interface EditInvoicePaymentSheetProps {
  invoice: CommissionInvoice;
  payment: InvoicePayment;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

const TDS_RATE = 0.02;

export function EditInvoicePaymentSheet({ invoice, payment, isOpen, onOpenChange }: EditInvoicePaymentSheetProps) {
  const { updateInvoicePayment } = useBookings();
  const { toast } = useToast();
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isTdsOverride, setIsTdsOverride] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
  });
  
  const netAmountValue = form.watch('netAmountReceived');
  const tdsOverrideValue = form.watch('tdsAmount');

  useEffect(() => {
    if (isOpen && payment) {
        form.reset({
            date: new Date(payment.date),
            netAmountReceived: payment.amount,
            tdsAmount: payment.tdsAmount,
            referenceNumber: payment.referenceNumber || "",
            notes: payment.notes || "",
        });
        setIsTdsOverride(payment.tdsAmount !== undefined);
    }
  }, [isOpen, payment, form]);
  
  const { calculatedGrossAmount, calculatedTdsAmount } = useMemo(() => {
    if (!netAmountValue) {
      return { calculatedGrossAmount: 0, calculatedTdsAmount: 0 };
    }

    if (isTdsOverride && tdsOverrideValue !== undefined) {
        const gross = netAmountValue + tdsOverrideValue;
        return { calculatedGrossAmount: gross, calculatedTdsAmount: tdsOverrideValue };
    }

    const gstRate = invoice.subtotal > 0 ? invoice.gstAmount / invoice.subtotal : 0;
    const subtotalFromNet = netAmountValue / (1 - TDS_RATE + gstRate);
    const tds = subtotalFromNet * TDS_RATE;
    const gross = netAmountValue + tds;
    
    return { 
        calculatedGrossAmount: parseFloat(gross.toFixed(2)), 
        calculatedTdsAmount: parseFloat(tds.toFixed(2))
    };
  }, [netAmountValue, tdsOverrideValue, isTdsOverride, invoice.subtotal, invoice.gstAmount]);


  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setIsSubmitting(true);
    
    try {
        const finalTds = isTdsOverride ? values.tdsAmount : calculatedTdsAmount;
        const finalGross = values.netAmountReceived + (finalTds || 0);

        const updatedPaymentData: InvoicePayment = {
            ...payment,
            grossAmount: finalGross,
            tdsAmount: finalTds,
            amount: values.netAmountReceived,
            date: values.date,
            referenceNumber: values.referenceNumber,
            notes: values.notes,
        };
        await updateInvoicePayment(invoice.id, updatedPaymentData);
        toast({
            title: "Payment Updated",
            description: `The payment record has been successfully updated.`,
        });
        onOpenChange(false);
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        toast({ title: "Failed to Update Payment", description: errorMessage, variant: "destructive" });
    } finally {
        setIsSubmitting(false);
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="md:max-w-xl md:mx-auto">
            <SheetHeader>
                <SheetTitle>Edit Payment</SheetTitle>
                <SheetDescription>
                    Modify the details for this payment record.
                </SheetDescription>
            </SheetHeader>
            <div className="py-4 max-h-[70vh] overflow-y-auto px-1">
                <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    <FormField
                        control={form.control}
                        name="netAmountReceived"
                        render={({ field }) => (
                        <FormItem>
                            <FormLabel>Net Amount Received</FormLabel>
                            <FormControl>
                            <Input type="number" placeholder="Enter amount credited to bank" {...field} value={field.value ?? ''} onChange={e => field.onChange(e.target.valueAsNumber || null)} />
                            </FormControl>
                            <FormDescription>The actual amount received after any deductions.</FormDescription>
                            <FormMessage />
                        </FormItem>
                        )}
                    />
                    
                    <div className="flex items-center space-x-2">
                        <Switch id="tds-override" checked={isTdsOverride} onCheckedChange={setIsTdsOverride}/>
                        <Label htmlFor="tds-override">Manually set TDS amount</Label>
                    </div>

                    {isTdsOverride && (
                         <FormField
                            control={form.control}
                            name="tdsAmount"
                            render={({ field }) => (
                            <FormItem>
                                <FormLabel>TDS Amount (₹)</FormLabel>
                                <FormControl>
                                <Input type="number" placeholder="Enter exact TDS amount" {...field} value={field.value ?? ''} onChange={e => field.onChange(e.target.valueAsNumber || null)} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                            )}
                        />
                    )}

                    <div className="text-sm text-foreground bg-background p-3 rounded-md border space-y-2">
                        <div className="flex justify-between font-semibold">
                            <span>Auto-Calculated TDS:</span>
                            <span className="font-bold">₹{(calculatedTdsAmount ?? 0).toLocaleString('en-IN')}</span>
                        </div>
                        <Separator />
                        <div className="flex justify-between font-semibold">
                            <span className="font-bold">Gross Amount Settled:</span>
                            <span className="font-bold text-primary">₹{calculatedGrossAmount.toLocaleString('en-IN')}</span>
                        </div>
                    </div>
                    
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
                            <Textarea placeholder="e.g. Part payment for Q3 commissions." {...field} value={field.value ?? ''} />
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
                            Save Changes
                        </Button>
                    </SheetFooter>
                </form>
                </Form>
            </div>
        </SheetContent>
    </Sheet>
  );
}
