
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
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { SearchableDatePicker } from "@/components/ui/searchable-date-picker";
import { Loader2, Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "../ui/alert-dialog";

const formSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than zero."),
  receivedDate: z.date({ required_error: "A date is required." }),
  notes: z.string().optional(),
});

interface RecordBookingBonusSheetProps {
  booking: Booking;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RecordBookingBonusSheet({ booking, isOpen, onOpenChange }: RecordBookingBonusSheetProps) {
  const { recordBookingBonus } = useBookings();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
  });

  const isEditing = !!booking.bookingBonus;

  useEffect(() => {
    if (isOpen) {
        form.reset({
            amount: booking.bookingBonus?.amount,
            receivedDate: booking.bookingBonus?.receivedDate ? new Date(booking.bookingBonus.receivedDate) : new Date(),
            notes: booking.bookingBonus?.notes,
        });
    }
  }, [isOpen, booking, form]);

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setIsSubmitting(true);
    try {
        await recordBookingBonus(booking.id, values);
        toast({
            title: "Booking Bonus Recorded!",
            description: `A bonus of ₹${values.amount.toLocaleString()} has been recorded for this booking.`,
        });
        onOpenChange(false);
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        toast({ title: "Failed to Record Bonus", description: errorMessage, variant: "destructive" });
    } finally {
        setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    setIsConfirmingDelete(false);
    setIsSubmitting(true);
     try {
        await recordBookingBonus(booking.id, null);
        toast({ title: "Booking Bonus Deleted", description: "The bonus record has been removed." });
        onOpenChange(false);
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        toast({ title: "Deletion Failed", description: errorMessage, variant: "destructive" });
    } finally {
        setIsSubmitting(false);
    }
  }

  return (
    <>
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="md:max-w-xl md:mx-auto">
            <SheetHeader>
                <SheetTitle>{isEditing ? "Edit" : "Record"} Booking Bonus</SheetTitle>
                <SheetDescription>
                    Log an on-spot commission or bonus received from the developer for this specific booking.
                </SheetDescription>
            </SheetHeader>
            <div className="py-4 max-h-[70vh] overflow-y-auto px-1">
                <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <FormField
                            control={form.control}
                            name="amount"
                            render={({ field }) => (
                            <FormItem>
                                <FormLabel>Bonus Amount Received</FormLabel>
                                <FormControl>
                                <Input type="number" placeholder="e.g. 50000" {...field} value={field.value ?? ''} onChange={e => field.onChange(e.target.valueAsNumber || null)} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                            )}
                        />
                         <FormField
                            control={form.control}
                            name="receivedDate"
                            render={({ field }) => (
                            <FormItem className="flex flex-col">
                                <FormLabel>Date Received</FormLabel>
                                <SearchableDatePicker date={field.value} setDate={field.onChange} />
                                <FormMessage />
                            </FormItem>
                            )}
                        />
                    </div>
                    
                    <FormField
                    control={form.control}
                    name="notes"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Notes (optional)</FormLabel>
                        <FormControl>
                            <Textarea placeholder="e.g., On-spot bonus for Diwali scheme." {...field} value={field.value ?? ''} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                    
                    <SheetFooter className="pt-4 flex flex-col sm:flex-row sm:justify-between w-full">
                         {isEditing ? (
                            <Button type="button" variant="destructive" onClick={() => setIsConfirmingDelete(true)} disabled={isSubmitting}>
                                <Trash2 className="mr-2 h-4 w-4" /> Delete Bonus
                            </Button>
                         ) : <div></div>}
                        <div className="flex gap-2 justify-end">
                            <SheetClose asChild>
                                <Button type="button" variant="ghost">Cancel</Button>
                            </SheetClose>
                            <Button type="submit" disabled={isSubmitting}>
                                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Save Bonus
                            </Button>
                        </div>
                    </SheetFooter>
                </form>
                </Form>
            </div>
        </SheetContent>
    </Sheet>
     <AlertDialog open={isConfirmingDelete} onOpenChange={setIsConfirmingDelete}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                    This will permanently delete this booking bonus record. This action cannot be undone.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90 text-destructive-foreground">
                    Yes, delete bonus
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
