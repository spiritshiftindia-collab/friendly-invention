
"use client";

import { useMemo, useState, useRef, useEffect, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useBookings } from "@/context/BookingContext";
import { useToast } from "@/hooks/use-toast";
import { uploadFile } from "@/lib/storage";
import { Booking, PaymentMode, PAYMENT_MODES, Buyer, PaymentCategory } from "@/lib/types";
import { processPaymentReceipt, processTranscribedText } from "@/services/pdf-parser";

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
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { SearchableDatePicker } from "@/components/ui/searchable-date-picker";
import { Loader2, WandSparkles, Mic, PlusCircle, IndianRupee, FileUp } from "lucide-react";
import { Separator } from "../ui/separator";
import { safeParseDate, toTitleCase } from "@/lib/utils";
import { LedgerScanner } from "./LedgerScanner";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";

const formSchema = z.object({
  amountPaidToDeveloper: z.coerce.number().min(0, "Amount must be zero or positive.").optional(),
  tdsDeposited: z.coerce.number().min(0, "TDS must be zero or positive.").optional(),
  date: z.date({ required_error: "A payment date is required." }),
  payerName: z.string().optional(),
  payeeName: z.string().optional(),
  mode: z.enum(PAYMENT_MODES, { required_error: "Payment mode is required." }),
  referenceNumber: z.string().optional(),
  notes: z.string().optional(), // This is now for "Charge Type"
  linkedMilestoneId: z.string().optional(),
  paidTo: z.enum(['developer', 'seller']).optional(),
  category: z.enum(['payment_plan', 'other_charges']).default('payment_plan'),
}).refine(data => (data.amountPaidToDeveloper && data.amountPaidToDeveloper > 0) || (data.tdsDeposited && data.tdsDeposited > 0), {
  message: "Either amount paid or TDS deposited must be greater than zero.",
  path: ["amountPaidToDeveloper"], 
});


interface AddPaymentSheetProps {
  booking: Booking;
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

const namesMatch = (name1?: string, name2?: string): boolean => {
    if (!name1 || !name2) return false;
    const clean1 = name1.toLowerCase().replace(/[^a-z0-9]/g, '');
    const clean2 = name2.toLowerCase().replace(/[^a-z0-9]/g, '');
    return clean1.includes(clean2) || clean2.includes(clean1);
}

export function AddPaymentSheet({ booking, isOpen, onOpenChange }: AddPaymentSheetProps) {
  const { addPayment, getBuyerById } = useBookings();
  const { toast } = useToast();
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isOcrProcessing, setIsOcrProcessing] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [autoMatch, setAutoMatch] = useState(true);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [buyer, setBuyer] = useState<Buyer | null>(null);
  const recognitionRef = useRef<any>(null);
  
  const isBusy = isSubmitting || isOcrProcessing || isListening;
  const hasJointBuyer = !!buyer?.jointBuyer?.fullName;
  const hasJointSeller = !!booking.resaleDetails?.previousOwnerJointName;

