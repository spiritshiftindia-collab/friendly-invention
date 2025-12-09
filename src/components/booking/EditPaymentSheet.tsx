

"use client";

import { useMemo, useState, useRef, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useBookings } from "@/context/BookingContext";
import { useToast } from "@/hooks/use-toast";
import { uploadFile } from "@/lib/storage";
import { Booking, Payment, PaymentMode, PAYMENT_MODES, Buyer, PaymentCategory } from "@/lib/types";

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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { SearchableDatePicker } from "@/components/ui/searchable-date-picker";
import { Loader2, WandSparkles } from "lucide-react";
import { Separator } from "../ui/separator";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";

const formSchema = z.object({
  amountPaidToDeveloper: z.coerce.number().min(0, "Amount must be zero or positive.").optional(),
  tdsDeposited: z.coerce.number().min(0, "TDS must be zero or positive.").optional(),
  date: z.date({ required_error: "A payment date is required." }),
  payerName: z.string().optional(),
  payeeName: z.string().optional(),
  mode: z.enum(PAYMENT_MODES, { required_error: "Payment mode is required." }),
  referenceNumber: z.string().optional(),
  notes: z.string().optional(),
  linkedMilestoneId: z.string().optional(),
  paidTo: z.enum(['developer', 'seller']).optional(),
  category: z.enum(['payment_plan', 'other_charges']).default('payment_plan'),
}).refine(data => (data.amountPaidToDeveloper && data.amountPaidToDeveloper > 0) || (data.tdsDeposited && data.tdsDeposited > 0), {
  message: "Either amount paid or TDS deposited must be greater than zero.",
  path: ["amountPaidToDeveloper"], 
});

