

"use client";

import React, { useState, useEffect } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useBookings } from "@/context/BookingContext";
import { useToast } from "@/hooks/use-toast";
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
import { Loader2, UserCheck, Trash2 } from "lucide-react";
import type { Buyer } from "@/lib/types";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";

const formSchema = z.object({
  masterProfileId: z.string({ required_error: "Please select a master profile." }),
  finalProfile: z.object({
      fullName: z.string().min(2, "Name is required."),
      guardianName: z.string().optional(),
      dob: z.string().optional(),
      pan: z.string().optional(),
      aadhaar: z.string().optional(),
      mobile: z.string().optional(),
      email: z.string().email().optional().or(z.literal('')),
      address: z.string().optional(),
      correspondenceAddress: z.string().optional(),
  })
});

type FormSchemaType = z.infer<typeof formSchema>;

interface MergeBuyersSheetProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  profiles: Buyer[];
}

export function MergeBuyersSheet({ isOpen, onOpenChange, profiles }: MergeBuyersSheetProps) {
  const { mergeBuyers } = useBookings();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<FormSchemaType>({
    resolver: zodResolver(formSchema),
  });
  
  useEffect(() => {
    if (isOpen && profiles.length > 0) {
      // Find the most complete profile to be the default master
      const bestProfile = [...profiles].sort((a,b) => Object.values(b).filter(v=>v).length - Object.values(a).filter(v=>v).length)[0];
      
      form.reset({
        masterProfileId: bestProfile.id,
        finalProfile: {
          fullName: bestProfile.fullName || "",
          guardianName: bestProfile.guardianName || "",
          dob: bestProfile.dob || "",
          pan: bestProfile.pan || "",
          aadhaar: bestProfile.aadhaar || "",
          mobile: bestProfile.mobile || "",
          email: bestProfile.email || "",
          address: bestProfile.address || "",
          correspondenceAddress: bestProfile.correspondenceAddress || "",
        }
      });
    }
  }, [isOpen, profiles, form]);
  
  const masterProfileId = form.watch("masterProfileId");

  const handleSelectMaster = (profileId: string) => {
    form.setValue("masterProfileId", profileId, { shouldValidate: true });
    const selectedProfile = profiles.find(p => p.id === profileId);
    if(selectedProfile) {
        form.setValue("finalProfile", {
             fullName: selectedProfile.fullName || "",
              guardianName: selectedProfile.guardianName || "",
              dob: selectedProfile.dob || "",
              pan: selectedProfile.pan || "",
              aadhaar: selectedProfile.aadhaar || "",
              mobile: selectedProfile.mobile || "",
              email: selectedProfile.email || "",
              address: selectedProfile.address || "",
              correspondenceAddress: selectedProfile.correspondenceAddress || "",
        })
    }
  }

  const onSubmit = async (values: FormSchemaType) => {
    setIsSubmitting(true);
    try {
        const masterProfile = { id: values.masterProfileId, ...values.finalProfile };
        const profilesToDelete = profiles.filter(p => p.id !== values.masterProfileId);
        
        await mergeBuyers(masterProfile, profilesToDelete);
        
        toast({
          title: "Profiles Merged!",
          description: `All bookings have been consolidated under "${masterProfile.fullName}".`,
        });
        onOpenChange(false);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
      toast({
        title: "Merge Failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="md:max-w-3xl w-full">
            <SheetHeader>
                <SheetTitle>Merge Duplicate Profiles</SheetTitle>
                <SheetDescription>
                    Select a master profile, edit the final details, and merge. All bookings will be reassigned. This action is permanent.
                </SheetDescription>
            </SheetHeader>
            <div className="py-4 max-h-[85vh] overflow-y-auto px-1">
                 <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* Left Side: Profile Selection */}
                            <div className="space-y-4">
                                <FormLabel>1. Select Master Profile</FormLabel>
                                <RadioGroup value={masterProfileId} onValueChange={handleSelectMaster}>
                                    {profiles.map(profile => (
                                        <FormItem key={profile.id} className="flex items-start space-x-3 space-y-0 rounded-md border p-3">
                                            <FormControl><RadioGroupItem value={profile.id}/></FormControl>
                                            <div className="text-sm">
                                                <FormLabel className="font-semibold">{profile.fullName}</FormLabel>
                                                <p className="text-xs text-muted-foreground">{profile.pan || 'No PAN'}</p>
                                                <p className="text-xs text-muted-foreground">{profile.mobile || 'No mobile'}</p>
                                                <p className="text-xs text-muted-foreground">{profile.email || 'No email'}</p>
                                            </div>
                                        </FormItem>
                                    ))}
                                </RadioGroup>
                            </div>

                            {/* Right Side: Final Profile Editor */}
                            <div className="space-y-4">
                                <FormLabel>2. Edit Final Profile</FormLabel>
                                <div className="space-y-3 rounded-md border p-4 bg-muted/50">
                                     <FormField control={form.control} name="finalProfile.fullName" render={({ field }) => (<FormItem><FormLabel className="text-xs">Full Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
                                     <FormField control={form.control} name="finalProfile.pan" render={({ field }) => (<FormItem><FormLabel className="text-xs">PAN</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
                                     <FormField control={form.control} name="finalProfile.mobile" render={({ field }) => (<FormItem><FormLabel className="text-xs">Mobile</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
                                     <FormField control={form.control} name="finalProfile.email" render={({ field }) => (<FormItem><FormLabel className="text-xs">Email</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
                                     <FormField control={form.control} name="finalProfile.address" render={({ field }) => (<FormItem><FormLabel className="text-xs">Address</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
                                </div>
                            </div>
                        </div>

                        <SheetFooter className="pt-4 flex-col sm:flex-row sm:justify-between">
                            <div className="text-sm text-destructive flex items-center gap-2">
                                <Trash2 className="h-4 w-4" />
                                <span>{profiles.length - 1} profile(s) will be deleted.</span>
                            </div>
                            <div className="flex gap-2 justify-end">
                                <SheetClose asChild>
                                    <Button type="button" variant="ghost">Cancel</Button>
                                </SheetClose>
                                <Button type="submit" disabled={isSubmitting}>
                                    {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UserCheck className="mr-2 h-4 w-4" />}
                                    Confirm Merge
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
