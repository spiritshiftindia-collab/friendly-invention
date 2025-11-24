

"use client";

import { useMemo, useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useBookings } from "@/context/BookingContext";
import { useToast } from "@/hooks/use-toast";
import { Booking, ShareVisibility, Agent, PossessionStatus } from "@/lib/types";
import { useAuth } from "@/context/AuthContext";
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
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { SearchableDatePicker } from "@/components/ui/searchable-date-picker";
import { Loader2, IndianRupee, Globe, Lock, Link as LinkIcon, Building2, User, Home, Construction } from "lucide-react";
import { Separator } from "../ui/separator";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "../ui/command";
import { Popover, PopoverTrigger, PopoverContent } from "../ui/popover";
import { Check } from "lucide-react";
import { cn, numberToWordsInr, parseArea } from "@/lib/utils";

const formSchema = z.object({
  landingPrice: z.coerce.number().positive("Landing price must be a positive number."),
  pricePerSqFt: z.coerce.number().optional(),
  minBookingAmount: z.coerce.number().positive("Minimum booking amount must be positive.").optional(),
  buyerIncentives: z.string().optional(),
  visibility: z.enum(['private', 'network', 'link']),
  possessionStatus: z.enum(['ready_to_move', 'under_construction'], { required_error: "Please select a possession status." }),
  accessList: z.array(z.string()).optional(),
  expiresAt: z.date().optional().nullable(),
});

type FormSchemaType = z.infer<typeof formSchema>;

