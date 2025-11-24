
"use client";

import React, { useEffect } from 'react';
import { useFormContext } from 'react-hook-form';
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { FormField, FormItem, FormLabel, FormControl, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { IndianRupee, WandSparkles, Loader2 } from "lucide-react";
import type { UseFormReturn } from 'react-hook-form';
import type { formSchema } from './BookingForm';
import type { z } from 'zod';

type FormSchemaType = z.infer<typeof formSchema>;

export function ResaleFinancials() {
  const { control, watch, setValue } = useFormContext<FormSchemaType>();
  const [isProcessing, setIsProcessing] = React.useState(false); // Placeholder for future AI features

  const amountToSeller = watch('resale.amountPaidToSeller') || 0;
  const developerLiabilityAssumed = watch('resale.developerLiabilityAssumed') || 0;
  const totalResaleConsideration = amountToSeller + developerLiabilityAssumed;

  const milestoneFields = watch('booking.milestones') || [];

  useEffect(() => {
    const uncheckedMilestones = milestoneFields.filter(m => !m.completed);
    const liability = uncheckedMilestones.reduce((sum, m) => sum + ((m.amountDue || 0) - (m.amountReceived || 0)), 0);
    const roundedLiability = Math.round(liability * 100) / 100;
    // Only update if the value is different to avoid re-render loops
    if (watch('resale.developerLiabilityAssumed') !== roundedLiability) {
      setValue('resale.developerLiabilityAssumed', roundedLiability);
    }
  }, [milestoneFields, setValue, watch]);
  
  return (
    <AccordionItem value="item-financials" className="border rounded-lg bg-background overflow-hidden">
        <AccordionTrigger className="px-4 py-3 hover:no-underline [&[data-state=open]]:border-b"><h3 className="font-semibold text-base">Financial Summary</h3></AccordionTrigger>
        <AccordionContent className="p-4 space-y-4">
            <FormField control={control} name="resale.previousOwnerPurchasePrice" render={({ field }) => (
               <FormItem>
                    <FormLabel>Previous Owner's Original Purchase Price (₹)</FormLabel>
                    <FormControl><Input type="number" placeholder="Enter original price for profit calculation" {...field} value={field.value ?? ""} onChange={e => field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} /></FormControl>
                    <FormMessage />
                </FormItem>
            )} />

             <div className="p-4 rounded-lg bg-muted/50">
                <FormLabel>Define Developer Liability</FormLabel>
                <FormDescription className="mb-2">
                    Liability is auto-calculated based on unchecked milestones from the payment plan.
                </FormDescription>
                <div className="flex items-center gap-2">
                     <FormField control={control} name="resale.developerLiabilityAssumed" render={({ field }) => (
                        <div className="relative flex-grow">
                            <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input readOnly type="number" placeholder="Developer Liability Assumed" {...field} value={field.value ?? ""} className="pl-9 font-semibold bg-background"/>
                        </div>
                     )} />
                </div>
            </div>
            
            <FormField control={control} name="resale.amountPaidToSeller" render={({ field }) => (
                <FormItem>
                    <FormLabel>Amount Paid to Seller (Premium)</FormLabel>
                    <FormControl><Input type="number" placeholder="e.g., 2000000" {...field} onChange={e => field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} value={field.value ?? ""} /></FormControl>
                    <FormMessage />
                </FormItem>
             )} />

             <div className="flex justify-between items-center bg-muted p-3 rounded-md border">
                <span className="font-semibold">Total Resale Price</span>
                <span className="font-bold text-lg flex items-center gap-1.5"><IndianRupee className="h-4 w-4"/> {totalResaleConsideration.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
             </div>
        </AccordionContent>
    </AccordionItem>
  );
}
