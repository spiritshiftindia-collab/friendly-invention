

"use client";

import { useMemo, useState, useRef, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useBookings } from "@/context/BookingContext";
import { useToast } from "@/hooks/use-toast";
import { Booking, SubAgent, AgentSplit, SubAgentPayout, PayoutType } from "@/lib/types";
import { parseArea, safeParseDate } from "@/lib/utils";
import { extractPaymentInfo } from "@/ai/flows/extractPaymentInfo";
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
import { Loader2, WandSparkles, FileText, IndianRupee, Star } from "lucide-react";
import { Separator } from "../ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { calculateBookingCommission } from "@/lib/commission-logic";


const formSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than zero."),
  date: z.date({ required_error: "A payment date is required." }),
  referenceNumber: z.string().optional(),
  notes: z.string().optional(),
  subAgentId: z.string({ required_error: "Please select a sub-agent." }),
  payoutType: z.enum(['commission', 'bonus']).default('commission'),
});

interface SubAgentPayoutSheetProps {
  booking: Booking;
  agent: AgentSplit;
  payout?: SubAgentPayout;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  subAgent?: SubAgent; 
}

export function SubAgentPayoutSheet({ booking, agent, payout, isOpen, onOpenChange, subAgent: subAgentProp }: SubAgentPayoutSheetProps) {
  const { recordSubAgentPayout, updateSubAgentPayout, projects, agents } = useBookings();
  const { toast } = useToast();
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isOcrProcessing, setIsOcrProcessing] = useState(false);
  const [subAgentInvoiceFile, setSubAgentInvoiceFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isBusy = isSubmitting || isOcrProcessing;
  const isEditing = !!payout;
  
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
  });

  const selectedSubAgentId = form.watch('subAgentId');
  
  const selectedSubAgent = useMemo(() => {
    return agent?.subAgents?.find(sa => sa.id === selectedSubAgentId);
  }, [agent, selectedSubAgentId]);
  
  const commissionDetails = useMemo(() => {
    if (!selectedSubAgent || !agent || !agents || agents.length === 0) return { subAgentShare: 0, balanceDue: 0 };
    
    const commissionResult = calculateBookingCommission(booking, projects, agents);
    if (!commissionResult) return { subAgentShare: 0, balanceDue: 0 };

    const agentShare = commissionResult.agents.find(a => a.id === agent.id);
    const subAgentShareData = agentShare?.subAgents?.find(sa => sa.id === selectedSubAgent.id);
    
    const totalPayable = subAgentShareData?.payableAmount || 0;
    
    const totalPaid = (subAgentShareData?.payouts || [])
        .filter(p => p.payoutType !== 'bonus' && (!isEditing || p.id !== payout?.id))
        .reduce((sum, p) => sum + p.amount, 0);

    return { 
      subAgentShare: totalPayable,
      balanceDue: totalPayable - totalPaid,
    };
  }, [booking, agent, selectedSubAgent, projects, agents, isEditing, payout]);

  useEffect(() => {
    if (isOpen) {
        if (isEditing && payout) {
            form.reset({
                date: new Date(payout.date),
                amount: payout.amount,
                referenceNumber: payout.referenceNumber || "",
                notes: payout.notes || "",
                subAgentId: payout.subAgentId,
                payoutType: payout.payoutType || 'commission'
            });
        } else {
            const amountToPrefill = isEditing ? payout?.amount : (commissionDetails.balanceDue > 0 ? commissionDetails.balanceDue : undefined);
            form.reset({
                date: new Date(),
                amount: amountToPrefill,
                referenceNumber: "",
                notes: "",
                subAgentId: subAgentProp?.id,
                payoutType: 'commission'
            });
        }
        setSubAgentInvoiceFile(null);
    }
  }, [isOpen, isEditing, payout, subAgentProp, form, commissionDetails]);
  
  const handleFileSelect = async (file: File | null | undefined) => {
    if (!file) {
      setSubAgentInvoiceFile(null);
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

    setSubAgentInvoiceFile(file);
    setIsOcrProcessing(true);
    toast({ title: "Scanning Invoice...", description: "Please wait while we extract the details." });

    const reader = new FileReader();
    reader.onload = async (e) => {
      const documentDataUri = e.target?.result as string;
      if (!documentDataUri) {
        toast({ title: "Error Reading File", variant: "destructive" });
        setIsOcrProcessing(false);
        return;
      }

      try {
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
    reader.readAsDataURL(file);
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!agent || !selectedSubAgent) return;

    setIsSubmitting(true);
    let subAgentInvoice = isEditing ? payout?.subAgentInvoice : null;
    
    if (subAgentInvoiceFile) {
        try {
            const filePath = `subAgentInvoices/${booking.id}/${selectedSubAgent.name}/${Date.now()}_${subAgentInvoiceFile.name}`;
            const url = await uploadFile(filePath, filePath);
            subAgentInvoice = { url, name: subAgentInvoiceFile.name };
        } catch (error) {
             const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
             toast({ title: "Error uploading invoice.", description: `${errorMessage} Continuing without invoice.`, variant: "destructive" });
        }
    }

    try {
        const payoutData = {
            amount: values.amount,
            date: values.date,
            referenceNumber: values.referenceNumber,
            notes: values.notes,
            payoutType: values.payoutType,
            subAgentInvoice: subAgentInvoice,
        }
        if (isEditing && payout) {
             await updateSubAgentPayout(booking.id, agent.id, { ...payout, ...payoutData });
             toast({ title: "Payout Updated!", description: `Payment to ${selectedSubAgent.name} has been updated.` });
        } else {
             await recordSubAgentPayout(booking.id, agent.id, selectedSubAgent.id, payoutData);
             toast({ title: "Payout Recorded!", description: `Payment of ₹${values.amount.toLocaleString()} to ${selectedSubAgent.name} has been recorded.` });
        }
        onOpenChange(false);
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        toast({ title: `Failed to ${isEditing ? 'Update' : 'Record'} Payout`, description: errorMessage, variant: "destructive" });
    } finally {
        setIsSubmitting(false);
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="md:max-w-xl md:mx-auto">
            <SheetHeader>
                <SheetTitle>{isEditing ? 'Edit' : 'Record'} Payout to {selectedSubAgent?.name || 'Sub-Agent'}</SheetTitle>
                <SheetDescription>
                   {isEditing ? 'Modify details for this payout.' : 'Record a commission or bonus payout to a sub-agent for this booking.'}
                </SheetDescription>
            </SheetHeader>
            <div className="py-4 max-h-[70vh] overflow-y-auto px-1">
                {!agent || !booking ? <Loader2 className="animate-spin" /> : (
                <>
                {selectedSubAgent && form.getValues('payoutType') === 'commission' && (
                     <div className="rounded-lg bg-muted/50 p-4 mb-6">
                        <div className="flex justify-between items-center text-sm">
                            <span className="font-medium">Total Commission Due</span>
                            <span className="font-semibold">₹{commissionDetails.subAgentShare.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between items-center text-sm mt-1 text-destructive">
                            <span className="font-medium">Balance Due</span>
                            <span className="font-semibold">₹{commissionDetails.balanceDue.toLocaleString()}</span>
                        </div>
                    </div>
                )}
                <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                     <FormField
                        control={form.control}
                        name="subAgentId"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>Sub-Agent</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value} disabled={isEditing || !agent.subAgents || agent.subAgents.length <= 1}>
                                <FormControl>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select a sub-agent" />
                                </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                    {(agent?.subAgents || []).map(sa => (
                                        <SelectItem key={sa.id} value={sa.id}>{sa.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <FormMessage />
                            </FormItem>
                        )}
                    />
                    
                    <FormField
                        control={form.control}
                        name="payoutType"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>Payout Type</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value}>
                                <FormControl>
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                    <SelectItem value="commission"><div className="flex items-center gap-2"><IndianRupee className="h-4 w-4"/> Commission Payout</div></SelectItem>
                                    <SelectItem value="bonus"><div className="flex items-center gap-2"><Star className="h-4 w-4"/> Booking Bonus</div></SelectItem>
                                </SelectContent>
                            </Select>
                            <FormMessage />
                            </FormItem>
                        )}
                    />
                    
                    <Separator/>

                    <FormItem>
                        <FormLabel>Sub-Agent Invoice (Optional)</FormLabel>
                        <FormControl>
                        <Button type="button" variant="outline" className="w-full" onClick={() => fileInputRef.current?.click()} disabled={isBusy}>
                            {isOcrProcessing 
                                ? <><Loader2 className="animate-spin mr-2" /> Scanning...</>
                                : <><WandSparkles className="mr-2" /> {subAgentInvoiceFile || (isEditing && payout?.subAgentInvoice) ? 'Replace & Re-scan Invoice' : 'Upload & Scan Invoice'}</>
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
                        {(subAgentInvoiceFile || (isEditing && payout?.subAgentInvoice)) && <p className="text-sm text-muted-foreground mt-2 truncate flex items-center gap-2"><FileText className="h-4 w-4" /> Selected: {subAgentInvoiceFile?.name || payout?.subAgentInvoice?.name}</p>}
                    </FormItem>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <FormField
                            control={form.control}
                            name="amount"
                            render={({ field }) => (
                            <FormItem>
                                <FormLabel>Payout Amount</FormLabel>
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
                            <FormLabel>Reference Number (optional)</FormLabel>
                            <FormControl>
                            <Input placeholder="e.g. UTR number, Cheque no." {...field} value={field.value ?? ''} />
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
                            <Textarea placeholder="e.g. Advance payout for Unit 514" {...field} value={field.value ?? ''} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                    
                    <SheetFooter className="pt-4">
                        <SheetClose asChild>
                            <Button type="button" variant="ghost">Cancel</Button>
                        </SheetClose>
                        <Button type="submit" disabled={isBusy}>
                            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {isEditing ? 'Save Changes' : 'Record Payout'}
                        </Button>
                    </SheetFooter>
                </form>
                </Form>
                </>
                )}
            </div>
        </SheetContent>
    </Sheet>
  );
}