  const pendingMilestones = useMemo(() => {
    return booking.milestones.filter(m => 
      m.taskType === 'Payment' && !m.completed && m.amountDue
    ).sort((a,b) => (a.sequenceIndex) - (b.sequenceIndex));
  }, [booking.milestones]);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
  });

  const resetFormForNextEntry = useCallback(() => {
    const previousPayer = form.getValues('payerName');
    const previousPaidTo = form.getValues('paidTo');
    const previousPayee = form.getValues('payeeName');

    form.reset({
        amountPaidToDeveloper: undefined,
        tdsDeposited: undefined,
        date: new Date(),
        mode: undefined,
        referenceNumber: "",
        notes: "",
        linkedMilestoneId: undefined,
        category: 'payment_plan',
        // Keep some fields for faster entry
        payerName: previousPayer,
        paidTo: previousPaidTo,
        payeeName: previousPayee,
    });
    setReceiptFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, [form]);

  useEffect(() => {
    const fetchBuyerAndResetForm = async () => {
        if (booking.buyerId) {
            const fetchedBuyer = await getBuyerById(booking.buyerId);
            setBuyer(fetchedBuyer || null);

            // Only reset if the form is not dirty (i.e., not filled by AI)
            if (!form.formState.isDirty) {
                 form.reset({
                    amountPaidToDeveloper: undefined,
                    tdsDeposited: undefined,
                    date: new Date(),
                    payerName: fetchedBuyer?.fullName,
                    payeeName: booking.bookingType === 'resale' ? booking.resaleDetails?.previousOwnerName : undefined,
                    referenceNumber: "",
                    notes: "",
                    paidTo: booking.bookingType === 'resale' ? 'seller' : 'developer',
                    category: 'payment_plan'
                });
            }
        }
    };
    if (isOpen) {
        fetchBuyerAndResetForm();
    }
  }, [booking.buyerId, booking.bookingType, booking.resaleDetails, getBuyerById, isOpen, form]);

  const watchAmountDev = form.watch("amountPaidToDeveloper");
  const watchTds = form.watch("tdsDeposited");
  const totalDebit = useMemo(() => (Number(watchAmountDev) || 0) + (Number(watchTds) || 0), [watchAmountDev, watchTds]);
  const paidTo = form.watch("paidTo");
  const paymentCategory = form.watch("category");

  useEffect(() => {
    if (paymentCategory === 'other_charges' && booking.bookingType === 'resale') {
      form.setValue('paidTo', 'developer');
    }
  }, [paymentCategory, booking.bookingType, form]);
  
  const populateFormFromAi = (result: any) => {
    let fieldsExtractedCount = 0;
    if (result.payerName && buyer) {
        const primaryMatch = namesMatch(result.payerName, buyer.fullName);
        const jointMatch = buyer.jointBuyer?.fullName ? namesMatch(result.payerName, buyer.jointBuyer.fullName) : false;

        if (jointMatch) {
             form.setValue('payerName', buyer.jointBuyer!.fullName!, { shouldValidate: true });
        } else if (primaryMatch) {
             form.setValue('payerName', buyer.fullName, { shouldValidate: true });
        } else {
             // If no clear match, maybe leave it blank or set to primary as default?
             form.setValue('payerName', buyer.fullName, { shouldValidate: true });
        }
        fieldsExtractedCount++;
    }
    if (result.payeeName) {
        if (namesMatch(result.payeeName, booking.resaleDetails?.previousOwnerJointName)) {
            form.setValue('payeeName', booking.resaleDetails!.previousOwnerJointName, { shouldValidate: true });
        } else if (namesMatch(result.payeeName, booking.resaleDetails?.previousOwnerName)) {
            form.setValue('payeeName', booking.resaleDetails!.previousOwnerName, { shouldValidate: true });
        }
        fieldsExtractedCount++;
    }
    if (result.amountPaidToDeveloper) {
      form.setValue('amountPaidToDeveloper', result.amountPaidToDeveloper, { shouldValidate: true });
      fieldsExtractedCount++;
    }
    if(result.tdsDeposited) {
        form.setValue('tdsDeposited', result.tdsDeposited, { shouldValidate: true });
        fieldsExtractedCount++;
    }
    if (result.date) {
      const parsedDate = safeParseDate(result.date);
      if (parsedDate) {
          form.setValue('date', parsedDate, { shouldValidate: true });
          fieldsExtractedCount++;
      }
    }
    if (result.mode) {
      form.setValue('mode', result.mode, { shouldValidate: true });
      fieldsExtractedCount++;
    }
    if (result.notes) { // In older flows, notes might be reference number
      form.setValue('referenceNumber', result.notes, { shouldValidate: true });
    }

    if (fieldsExtractedCount > 0) {
      toast({ title: "Details Extracted!", description: "AI has filled in the payment details. Please verify." });
    } else {
      toast({ title: "Could Not Extract Details", description: "Some fields couldn’t be auto-filled. Please verify manually.", variant: "destructive" });
    }
  }


  const handleFileSelect = async (file: File | null | undefined) => {
    if (!file) {
      setReceiptFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const validTypes = ["application/pdf", "image/jpeg", "image/png", "image/jpg"];
    if (!validTypes.includes(file.type)) {
      toast({
        title: "Invalid File Type",
        description: "Please upload a PDF, JPG, or PNG file.",
        variant: "destructive",
      });
      return;
    }

    setReceiptFile(file);
    setIsOcrProcessing(true);
    toast({ title: "Scanning Receipt...", description: "Please wait while we extract the details." });

    try {
      const documentDataUri = await fileToDataUri(file);
      const result = await processPaymentReceipt(documentDataUri);
      
      // AI returns `notes` for reference number. Let's map it.
      const mappedResult = {
          ...result,
          referenceNumber: result.notes,
          notes: undefined,
      };
      
      populateFormFromAi(mappedResult);
    } catch (error) {
      console.error("OCR failed:", error);
      toast({ title: "Scan Failed", description: "Could not scan the document. Please fill manually.", variant: "destructive" });
    } finally {
      setIsOcrProcessing(false);
    }
  };

  const startListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast({ title: "Voice Recognition Not Supported", description: "Your browser does not support this feature.", variant: "destructive" });
      return;
    }

    if (recognitionRef.current) {
        recognitionRef.current.stop();
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;

    setIsListening(true);

    recognition.start();

    recognition.onresult = async (event) => {
      const transcript = event.results[0][0].transcript;
      setIsListening(false);
      setIsOcrProcessing(true);
      toast({ title: "Processing your request...", description: "AI is extracting details from your speech." });

      try {
        const result = await processTranscribedText({ text: transcript });
        populateFormFromAi(result);
      } catch (e) {
        toast({ title: "AI Error", description: "Could not process your voice command.", variant: "destructive"});
      } finally {
        setIsOcrProcessing(false);
      }
    };
    
    recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
    }

    recognition.onerror = (event) => {
      toast({ title: "Voice Recognition Error", description: event.error, variant: "destructive" });
      setIsListening(false);
    };
  };

  const stopListening = () => {
    if (recognitionRef.current) {
        recognitionRef.current.stop();
    }
    setIsListening(false);
  };
  
  const handleDictateClick = () => {
      if (isListening) {
          stopListening();
      } else {
          startListening();
      }
  }


  const handleSave = async (values: z.infer<typeof formSchema>) => {
    let receiptDoc = null;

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

    await addPayment(
      booking.id,
      [{
        amount: netAmount,
        date: values.date,
        payerName: values.payerName,
        payeeName: values.paidTo === 'seller' ? values.payeeName : 'Developer',
        mode: values.mode,
        referenceNumber: values.referenceNumber,
        notes: values.notes,
        receipt: receiptDoc,
        linkedMilestoneId: values.linkedMilestoneId,
        linkedMilestoneName: linkedMilestone?.name,
        tdsDeducted: !!tdsAmount && tdsAmount > 0,
        tdsAmount: tdsAmount,
        grossAmount: grossAmount,
        paidTo: values.paidTo,
        category: values.category,
      }],
      autoMatch ? undefined : values.linkedMilestoneId
    );

    toast({
      title: "Payment Added",
      description: `₹${grossAmount.toLocaleString()} has been recorded.`,
    });
  };

  const onSaveAndClose = async (values: z.infer<typeof formSchema>) => {
    setIsSubmitting(true);
    await handleSave(values);
    setIsSubmitting(false);
    onOpenChange(false);
  };

  const onSaveAndAddAnother = async (values: z.infer<typeof formSchema>) => {
    setIsSubmitting(true);
    await handleSave(values);
    resetFormForNextEntry();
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
        <SheetContent side="bottom" className="md:max-w-2xl md:mx-auto">
            <SheetHeader>
                <SheetTitle>Add Payment</SheetTitle>
                <SheetDescription>
                    Record payments for this booking. You can add a single payment or scan a ledger for multiple entries.
                </SheetDescription>
            </SheetHeader>
            <div className="py-4 max-h-[70vh] overflow-y-auto px-1">
                <LedgerScanner booking={booking} onComplete={() => onOpenChange(false)} />
                <Separator className="my-6" />
                
                <h3 className="text-lg font-semibold mb-4">Add Single Payment</h3>
                <Form {...form}>
                <form onSubmit={(e) => e.preventDefault()} className="space-y-6">
                    <div className="flex gap-2">
                        <Button type="button" variant="outline" className="flex-grow" onClick={() => fileInputRef.current?.click()} disabled={isBusy}>
                            {isOcrProcessing 
                                ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Scanning Document...</>
                                : <><WandSparkles className="mr-2 h-4 w-4" /> {receiptFile ? 'Replace & Re-scan' : 'Scan Receipt'}</>
                            }
                        </Button>
                         <Button 
                            type="button" 
                            variant="outline" 
                            className="flex-grow"
                            onClick={handleDictateClick}
                            disabled={isBusy && !isListening}
                        >
                             {isListening ? (
                                <>
                                    <Mic className="mr-2 h-4 w-4 animate-pulse text-red-500" />
                                    Listening... (Click to stop)
                                </>
                            ) : (
                                <><Mic className="mr-2 h-4 w-4" /> Dictate Details</>
                            )}
                        </Button>
                    </div>
                    <input 
                        type="file" 
                        ref={fileInputRef} 
                        onChange={(e) => handleFileSelect(e.target.files?.[0])} 
                        className="hidden" 
                        accept="application/pdf,image/jpeg,image/png,image/jpg"
                        disabled={isBusy}
                    />
                    {receiptFile && <p className="text-sm text-muted-foreground mt-2 truncate">Selected: {receiptFile.name}</p>}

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
                                    disabled={(d) => d > new Date()}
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

                    {paymentCategory === 'payment_plan' && (
                        <div className="space-y-4 rounded-md border p-4">
                            <div className="flex items-center justify-between">
                                <div>
                                    <FormLabel>Auto-match Payment</FormLabel>
                                    <p className="text-sm text-muted-foreground">Automatically apply payment to the earliest due milestone.</p>
                                </div>
                                <Switch checked={autoMatch} onCheckedChange={setAutoMatch} aria-label="Toggle auto-match payment" />
                            </div>
                            {!autoMatch && (
                                <FormField
                                    control={form.control}
                                    name="linkedMilestoneId"
                                    render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Link to Milestone</FormLabel>
                                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                            <SelectValue placeholder="Select a milestone to pay against" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            {pendingMilestones.length > 0 ? pendingMilestones.map(m => (
                                            <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                                            )) : <p className="p-4 text-sm text-muted-foreground">No pending payment milestones.</p>}
                                        </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                    )}
                                />
                            )}
                        </div>
                    )}

                    <SheetFooter className="pt-4">
                        <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
                        <div className="flex gap-2">
                           <Button type="button" variant="outline" disabled={isBusy} onClick={form.handleSubmit(onSaveAndAddAnother)}>
                                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Save and Add Another
                            </Button>
                            <Button type="button" disabled={isBusy} onClick={form.handleSubmit(onSaveAndClose)}>
                                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Save and Close
                            </Button>
                        </div>
                    </SheetFooter>
                </form>
                </Form>
            </div>
        </SheetContent>
    </Sheet>
  );
}
