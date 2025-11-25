

"use client";

import { useState, useRef, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useBookings } from "@/context/BookingContext";
import { useToast } from "@/hooks/use-toast";
import { safeParseDate } from "@/lib/utils";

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
import { Loader2, IndianRupee, Banknote } from "lucide-react";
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

export function RecordGeneralPayoutSheet({ subAgent, isOpen, onOpenChange }: RecordGeneralPayoutSheetProps) {
  const { recordGeneralPayout } = useBookings();
  const { toast } = useToast();
  
  const [isSubmitting, setIsSubmitting] = useState(false);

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

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setIsSubmitting(true);
    
    try {
        await recordGeneralPayout(values, subAgent.id);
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