interface ShareUnitSheetProps {
  booking: Booking;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ShareUnitSheet({ booking, isOpen, onOpenChange }: ShareUnitSheetProps) {
  const { createAgentShare, agents } = useBookings();
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const otherAgents = useMemo(() => agents.filter(a => a.userId !== user?.uid), [agents, user]);

  const form = useForm<FormSchemaType>({
    resolver: zodResolver(formSchema),
    defaultValues: {
        visibility: 'private',
        accessList: [],
        possessionStatus: 'under_construction',
    }
  });
  
  const visibility = form.watch('visibility');
  const landingPriceValue = form.watch('landingPrice');
  const pricePerSqFtValue = form.watch('pricePerSqFt');
  const minBookingAmountValue = form.watch('minBookingAmount');
  
  const unitArea = useMemo(() => parseArea(booking.unitInfo.superBuiltUpArea), [booking.unitInfo.superBuiltUpArea]);

  useEffect(() => {
    if (unitArea > 0 && landingPriceValue) {
        const calculatedPPSF = Math.round(landingPriceValue / unitArea);
        if (Math.round(pricePerSqFtValue || 0) !== calculatedPPSF) {
            form.setValue('pricePerSqFt', calculatedPPSF, { shouldDirty: true });
        }
    }
  }, [landingPriceValue, unitArea, form]);

  useEffect(() => {
    if (unitArea > 0 && pricePerSqFtValue) {
      const calculatedLandingPrice = Math.round(pricePerSqFtValue * unitArea);
      if (Math.round(landingPriceValue || 0) !== calculatedLandingPrice) {
          form.setValue('landingPrice', calculatedLandingPrice, { shouldDirty: true });
      }
    }
  }, [pricePerSqFtValue, unitArea, form]);


  const onSubmit = async (values: FormSchemaType) => {
    setIsSubmitting(true);
    try {
        await createAgentShare(booking, { ...values, title: `${booking.projectInfo.name} - ${booking.unitInfo.number}` });
        toast({
            title: "Unit Shared!",
            description: `A new share has been created for Unit ${booking.unitInfo.number}.`
        });
        onOpenChange(false);
    } catch(error) {
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        toast({ title: "Sharing Failed", description: errorMessage, variant: "destructive" });
    } finally {
        setIsSubmitting(false);
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
        <SheetContent className="md:max-w-2xl w-full">
            <SheetHeader>
                <SheetTitle>Share Unit: {booking.projectInfo.name} - {booking.unitInfo.number}</SheetTitle>
                <SheetDescription>
                    Create a shareable listing for this unit to collaborate with other agents.
                </SheetDescription>
            </SheetHeader>
            <div className="py-4 max-h-[85vh] overflow-y-auto px-1">
                <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    <div className="p-4 rounded-lg bg-muted/50 border">
                        <div className="flex items-center gap-3 mb-2">
                           <Building2 className="h-5 w-5 text-muted-foreground" />
                           <p className="font-semibold">{booking.projectInfo.name} - Unit {booking.unitInfo.number}</p>
                        </div>
                         <div className="flex items-center gap-3">
                           <User className="h-5 w-5 text-muted-foreground" />
                           <p className="text-sm text-muted-foreground">Original Buyer: {booking.buyerName}</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField control={form.control} name="landingPrice" render={({ field }) => (
                            <FormItem>
                                <FormLabel>Landing Price (₹)</FormLabel>
                                <FormControl>
                                    <Input
                                        type="number"
                                        {...field}
                                        onChange={e => {
                                            const value = e.target.valueAsNumber;
                                            field.onChange(isNaN(value) ? null : value);
                                        }}
                                        value={field.value ?? ''}
                                    />
                                </FormControl>
                                {(landingPriceValue ?? 0) > 0 && (
                                    <p className="text-xs pt-1 font-medium text-primary">
                                        {numberToWordsInr(landingPriceValue)}
                                    </p>
                                )}
                                <FormMessage />
                            </FormItem>
                        )} />
                         <FormField control={form.control} name="pricePerSqFt" render={({ field }) => (
                            <FormItem>
                                <FormLabel>Price per sq.ft. (on {unitArea || 0} sq.ft.)</FormLabel>
                                <FormControl>
                                    <Input
                                        type="number"
                                        {...field}
                                        onChange={e => {
                                            const value = e.target.valueAsNumber;
                                            field.onChange(isNaN(value) ? null : value);
                                        }}
                                        value={field.value ?? ''}
                                        disabled={!unitArea || unitArea === 0}
                                    />
                                </FormControl>
                                {!unitArea || unitArea === 0 && <FormDescription className="text-xs">Super area not set in booking.</FormDescription>}
                                <FormMessage />
                            </FormItem>
                        )} />
                    </div>

                    <FormField control={form.control} name="minBookingAmount" render={({ field }) => (
                        <FormItem>
                            <FormLabel>Minimum Booking Amount (₹)</FormLabel>
                            <FormControl>
                                <Input
                                    type="number"
                                    {...field}
                                    onChange={e => {
                                        const value = e.target.valueAsNumber;
                                        field.onChange(isNaN(value) ? null : value);
                                    }}
                                    value={field.value ?? ''}
                                />
                            </FormControl>
                            {(minBookingAmountValue ?? 0) > 0 && (
                                <p className="text-xs text-primary pt-1 font-medium">{numberToWordsInr(minBookingAmountValue)}</p>
                            )}
                            <FormMessage />
                        </FormItem>
                    )} />

                    <FormField control={form.control} name="buyerIncentives" render={({ field }) => (
                        <FormItem>
                            <FormLabel>Buyer Incentives / Remarks</FormLabel>
                            <FormControl><Textarea placeholder="e.g., Free modular kitchen if booked before..." {...field} /></FormControl>
                            <FormMessage />
                        </FormItem>
                    )} />
                    
                    <Separator/>

                     <FormField control={form.control} name="possessionStatus" render={({ field }) => (
                        <FormItem className="space-y-3">
                            <FormLabel>Possession Status</FormLabel>
                            <FormControl>
                                <RadioGroup onValueChange={field.onChange} value={field.value} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="relative">
                                        <RadioGroupItem value="ready_to_move" id="ready_to_move" className="peer sr-only" />
                                        <FormLabel htmlFor="ready_to_move" className="flex flex-col items-center justify-center rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer">
                                            <Home className="mb-3 h-6 w-6" />
                                            Ready to Move
                                        </FormLabel>
                                    </div>
                                    <div className="relative">
                                        <RadioGroupItem value="under_construction" id="under_construction" className="peer sr-only" />
                                        <FormLabel htmlFor="under_construction" className="flex flex-col items-center justify-center rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer">
                                            <Construction className="mb-3 h-6 w-6" />
                                            Under Construction
                                        </FormLabel>
                                    </div>
                                </RadioGroup>
                            </FormControl>
                        </FormItem>
                    )} />

                    <FormField control={form.control} name="visibility" render={({ field }) => (
                        <FormItem className="space-y-3">
                            <FormLabel>Visibility</FormLabel>
                            <FormControl>
                                <RadioGroup onValueChange={field.onChange} value={field.value} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div className="relative">
                                        <RadioGroupItem value="private" id="private" className="peer sr-only" />
                                        <FormLabel htmlFor="private" className="flex flex-col items-center justify-center rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer">
                                            <Lock className="mb-3 h-6 w-6" />
                                            Private
                                            <span className="text-xs text-center text-muted-foreground font-normal mt-1">Only selected agents</span>
                                        </FormLabel>
                                    </div>
                                    <div className="relative">
                                        <RadioGroupItem value="network" id="network" className="peer sr-only" />
                                        <FormLabel htmlFor="network" className="flex flex-col items-center justify-center rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer">
                                            <Globe className="mb-3 h-6 w-6" />
                                            My Network
                                            <span className="text-xs text-center text-muted-foreground font-normal mt-1">All my agents</span>
                                        </FormLabel>
                                    </div>
                                    <div className="relative">
                                         <RadioGroupItem value="link" id="link" className="peer sr-only" />
                                         <FormLabel htmlFor="link" className="flex flex-col items-center justify-center rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer">
                                            <LinkIcon className="mb-3 h-6 w-6" />
                                            Anyone with Link
                                            <span className="text-xs text-center text-muted-foreground font-normal mt-1">Public access</span>
                                        </FormLabel>
                                    </div>
                                </RadioGroup>
                            </FormControl>
                        </FormItem>
                    )} />

                    {visibility === 'private' && (
                        <FormField
                            control={form.control}
                            name="accessList"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Select Agents</FormLabel>
                                    <FormControl>
                                       <Input placeholder="Multi-select coming soon" disabled />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    )}
                    
                     {visibility === 'link' && (
                        <FormField
                            control={form.control}
                            name="expiresAt"
                            render={({ field }) => (
                                <FormItem className="flex flex-col">
                                    <FormLabel>Link Expiry Date (Optional)</FormLabel>
                                    <SearchableDatePicker date={field.value} setDate={field.onChange} />
                                    <FormDescription>The share link will automatically expire after this date.</FormDescription>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    )}

                    <SheetFooter className="pt-4">
                        <SheetClose asChild><Button type="button" variant="ghost">Cancel</Button></SheetClose>
                        <Button type="submit" disabled={isSubmitting}>
                            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Create Share
                        </Button>
                    </SheetFooter>
                </form>
                </Form>
            </div>
        </SheetContent>
    </Sheet>
  );
}