interface EditPaymentSheetProps {
  booking: Booking;
  buyer: Buyer | null;
  payment: Payment;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditPaymentSheet({ booking, buyer, payment, isOpen, onOpenChange }: EditPaymentSheetProps) {
  const { updatePayment } = useBookings();
  const { toast } = useToast();
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const isBusy = isSubmitting;
  const hasJointBuyer = !!buyer?.jointBuyer?.fullName;
  const hasJointSeller = !!booking.resaleDetails?.previousOwnerJointName;

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
  });
  
  const paidTo = form.watch("paidTo");
  const paymentCategory = form.watch("category");

  useEffect(() => {
    if (payment && isOpen) {
        form.reset({
            amountPaidToDeveloper: payment.amount,
            tdsDeposited: payment.tdsAmount || undefined,
            date: new Date(payment.date),
            payerName: payment.payerName || "",
            payeeName: payment.payeeName || "",
            mode: payment.mode,
            referenceNumber: payment.referenceNumber || "",
            notes: payment.notes || "",
            linkedMilestoneId: payment.linkedMilestoneId || undefined,
            paidTo: payment.paidTo || (booking.bookingType === 'resale' ? 'seller' : 'developer'),
            category: payment.category || 'payment_plan',
        });
    }
  }, [payment, isOpen, form, booking.bookingType]);

  useEffect(() => {
    if (paymentCategory === 'other_charges' && booking.bookingType === 'resale') {
      form.setValue('paidTo', 'developer');
    }
  }, [paymentCategory, booking.bookingType, form]);

  const watchAmountDev = form.watch("amountPaidToDeveloper");
  const watchTds = form.watch("tdsDeposited");
  const totalDebit = useMemo(() => (Number(watchAmountDev) || 0) + (Number(watchTds) || 0), [watchAmountDev, watchTds]);

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setIsSubmitting(true);
    let receiptDoc = payment.receipt; // Keep existing receipt unless a new one is uploaded

    if (receiptFile) {
      try {
        const filePath = `receipts/${booking.id}/${Date.now()}_${receiptFile.name}`;
        const url = await uploadFile(filePath, receiptFile);
        receiptDoc = { url, name: receiptFile.name };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        toast({ title: "Error uploading receipt.", description: `${errorMessage} Continuing without receipt.`, variant: "destructive" });
      }
    }

    const linkedMilestone = booking.milestones.find(m => m.id === values.linkedMilestoneId);

    const netAmount = values.amountPaidToDeveloper || 0;
    const tdsAmount = values.tdsDeposited || 0;
    const grossAmount = netAmount + tdsAmount;

    const updatedPaymentData: Payment = {
        ...payment,
        amount: netAmount,
        date: values.date,
        payerName: values.payerName || null,
        payeeName: values.payeeName || null,
        mode: values.mode,
        referenceNumber: values.referenceNumber || null,
        notes: values.notes || null,
        receipt: receiptDoc,
        linkedMilestoneId: values.linkedMilestoneId || null,
        linkedMilestoneName: linkedMilestone?.name || null,
        tdsDeducted: !!tdsAmount && tdsAmount > 0,
        tdsAmount: tdsAmount,
        grossAmount: grossAmount,
        paidTo: booking.bookingType === 'resale' ? values.paidTo : 'developer',
        category: values.category,
    };
    
    await updatePayment(booking.id, updatedPaymentData);

    toast({
      title: "Payment Updated",
      description: `Payment details have been saved.`,
    });

    onOpenChange(false);
    setIsSubmitting(false);
  };
  
  const sellerDisplayName = useMemo(() => {
    if (booking.resaleDetails?.previousOwnerJointName) {
      return `${booking.resaleDetails.previousOwnerName} & ${booking.resaleDetails.previousOwnerJointName}`;
    }
    return booking.resaleDetails?.previousOwnerName || "Previous Seller";
  }, [booking.resaleDetails]);

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="md:max-w-xl md:mx-auto">
            <SheetHeader>
                <SheetTitle>Edit Payment</SheetTitle>
                <SheetDescription>
                    Update the details for this payment record.
                </SheetDescription>
            </SheetHeader>
            <div className="py-4 max-h-[70vh] overflow-y-auto px-1">
                <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    <FormItem>
                        <FormLabel>Payment Receipt</FormLabel>
                        <FormControl>
                        <Button type="button" variant="outline" className="w-full" onClick={() => fileInputRef.current?.click()} disabled={isBusy}>
                            <WandSparkles className="mr-2" /> {receiptFile || payment.receipt ? 'Replace Receipt' : 'Upload New Receipt'}
                        </Button>
                        </FormControl>
                        <input 
                            type="file" 
                            ref={fileInputRef} 
                            onChange={(e) => setReceiptFile(e.target.files?.[0] || null)} 
                            className="hidden" 
                            accept="application/pdf,image/jpeg,image/png,image/jpg"
                            disabled={isBusy}
                        />
                        {(receiptFile || payment.receipt) && <p className="text-sm text-muted-foreground mt-2 truncate">Selected: {receiptFile?.name || payment.receipt?.name}</p>}
                    </FormItem>
                    
                    <Separator/>

                    <FormField
                        control={form.control}
                        name="category"
                        render={({ field }) => (
                            <FormItem className="space-y-3">
                                <FormLabel>Payment For</FormLabel>
                                <FormControl>
                                    <RadioGroup onValueChange={field.onChange} value={field.value} className="flex gap-4">
                                        <FormItem className="flex items-center space-x-2"><FormControl><RadioGroupItem value="payment_plan"/></FormControl><FormLabel>Demand Note / Payment Plan</FormLabel></FormItem>
                                        <FormItem className="flex items-center space-x-2"><FormControl><RadioGroupItem value="other_charges"/></FormControl><FormLabel>Other Charges</FormLabel></FormItem>
                                    </RadioGroup>
                                </FormControl>
                            </FormItem>
                        )}
                    />
                    
                    {paymentCategory === 'other_charges' && (
                        <FormField
                            control={form.control}
                            name="notes"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>Charge Type</FormLabel>
                                <FormControl>
                                    <Input placeholder="e.g. Transfer Charges, NOC Fees" {...field} value={field.value ?? ""} />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                        />
                    )}
                    
                    {hasJointBuyer && buyer && (
                        <FormField
                            control={form.control}
                            name="payerName"
                            render={({ field }) => (
                                <FormItem className="space-y-3">
                                    <FormLabel>Paid By</FormLabel>
                                     <FormControl>
                                        <RadioGroup onValueChange={field.onChange} value={field.value} className="flex gap-4">
                                            <FormItem className="flex items-center space-x-2">
                                                <FormControl><RadioGroupItem value={buyer.fullName} /></FormControl>
                                                <FormLabel>{buyer.fullName}</FormLabel>
                                            </FormItem>
                                            {buyer.jointBuyer?.fullName && (
                                                 <FormItem className="flex items-center space-x-2">
                                                    <FormControl><RadioGroupItem value={buyer.jointBuyer.fullName} /></FormControl>
                                                    <FormLabel>{buyer.jointBuyer.fullName}</FormLabel>
                                                </FormItem>
                                            )}
                                        </RadioGroup>
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    )}

                    {booking.bookingType === 'resale' && (
                        <div className="space-y-3">
                            <FormField
                                control={form.control}
                                name="paidTo"
                                render={({ field }) => (
                                    <FormItem className="space-y-3">
                                        <FormLabel>Payment Destination</FormLabel>
                                        <FormControl>
                                            <RadioGroup 
                                                onValueChange={field.onChange} 
                                                value={field.value} 
                                                className="flex gap-4"
                                                disabled={paymentCategory === 'other_charges'}
                                            >
                                                <FormItem className="flex items-center space-x-2"><FormControl><RadioGroupItem value="developer"/></FormControl><FormLabel>To Developer</FormLabel></FormItem>
                                                <FormItem className="flex items-center space-x-2"><FormControl><RadioGroupItem value="seller"/></FormControl><FormLabel>To {sellerDisplayName}</FormLabel></FormItem>
                                            </RadioGroup>
                                        </FormControl>
                                    </FormItem>
                                )}
                            />
                            {paidTo === 'seller' && hasJointSeller && (
                                <FormField
                                    control={form.control}
                                    name="payeeName"
                                    render={({ field }) => (
                                        <FormItem className="space-y-3 pl-4">
                                            <FormLabel>Paid To (Specific Person)</FormLabel>
                                            <FormControl>
                                                <RadioGroup onValueChange={field.onChange} value={field.value} className="flex gap-4">
                                                    <FormItem className="flex items-center space-x-2">
                                                        <FormControl><RadioGroupItem value={booking.resaleDetails!.previousOwnerName} /></FormControl>
                                                        <FormLabel>{booking.resaleDetails!.previousOwnerName}</FormLabel>
                                                    </FormItem>
                                                    <FormItem className="flex items-center space-x-2">
                                                        <FormControl><RadioGroupItem value={booking.resaleDetails!.previousOwnerJointName!} /></FormControl>
                                                        <FormLabel>{booking.resaleDetails!.previousOwnerJointName}</FormLabel>
                                                    </FormItem>
                                                </RadioGroup>
                                            </FormControl>
                                        </FormItem>
                                    )}
                                />
                            )}
                        </div>
                    )}
                    
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <FormField
                            control={form.control}
                            name="date"
                            render={({ field }) => (
                            <FormItem className="flex flex-col">
                                <FormLabel>Date of Payment</FormLabel>
                                <SearchableDatePicker
                                    date={field.value}
                                    setDate={field.onChange}
                                />
                                <FormMessage />
                            </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="mode"
                            render={({ field }) => (
                            <FormItem>
                                <FormLabel>Payment Mode</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value}>
                                <FormControl>
                                    <SelectTrigger>
                                    <SelectValue placeholder="Select a payment mode" />
                                    </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                    {PAYMENT_MODES.map(mode => (
                                    <SelectItem key={mode} value={mode}>{mode}</SelectItem>
                                    ))}
                                </SelectContent>
                                </Select>
                                <FormMessage />
                            </FormItem>
                            )}
                        />
                    </div>
                    
                    <div className="md:col-span-2 space-y-4 rounded-md border p-4 bg-muted/50">
                       <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                             <FormField
                                control={form.control}
                                name="amountPaidToDeveloper"
                                render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Amount Paid (Net)</FormLabel>
                                    <FormControl>
                                    <Input type="number" placeholder="e.g. 500000" {...field} value={field.value ?? ""} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="tdsDeposited"
                                render={({ field }) => (
                                <FormItem>
                                    <FormLabel>TDS Deposited (₹)</FormLabel>
                                    <FormControl>
                                    <Input type="number" placeholder="e.g. 5000" {...field} value={field.value ?? ""} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                                )}
                            />
                        </div>
                        {totalDebit > 0 && (
                            <div className="text-sm text-foreground bg-background p-3 rounded-md border">
                                <div className="flex justify-between font-semibold"><span className="font-bold">Total Debit from Buyer:</span> <span>₹{totalDebit.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span></div>
                            </div>
                        )}
                    </div>
                    
                    <FormField
                    control={form.control}
                    name="referenceNumber"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Reference Number (optional)</FormLabel>
                        <FormControl>
                            <Input placeholder="e.g. Cheque no. 12345, UTR..." {...field} value={field.value ?? ""} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />

                    <FormField
                        control={form.control}
                        name="linkedMilestoneId"
                        render={({ field }) => (
                        <FormItem>
                            <FormLabel>Manually Link to Milestone</FormLabel>
                            <FormMessage />
                            <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                                <SelectTrigger>
                                <SelectValue placeholder="Leave blank to auto-match" />
                                </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                <SelectItem value="auto">Auto-match payment</SelectItem>
                                <Separator className="my-1"/>
                                {booking.milestones.filter(m => m.taskType === 'Payment' && !m.completed).map(m => (
                                <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                                )) }
                            </SelectContent>
                            </Select>
                        </FormItem>
                        )}
                    />
                    <SheetFooter className="pt-4">
                        <SheetClose asChild>
                            <Button type="button" variant="ghost">Cancel</Button>
                        </SheetClose>
                        <Button type="submit" disabled={isBusy}>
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
