
"use client";

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useBookings } from '@/context/BookingContext';
import { useToast } from '@/hooks/use-toast';
import { Deal, PossessionStatus } from '@/lib/types';
import { findProjectAddress } from '@/services/pdf-parser';

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  SheetClose,
} from '@/components/ui/sheet';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Loader2, Search } from 'lucide-react';
import { Separator } from '../ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';

const formSchema = z.object({
  contactName: z.string().min(2, "Contact name is required."),
  note: z.string().optional(),
  budget: z.object({
    min: z.coerce.number().optional(),
    max: z.coerce.number().optional(),
  }).optional(),
  projectName: z.string().optional(),
  location: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  propertyCategory: z.enum(['residential', 'commercial', 'industrial']).optional(),
  propertyType: z.string().optional(),
  possessionStatus: z.enum(['ready_to_move', 'under_construction']).optional(),
  bhk: z.coerce.number().optional(),
  size: z.object({
    min: z.coerce.number().optional(),
    max: z.coerce.number().optional(),
  }).optional(),
  floorPreference: z.object({
    min: z.coerce.number().optional(),
    max: z.coerce.number().optional(),
  }).optional(),
  facing: z.string().optional(),
  landUse: z.string().optional(),
});

interface EditDealSheetProps {
  deal: Deal;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditDealSheet({ deal, isOpen, onOpenChange }: EditDealSheetProps) {
  const { updateDeal } = useBookings();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFindingLocation, setIsFindingLocation] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      contactName: '',
      note: '',
      projectName: '',
      location: '',
      city: '',
      state: '',
      propertyType: '',
      facing: '',
      landUse: '',
    }
  });

  useEffect(() => {
    if (deal && isOpen) {
      form.reset({
        contactName: deal.contactName,
        note: deal.note ?? '',
        budget: deal.budget,
        projectName: deal.projectName ?? '',
        location: deal.location ?? '',
        city: deal.city ?? '',
        state: deal.state ?? '',
        propertyCategory: deal.propertyCategory,
        propertyType: deal.propertyType ?? '',
        possessionStatus: deal.possessionStatus,
        bhk: deal.bhk,
        size: deal.size,
        floorPreference: deal.floorPreference,
        facing: deal.facing ?? '',
        landUse: deal.landUse ?? '',
      });
    }
  }, [deal, isOpen, form]);
  
  const handleFindLocation = async () => {
    const projectName = form.getValues('projectName');
    if (!projectName) {
        toast({ title: "Please enter a project name to search.", variant: "destructive" });
        return;
    }
    
    setIsFindingLocation(true);
    toast({ title: "Searching for location..."});

    try {
        const result = await findProjectAddress(projectName);
        if (result.address) {
            form.setValue('location', result.address);
        }
        if (result.city) {
            form.setValue('city', result.city);
        }
        if (result.state) {
            form.setValue('state', result.state);
        }
        if (result.address || result.city || result.state) {
            toast({ title: "Location Updated", description: "Location fields have been populated."});
        } else {
            toast({ title: "Location Not Found", description: "Could not automatically determine location details.", variant: "destructive"});
        }
        
    } catch(error) {
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        toast({ title: "Search Failed", description: errorMessage, variant: "destructive" });
    } finally {
        setIsFindingLocation(false);
    }
  };


  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setIsSubmitting(true);
    try {
        const updatedDealData = {
            ...deal,
            ...values,
        };
        await updateDeal(deal.id, updatedDealData);
        toast({ title: "Deal Updated", description: "The deal details have been saved." });
        onOpenChange(false);
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        toast({ title: "Update Failed", description: errorMessage, variant: "destructive" });
    } finally {
        setIsSubmitting(false);
    }
  };
  
  const propertyType = form.watch('propertyType');

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="md:max-w-xl w-full">
        <SheetHeader>
          <SheetTitle>Edit Deal Details</SheetTitle>
          <SheetDescription>
            Update the information for this deal. Click save when you're done.
          </SheetDescription>
        </SheetHeader>
        <div className="py-4 max-h-[85vh] overflow-y-auto px-1">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField control={form.control} name="contactName" render={({ field }) => (
                <FormItem><FormLabel>Contact Name</FormLabel><FormControl><Input {...field} value={field.value ?? ""} /></FormControl><FormMessage /></FormItem>
              )}/>
              <FormField control={form.control} name="note" render={({ field }) => (
                <FormItem><FormLabel>Note</FormLabel><FormControl><Textarea {...field} value={field.value ?? ""} /></FormControl><FormMessage /></FormItem>
              )}/>

              <Separator />
              <h4 className="text-sm font-medium">Structured Details</h4>

              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="budget.min" render={({ field }) => (
                    <FormItem><FormLabel>Min Budget (₹)</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ""} /></FormControl><FormMessage /></FormItem>
                )}/>
                <FormField control={form.control} name="budget.max" render={({ field }) => (
                    <FormItem><FormLabel>Max Budget (₹)</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ""} /></FormControl><FormMessage /></FormItem>
                )}/>
              </div>
              
              <FormField control={form.control} name="projectName" render={({ field }) => (
                <FormItem>
                  <FormLabel>Project Name</FormLabel>
                   <div className="flex items-center gap-2">
                        <FormControl>
                            <Input placeholder="e.g. Gulshan Avante" {...field} value={field.value ?? ""} />
                        </FormControl>
                        <Button type="button" variant="outline" size="icon" onClick={handleFindLocation} disabled={isFindingLocation}>
                            {isFindingLocation ? <Loader2 className="h-4 w-4 animate-spin"/> : <Search className="h-4 w-4" />}
                        </Button>
                    </div>
                  <FormMessage />
                </FormItem>
              )}/>

              <FormField control={form.control} name="location" render={({ field }) => (
                <FormItem><FormLabel>Location / Area</FormLabel><FormControl><Input placeholder="e.g. Plot No. GH-05C, Sector 16B, Noida Extension" {...field} value={field.value ?? ""} /></FormControl><FormMessage /></FormItem>
              )}/>


              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="city" render={({ field }) => (
                  <FormItem><FormLabel>City</FormLabel><FormControl><Input placeholder="e.g. Greater Noida" {...field} value={field.value ?? ""} /></FormControl><FormMessage /></FormItem>
                )}/>
                <FormField control={form.control} name="state" render={({ field }) => (
                  <FormItem><FormLabel>State</FormLabel><FormControl><Input placeholder="e.g. Uttar Pradesh" {...field} value={field.value ?? ""} /></FormControl><FormMessage /></FormItem>
                )}/>
              </div>
              
               <div className="grid grid-cols-2 gap-4">
                 <FormField control={form.control} name="propertyCategory" render={({ field }) => (
                    <FormItem><FormLabel>Property Category</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value ?? ''}><FormControl><SelectTrigger><SelectValue placeholder="Select a category"/></SelectTrigger></FormControl>
                            <SelectContent><SelectItem value="residential">Residential</SelectItem><SelectItem value="commercial">Commercial</SelectItem><SelectItem value="industrial">Industrial</SelectItem></SelectContent>
                        </Select><FormMessage />
                    </FormItem>
                 )}/>
                  <FormField control={form.control} name="propertyType" render={({ field }) => (
                    <FormItem><FormLabel>Property Type</FormLabel><FormControl><Input placeholder="e.g. Apartment, Plot, Office" {...field} value={field.value ?? ""} /></FormControl><FormMessage /></FormItem>
                )}/>
              </div>

               <FormField control={form.control} name="possessionStatus" render={({ field }) => (
                <FormItem><FormLabel>Possession Status</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value ?? ''}><FormControl><SelectTrigger><SelectValue placeholder="Select status"/></SelectTrigger></FormControl>
                        <SelectContent>
                            <SelectItem value="ready_to_move">Ready to Move</SelectItem>
                            <SelectItem value="under_construction">Under Construction</SelectItem>
                        </SelectContent>
                    </Select><FormMessage />
                </FormItem>
               )}/>
              
              {propertyType === 'Plot' && (
                <FormField control={form.control} name="landUse" render={({ field }) => (
                    <FormItem><FormLabel>Land Use</FormLabel><FormControl><Input placeholder="e.g. IT, Residential, Commercial" {...field} value={field.value ?? ""} /></FormControl><FormMessage /></FormItem>
                )}/>
              )}

              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="bhk" render={({ field }) => (
                    <FormItem><FormLabel>BHK</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ""} /></FormControl><FormMessage /></FormItem>
                )}/>
                 <FormField control={form.control} name="facing" render={({ field }) => (
                    <FormItem><FormLabel>Facing</FormLabel><FormControl><Input placeholder="e.g. Park, East" {...field} value={field.value ?? ""} /></FormControl><FormMessage /></FormItem>
                )}/>
              </div>

               <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="size.min" render={({ field }) => (
                    <FormItem><FormLabel>Min Size (sqft)</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ""} /></FormControl><FormMessage /></FormItem>
                )}/>
                <FormField control={form.control} name="size.max" render={({ field }) => (
                    <FormItem><FormLabel>Max Size (sqft)</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ""} /></FormControl><FormMessage /></FormItem>
                )}/>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="floorPreference.min" render={({ field }) => (
                    <FormItem><FormLabel>Min Floor</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ""} /></FormControl><FormMessage /></FormItem>
                )}/>
                <FormField control={form.control} name="floorPreference.max" render={({ field }) => (
                    <FormItem><FormLabel>Max Floor</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ""} /></FormControl><FormMessage /></FormItem>
                )}/>
              </div>

              <SheetFooter className="pt-4">
                <SheetClose asChild><Button type="button" variant="ghost">Cancel</Button></SheetClose>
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
