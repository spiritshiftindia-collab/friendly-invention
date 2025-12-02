

"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useBookings } from "@/context/BookingContext";
import { useToast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";
import { Booking, Milestone } from "@/lib/types";
import { extractAgreementInfo as extractResaleInfo } from "@/ai/flows/extractAgreementInfo";
import { safeParseDate, toTitleCase } from "@/lib/utils";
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
import { Button } from "@/components/ui/button";
import { SearchableDatePicker } from "@/components/ui/searchable-date-picker";
import { Loader2, WandSparkles, Repeat, FileUp, IndianRupee } from "lucide-react";
import { Separator } from "../ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";

const formSchema = z.object({
  newBuyerName: z.string().min(2, "New buyer's name is required."),
  newBuyerPan: z.string().optional(),
  amountPaidToSeller: z.coerce.number().min(0, "Amount must be zero or positive."),
  resaleDate: z.date({ required_error: "A sale date is required." }),
  takeoverMilestoneId: z.string().optional().describe("The ID of the milestone from which the new buyer takes over developer payments."),
});

interface ResaleSheetProps {
  booking: Booking;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

const readFileAsDataURL = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
    reader.readAsDataURL(file);
  });
};

export function ResaleSheet({ booking, isOpen, onOpenChange }: ResaleSheetProps) {
  const { resellBooking, getBuyerById } = useBookings();
  const { toast } = useToast();
  const router = useRouter();

  const [isProcessing, setIsProcessing] = useState(false);
  const [resaleFormFile, setResaleFormFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const buyer = getBuyerById(booking.buyerId);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      resaleDate: new Date(),
    },
  });

  const amountToSeller = form.watch("amountPaidToSeller") || 0;
  
  const developerLiability = useMemo(() => {
    const takeoverMilestoneId = form.watch("takeoverMilestoneId");
    if (!takeoverMilestoneId) return 0;
    
    const takeoverMilestoneIndex = booking.milestones.findIndex(m => m.id === takeoverMilestoneId);
    if (takeoverMilestoneIndex === -1) return 0;

    return booking.milestones
        .slice(takeoverMilestoneIndex)
        .reduce((sum, m) => sum + ((m.amountDue ?? 0) - (m.amountReceived ?? 0)), 0);

  }, [form.watch("takeoverMilestoneId"), booking.milestones]);

  const totalConsideration = amountToSeller + developerLiability;

  useEffect(() => {
    if (isOpen) {
      form.reset({
        newBuyerName: "",
        newBuyerPan: "",
        amountPaidToSeller: undefined,
        resaleDate: new Date(),
        takeoverMilestoneId: undefined,
      });
      setResaleFormFile(null);
    }
  }, [isOpen, form, booking]);

  const handleFileSelect = async (file: File | null) => {
    if (!file) {
      setResaleFormFile(null);
      return;
    }
    if (file.type !== "application/pdf") {
      toast({ title: "Invalid File Type", variant: "destructive" });
      return;
    }
    setResaleFormFile(file);
    setIsProcessing(true);
    toast({ title: "Scanning Resale Agreement...", description: "Please wait while we extract the details." });

    try {
      const pdfDataUri = await readFileAsDataURL(file);
      const result = await extractResaleInfo({ pdfDataUri });
      
      if (result.buyerName) form.setValue('newBuyerName', result.buyerName);
      if (result.totalConsideration) {
        // Assume total consideration is paid to seller if liability isn't clear
        form.setValue('amountPaidToSeller', result.totalConsideration);
      }
      if (result.agreementDate) form.setValue('resaleDate', safeParseDate(result.agreementDate) || new Date());
      
      toast({ title: "Details Extracted!", description: "AI scan complete. Please review the financial breakdown." });

    } catch (error) {
      toast({ title: "Extraction Failed", variant: "destructive" });
    } finally {
      setIsProcessing(false);
    }
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setIsProcessing(true);
    try {
      if (!buyer) throw new Error("Could not find the current buyer's details.");

      const newBookingId = await resellBooking(
        booking.id,
        { fullName: toTitleCase(values.newBuyerName), pan: values.newBuyerPan },
        {
          amountPaidToSeller: values.amountPaidToSeller,
          developerLiabilityAssumed: developerLiability,
          totalConsideration: totalConsideration, // Use the calculated total consideration
          previousOwnerJointName: buyer.jointBuyer?.fullName,
          previousOwnerPurchasePrice: booking.financials.totalCostWithTax
        },
        values.resaleDate,
        values.takeoverMilestoneId
      );
      toast({
        title: "Unit Resold!",
        description: `Booking has been transferred to ${toTitleCase(values.newBuyerName)}.`,
      });
      onOpenChange(false);
      router.push(`/booking/${newBookingId}`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
      toast({ title: "Resale Failed", description: errorMessage, variant: "destructive" });
    } finally {
      setIsProcessing(false);
    }
  };

  const incompleteMilestones = booking.milestones.filter(m => !m.completed && m.taskType === 'Payment');

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="md:max-w-2xl md:mx-auto">
        <SheetHeader>
          <SheetTitle>Resell Unit {booking.unitInfo.number}</SheetTitle>
          <SheetDescription>
            Transfer this booking to a new buyer. This will mark the current booking as 'Resold' and create a new one for the new owner.
          </SheetDescription>
        </SheetHeader>
        <div className="py-4 max-h-[70vh] overflow-y-auto px-1">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormItem>
                <FormLabel>Resale Agreement PDF (Optional)</FormLabel>
                <FormControl>
                  <Button type="button" variant="outline" className="w-full" onClick={() => fileInputRef.current?.click()} disabled={isProcessing}>
                    {isProcessing ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <WandSparkles className="mr-2 h-4 w-4" />}
                    {resaleFormFile ? 'Replace & Re-scan PDF' : 'Upload & Auto-fill from PDF'}
                  </Button>
                </FormControl>
                <input type="file" ref={fileInputRef} onChange={(e) => handleFileSelect(e.target.files?.[0] || null)} className="hidden" accept="application/pdf" disabled={isProcessing} />
              </FormItem>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="newBuyerName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>New Buyer's Full Name</FormLabel>
                      <FormControl><Input placeholder="e.g. Anjali Sharma" {...field} value={field.value ?? ""} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="newBuyerPan"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>New Buyer's PAN (Optional)</FormLabel>
                      <FormControl><Input placeholder="e.g. ABCDE1234F" {...field} value={field.value ?? ""} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

               <Separator />

              <div className="space-y-4 rounded-lg border bg-muted/50 p-4">
                <h4 className="font-semibold">Financials</h4>
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField control={form.control} name="amountPaidToSeller" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Amount Paid to Seller (Premium)</FormLabel>
                        <FormControl><Input type="number" placeholder="e.g., 2000000" {...field} onChange={e => field.onChange(e.target.valueAsNumber)} value={field.value ?? ""} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                     <FormField
                        control={form.control}
                        name="takeoverMilestoneId"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Developer Payments Takeover</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value}>
                                    <FormControl>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select first pending milestone" />
                                        </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                        {incompleteMilestones.map(m => (
                                            <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <FormDescription>New buyer assumes payments from this stage onwards.</FormDescription>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </div>
                 <div className="flex justify-between items-center bg-background p-3 rounded-md border">
                    <span className="font-semibold">Developer Liability Assumed</span>
                    <span className="font-bold text-lg flex items-center gap-1.5"><IndianRupee className="h-4 w-4"/> {developerLiability.toLocaleString('en-IN')}</span>
                 </div>
                 <div className="flex justify-between items-center bg-background p-3 rounded-md border">
                    <span className="font-semibold text-primary">Total Resale Price</span>
                    <span className="font-bold text-lg flex items-center gap-1.5 text-primary"><IndianRupee className="h-4 w-4"/> {totalConsideration.toLocaleString('en-IN')}</span>
                 </div>
              </div>
              
              <FormField
                  control={form.control}
                  name="resaleDate"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>Date of Sale</FormLabel>
                      <SearchableDatePicker date={field.value} setDate={field.onChange} />
                      <FormMessage />
                    </FormItem>
                  )}
                />

              <SheetFooter className="pt-4">
                <SheetClose asChild>
                  <Button type="button" variant="ghost">Cancel</Button>
                </SheetClose>
                <Button type="submit" disabled={isProcessing}>
                  {isProcessing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Confirm Resale
                </Button>
              </SheetFooter>
            </form>
          </Form>
        </div>
      </SheetContent>
    </Sheet>
  );
}
