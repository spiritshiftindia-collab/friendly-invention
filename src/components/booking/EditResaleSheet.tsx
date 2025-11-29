

"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useBookings } from "@/context/BookingContext";
import { useToast } from "@/hooks/use-toast";
import { Booking } from "@/lib/types";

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
import { Button } from "@/components/ui/button";
import { SearchableDatePicker } from "@/components/ui/searchable-date-picker";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, IndianRupee } from "lucide-react";
import { Separator } from "../ui/separator";

const formSchema = z.object({
  resaleDate: z.date({ required_error: "Resale date is required." }),
  previousOwnerName: z.string().min(2, "Seller's name is required."),
  previousOwnerJointName: z.string().optional(),
  amountPaidToSeller: z.coerce.number().min(0, "Amount must be zero or positive."),
  developerLiabilityAssumed: z.coerce.number().min(0, "Amount must be zero or positive."),
  previousOwnerPurchasePrice: z.coerce.number().positive("Purchase price must be positive.").optional(),
  notes: z.string().optional(),
});

interface EditResaleSheetProps {
  booking: Booking;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditResaleSheet({ booking, isOpen, onOpenChange }: EditResaleSheetProps) {
  const { updateBookingDetails } = useBookings();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
  });
  
  const amountToSeller = form.watch("amountPaidToSeller") || 0;
  const liabilityAssumed = form.watch("developerLiabilityAssumed") || 0;
  const totalConsideration = amountToSeller + liabilityAssumed;

  useEffect(() => {
    if (isOpen && booking.resaleDetails) {
        form.reset({
            resaleDate: new Date(booking.resaleDetails.resaleDate),
            previousOwnerName: booking.resaleDetails.previousOwnerName,
            previousOwnerJointName: booking.resaleDetails.previousOwnerJointName || '',
            amountPaidToSeller: booking.resaleDetails.amountPaidToSeller,
            developerLiabilityAssumed: booking.resaleDetails.developerLiabilityAssumed,
            previousOwnerPurchasePrice: booking.resaleDetails.previousOwnerPurchasePrice,
            notes: booking.resaleDetails.notes || '',
        });
    }
  }, [isOpen, booking, form]);

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setIsSubmitting(true);
    try {
        const totalResalePrice = (values.amountPaidToSeller || 0) + (values.developerLiabilityAssumed || 0);
        const updatedBookingData = {
            resaleDetails: {
                ...booking.resaleDetails,
                ...values,
                resalePrice: totalResalePrice,
                totalConsideration: totalResalePrice,
            }
        };
        await updateBookingDetails(booking.id, updatedBookingData, {});
        toast({ title: "Resale Info Updated!", description: "The details for this resale transaction have been saved." });
        onOpenChange(false);
    } catch(error) {
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        toast({ title: "Update Failed", description: errorMessage, variant: "destructive" });
    } finally {
        setIsSubmitting(false);
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="md:max-w-xl md:mx-auto">
        <SheetHeader>
          <SheetTitle>Edit Resale Transaction</SheetTitle>
          <SheetDescription>
            Update the financial details and notes for this resale.
          </SheetDescription>
        </SheetHeader>
        <div className="py-4 max-h-[70vh] overflow-y-auto px-1">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <FormField
                  control={form.control}
                  name="resaleDate"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>Resale Date</FormLabel>
                      <SearchableDatePicker date={field.value} setDate={field.onChange} />
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                     <FormField control={form.control} name="previousOwnerName" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Seller's Name</FormLabel>
                        <FormControl><Input placeholder="Primary seller" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                     <FormField control={form.control} name="previousOwnerJointName" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Joint Seller's Name (Optional)</FormLabel>
                        <FormControl><Input placeholder="Joint seller" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                </div>
              
               <div className="space-y-4 rounded-lg border bg-muted/50 p-4">
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField control={form.control} name="amountPaidToSeller" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Amount Paid to Seller (Premium)</FormLabel>
                        <FormControl><Input type="number" placeholder="e.g., 2000000" {...field} onChange={e => field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} value={field.value ?? ""} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                     <FormField control={form.control} name="developerLiabilityAssumed" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Developer Liability Assumed</FormLabel>
                        <FormControl><Input type="number" placeholder="e.g., 5128458" {...field} onChange={e => field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} value={field.value ?? ""} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                </div>
                 <div className="flex justify-between items-center bg-background p-3 rounded-md border">
                    <span className="font-semibold">Total Resale Price</span>
                    <span className="font-bold text-lg flex items-center gap-1.5"><IndianRupee className="h-4 w-4"/> {totalConsideration.toLocaleString('en-IN')}</span>
                 </div>
              </div>


              <Separator />

              <FormField
                control={form.control}
                name="previousOwnerPurchasePrice"
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>Previous Owner's Original Purchase Price (₹)</FormLabel>
                        <FormControl><Input type="number" placeholder="Enter original price for profit calculation" {...field} value={field.value ?? ''} onChange={e => field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} /></FormControl>
                        <FormMessage />
                    </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>Notes</FormLabel>
                        <FormControl><Textarea placeholder="e.g., Distress sale, gifted unit, etc." {...field} value={field.value ?? ''} /></FormControl>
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
