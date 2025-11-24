
"use client";

import React from 'react';
import { useFormContext } from 'react-hook-form';
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { SearchableDatePicker } from "../ui/searchable-date-picker";
import type { UseFormReturn } from 'react-hook-form';
import type { formSchema } from './BookingForm';
import type { z } from 'zod';

type FormSchemaType = z.infer<typeof formSchema>;

export function PrimaryFinancials() {
  const { control } = useFormContext<FormSchemaType>();

  return (
    <AccordionItem value="item-financials" className="border rounded-lg bg-background overflow-hidden">
      <AccordionTrigger className="px-4 py-3 hover:no-underline [&[data-state=open]]:border-b">
        <h3 className="font-semibold text-base">Financial Details</h3>
      </AccordionTrigger>
      <AccordionContent className="p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <FormField control={control} name="booking.financials.bookingNumber" render={({ field }) => ( <FormItem> <FormLabel>Booking Number</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
            <FormField control={control} name="booking.financials.gstNumber" render={({ field }) => ( <FormItem> <FormLabel>GST Number</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
            <FormField
              control={control}
              name="booking.financials.agreementDate"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>Agreement Date</FormLabel>
                  <SearchableDatePicker date={field.value} setDate={field.onChange} />
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={control}
              name="booking.financials.registrationDate"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>Registration Date</FormLabel>
                  <SearchableDatePicker date={field.value} setDate={field.onChange} />
                  <FormMessage />
                </FormItem>
              )}
            />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            <FormField control={control} name="booking.financials.netBasicCost" render={({ field }) => ( <FormItem> <FormLabel>Basic Sales Price (₹)</FormLabel> <FormControl><Input type="number" {...field} value={field.value ?? ""} onChange={e => field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} /></FormControl> <FormMessage /> </FormItem> )}/>
            <FormField control={control} name="booking.financials.totalCostWithoutTax" render={({ field }) => ( <FormItem> <FormLabel>Total (w/o Tax) (₹)</FormLabel> <FormControl><Input type="number" {...field} value={field.value ?? ""} onChange={e => field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} /></FormControl> <FormMessage /> </FormItem> )}/>
            <FormField control={control} name="booking.financials.totalCostWithTax" render={({ field }) => ( <FormItem> <FormLabel>Total Price (w/ Tax) (₹)</FormLabel> <FormControl><Input type="number" {...field} value={field.value ?? ""} onChange={e => field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} /></FormControl> <FormMessage /> </FormItem> )}/>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <FormField control={control} name="booking.financials.plcCharges" render={({ field }) => ( <FormItem> <FormLabel>PLC Charges</FormLabel> <FormControl><Input type="text" placeholder="Amount or 'Inclusive'" {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
            <FormField control={control} name="booking.financials.powerBackupCharges" render={({ field }) => ( <FormItem> <FormLabel>Power Backup</FormLabel> <FormControl><Input type="text" placeholder="Amount or 'Inclusive'" {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
            <FormField control={control} name="booking.financials.carParkingCharges" render={({ field }) => ( <FormItem> <FormLabel>Car Parking</FormLabel> <FormControl><Input type="text" placeholder="Amount or 'Inclusive'" {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
            <FormField control={control} name="booking.financials.otherCharges" render={({ field }) => ( <FormItem> <FormLabel>Other Charges</FormLabel> <FormControl><Input type="text" placeholder="Amount or 'Inclusive'" {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}
