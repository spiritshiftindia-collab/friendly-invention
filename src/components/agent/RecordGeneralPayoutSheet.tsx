

"use client";

import { useState, useRef, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useBookings } from "@/context/BookingContext";
import { useToast } from "@/hooks/use-toast";
import { uploadFile } from "@/lib/storage";
import { safeParseDate } from "@/lib/utils";
import { extractPaymentInfo } from "@/ai/flows/extractPaymentInfo";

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
import { Loader2, WandSparkles, FileText, IndianRupee, Banknote } from "lucide-react";
import { Separator } from "../ui/separator";
import type { Agent } from "@/lib/types";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";

const formSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than zero."),
  date: z.date({ required_error: "A payment date is required." }),
  referenceNumber: z.string().optional(),
  notes: z.string().optional(),
  payoutType: z.enum(['commission', 'salary']),
});

interface RecordGeneralPayoutSheetProps {
  subAgent: Agent;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

const fileToDataUri = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
};


export function RecordGeneralPayoutSheet({ subAgent, isOpen, onOpenChange }: RecordGeneralPayoutSheetProps) {
  const { recordGeneralPayout } = useBookings();
  const { toast } = useToast();
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isOcrProcessing, setIsOcrProcessing] = useState(false);
  const [subAgentInvoiceFile, setSubAgentInvoiceFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isBusy = isSubmitting || isOcrProcessing;

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      date: new Date(),
    },
  });

  useEffect(() => {
    if (isOpen) {
        form.reset({
            date: new Date(),
            amount: subAgent.baseSalary || undefined,
            payoutType: subAgent.compensationType === 'revenue_share' ? 'commission' : 'salary',
        })
    }
  }, [isOpen, subAgent, form]);

  const handleFileSelect = async (file: File | null | undefined) => {
    if (!file) {
      setSubAgentInvoiceFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setSubAgentInvoiceFile(file);
    setIsOcrProcessing(true);
    toast({ title: "Scanning Invoice...", description: "Please wait while we extract the details." });

    try {
      const documentDataUri = await fileToDataUri(file);
      const result = await extractPaymentInfo({ documentDataUri });
      if (result.amount) form.setValue('amount', result.amount, { shouldValidate: true });
      if (result.paymentDate) {
        const parsedDate = safeParseDate(result.paymentDate);
        if (parsedDate) form.setValue('date', parsedDate, { shouldValidate: true });
      }
      if (result.notes) form.setValue('referenceNumber', result.notes, { shouldValidate: true });
      toast({ title: "Details Extracted!", description: "AI has filled in the payment details. Please verify." });
    } catch (error) {
      console.error("OCR failed:", error);
      toast({ title: "Scan Failed", description: "Could not scan the document. Please fill manually.", variant: "destructive" });
    } finally {
      setIsOcrProcessing(false);
    }
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setIsSubmitting(true);
    
    let subAgentInvoice = null;
    if (subAgentInvoiceFile) {
        try {
            const filePath = `subAgentInvoices/${subAgent.name}/${Date.now()}_${subAgentInvoiceFile.name}`;
            const url = await uploadFile(subAgentInvoiceFile, filePath);
            subAgentInvoice = { url, name: subAgentInvoiceFile.name };
        } catch (error) {
             const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
             toast({ title: "Error uploading invoice.", description: `${errorMessage} Continuing without invoice.`, variant: "destructive" });
        }
    }

    try {
        await recordGeneralPayout({ ...values, subAgentInvoice }, subAgent.id);
        toast({
            title: "General Payout Recorded!",
            description: `A lump-sum payment of ₹${values.amount.toLocaleString()} to ${subAgent.name} has been recorded.`,
        });
        onOpenChange(false);
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        toast({ title: "Failed to Record Payout", description: errorMessage, variant: "destructive" });
    } finally {
        setIsSubmitting(false);
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="md:max-w-xl md:mx-auto">
            <SheetHeader>
                <SheetTitle>Record General Payout to {subAgent.name}</SheetTitle>
                <SheetDescription>
                    Record a lump-sum payment that is not tied to a specific booking.
                </SheetDescription>
            </SheetHeader>
            <div className="py-4 max-h-[70vh] overflow-y-auto px-1">
                <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    <FormItem>
                        <FormLabel>Sub-Agent Invoice (Optional)</FormLabel>
                        <FormControl>
                        <Button type="button" variant="outline" className="w-full" onClick={() => fileInputRef.current?.click()} disabled={isBusy}>
                            {isOcrProcessing 
                                ? <><Loader2 className="animate-spin mr-2" /> Scanning...</>
                                : <><WandSparkles className="mr-2" /> {subAgentInvoiceFile ? 'Replace & Re-scan Invoice' : 'Upload & Scan Invoice'}</>
                            }
                        </Button>
                        </FormControl>
                        <input 
                            type="file" 
                            ref={fileInputRef} 
                            onChange={(e) => handleFileSelect(e.target.files?.[0])} 
                            className="hidden" 
                            accept="application/pdf,image/jpeg,image/png,image/jpg"
                            disabled={isBusy}
                        />
                        {subAgentInvoiceFile && <p className="text-sm text-muted-foreground mt-2 truncate flex items-center gap-2"><FileText className="h-4 w-4" /> Selected: {subAgentInvoiceFile.name}</p>}
                    </FormItem>

                    <Separator />
                    
                    {subAgent.compensationType === 'hybrid' && (
                         <FormField
                            control={form.control}
                            name="payoutType"
                            render={({ field }) => (
                            <FormItem>
                                <FormLabel>Payout Type</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value}>
                                <FormControl>
                                    <SelectTrigger>
                                    <SelectValue placeholder="Select a payout type" />
                                    </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                    <SelectItem value="commission">
                                        <div className="flex items-center gap-2"><IndianRupee className="h-4 w-4"/> Commission Payout</div>
                                    </SelectItem>
                                    <SelectItem value="salary">
                                        <div className="flex items-center gap-2"><Banknote className="h-4 w-4"/> Salary Payment</div>
                                    </SelectItem>
                                </SelectContent>
                                </Select>
                                <FormMessage />
                            </FormItem>
                            )}
                        />
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <FormField
                            control={form.control}
                            name="amount"
                            render={({ field }) => (
                            <FormItem>
                                <FormLabel>Payout Amount</FormLabel>
                                <FormControl>
                                <Input type="number" placeholder="e.g. 200000" {...field} value={field.value ?? ''} onChange={e => field.onChange(e.target.valueAsNumber || null)} />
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
                                <FormLabel>Date of Payout</FormLabel>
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
                            <Textarea placeholder="e.g. Advance for Q3 deals" {...field} value={field.value ?? ''} />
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
                            Record Payout
                        </Button>
                    </SheetFooter>
                </form>
                </Form>
            </div>
        </SheetContent>
    </Sheet>
  );
}
