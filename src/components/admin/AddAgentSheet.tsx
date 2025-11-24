

"use client";

import React, { useState } from "react";
import { useForm } from "react-hook-form";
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
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import type { Agent, CompensationType } from "@/lib/types";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Separator } from "../ui/separator";

const formSchema = z.object({
  name: z.string().min(2, "Agent name must be at least 2 characters."),
  email: z.string().email("Please enter a valid email.").optional().or(z.literal('')),
  compensationType: z.enum(['revenue_share', 'salary', 'hybrid'], { required_error: "Please select a compensation model." }),
  baseSalary: z.coerce.number().min(0, "Salary must be a positive number.").optional(),
  primaryRevenueShare: z.coerce.number().min(0).max(100).optional(),
  secondaryRevenueShare: z.coerce.number().min(0).max(100).optional(),
  salaryHurdleMultiplier: z.coerce.number().min(0).optional(),
}).superRefine((data, ctx) => {
    if ((data.compensationType === 'salary' || data.compensationType === 'hybrid') && (data.baseSalary === undefined || data.baseSalary === null || data.baseSalary <= 0)) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["baseSalary"],
            message: "Base salary is required for this compensation type.",
        });
    }
});


interface AddAgentSheetProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  agentToEdit?: Agent | null;
}

export function AddAgentSheet({ isOpen, onOpenChange, agentToEdit }: AddAgentSheetProps) {
  const { addAgent, agents, updateAgentProfile } = useBookings();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", email: "", compensationType: "revenue_share" },
  });
  
  const compensationType = form.watch("compensationType");

  React.useEffect(() => {
    if (agentToEdit) {
      form.reset({
        name: agentToEdit.name,
        email: agentToEdit.email || '',
        compensationType: agentToEdit.compensationType || 'revenue_share',
        baseSalary: agentToEdit.baseSalary,
        primaryRevenueShare: agentToEdit.primaryRevenueShare,
        secondaryRevenueShare: agentToEdit.secondaryRevenueShare,
        salaryHurdleMultiplier: agentToEdit.salaryHurdleMultiplier,
      });
    } else {
      form.reset({ name: "", email: "", compensationType: 'revenue_share', baseSalary: undefined, primaryRevenueShare: undefined, secondaryRevenueShare: undefined, salaryHurdleMultiplier: undefined });
    }
  }, [agentToEdit, form, isOpen]);

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    
    const isDuplicate = agents.some(agent => 
        agent.name.trim().toLowerCase() === values.name.trim().toLowerCase() && 
        (!agentToEdit || agent.id !== agentToEdit.id)
    );

    if (isDuplicate) {
        form.setError("name", { type: "manual", message: "An agent with this name already exists." });
        return;
    }

    setIsSubmitting(true);
    try {
      const agentData: Partial<Agent> = {
          name: values.name.trim(),
          email: values.email || '',
          compensationType: values.compensationType,
      };

      if ((values.compensationType === 'salary' || values.compensationType === 'hybrid') && typeof values.baseSalary === 'number') {
          agentData.baseSalary = values.baseSalary;
      }
      if ((values.compensationType === 'revenue_share' || values.compensationType === 'hybrid')) {
          if (typeof values.primaryRevenueShare === 'number') agentData.primaryRevenueShare = values.primaryRevenueShare;
          if (typeof values.secondaryRevenueShare === 'number') agentData.secondaryRevenueShare = values.secondaryRevenueShare;
      }
      if (values.compensationType === 'hybrid' && typeof values.salaryHurdleMultiplier === 'number') {
          agentData.salaryHurdleMultiplier = values.salaryHurdleMultiplier;
      }


      if (agentToEdit) {
        await updateAgentProfile(agentToEdit.id, agentData);
        toast({
          title: "Agent Updated",
          description: `"${values.name.trim()}" has been updated.`,
        });
      } else {
        await addAgent({ ...agentData, userId: '' } as Omit<Agent, 'id' | 'creatorId'>); 
        toast({
          title: "Agent Added",
          description: `"${values.name.trim()}" has been added to your agent list.`,
        });
      }
      form.reset();
      onOpenChange(false);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
      toast({
        title: "Operation Failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };
  
  const title = agentToEdit ? "Edit Agent" : "Add New Agent";
  const buttonText = agentToEdit ? "Save Changes" : "Add Agent";
  const description = agentToEdit ? "Update the agent's details and compensation model." : "Add a new sub-agent to your master list. You can then assign them to bookings.";

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
        <SheetContent>
            <SheetHeader>
                <SheetTitle>{title}</SheetTitle>
                <SheetDescription>
                    {description}
                </SheetDescription>
            </SheetHeader>
            <div className="py-4 max-h-[85vh] overflow-y-auto px-1">
                <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    <FormField
                        control={form.control}
                        name="name"
                        render={({ field }) => (
                        <FormItem>
                            <FormLabel>Agent Name</FormLabel>
                            <FormControl>
                            <Input placeholder="Enter agent's full name" {...field} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                        )}
                    />
                     <FormField
                        control={form.control}
                        name="email"
                        render={({ field }) => (
                        <FormItem>
                            <FormLabel>Agent Email (Optional)</FormLabel>
                            <FormControl>
                            <Input placeholder="Enter agent's email" {...field} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                        )}
                    />

                    <Separator />
                     <FormField
                        control={form.control}
                        name="compensationType"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Compensation Model</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value}>
                                    <FormControl><SelectTrigger><SelectValue/></SelectTrigger></FormControl>
                                    <SelectContent>
                                        <SelectItem value="revenue_share">Revenue Share Only</SelectItem>
                                        <SelectItem value="salary">Salary Only</SelectItem>
                                        <SelectItem value="hybrid">Salary + Revenue Share</SelectItem>
                                    </SelectContent>
                                </Select>
                                <FormMessage/>
                            </FormItem>
                        )}
                     />

                     {(compensationType === 'salary' || compensationType === 'hybrid') && (
                         <FormField
                            control={form.control}
                            name="baseSalary"
                            render={({ field }) => (
                            <FormItem>
                                <FormLabel>Base Salary (Monthly)</FormLabel>
                                <FormControl>
                                    <Input type="number" placeholder="e.g. 30000" {...field} value={field.value ?? ''} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                            )}
                        />
                     )}

                     {(compensationType === 'revenue_share' || compensationType === 'hybrid') && (
                         <>
                            <FormField
                                control={form.control}
                                name="primaryRevenueShare"
                                render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Revenue Share (Our Lead) %</FormLabel>
                                    <FormControl>
                                        <Input type="number" placeholder="e.g. 30" {...field} value={field.value ?? ''} />
                                    </FormControl>
                                    <FormDescription>Commission % when the lead is provided by the company.</FormDescription>
                                    <FormMessage />
                                </FormItem>
                                )}
                            />
                             <FormField
                                control={form.control}
                                name="secondaryRevenueShare"
                                render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Revenue Share (Their Lead) %</FormLabel>
                                    <FormControl>
                                        <Input type="number" placeholder="e.g. 70" {...field} value={field.value ?? ''} />
                                    </FormControl>
                                     <FormDescription>Commission % when the lead is generated by the agent.</FormDescription>
                                    <FormMessage />
                                </FormItem>
                                )}
                            />
                         </>
                     )}

                     {compensationType === 'hybrid' && (
                         <FormField
                            control={form.control}
                            name="salaryHurdleMultiplier"
                            render={({ field }) => (
                            <FormItem>
                                <FormLabel>Salary Hurdle Multiplier</FormLabel>
                                 <FormControl>
                                    <Input type="number" placeholder="e.g. 3" {...field} value={field.value ?? ''} />
                                </FormControl>
                                <FormDescription>
                                    Agent must generate this multiple of their salary in commission before their revenue share activates.
                                </FormDescription>
                                <FormMessage />
                            </FormItem>
                            )}
                        />
                     )}

                    <SheetFooter className="pt-4">
                        <SheetClose asChild>
                            <Button type="button" variant="ghost">Cancel</Button>
                        </SheetClose>
                        <Button type="submit" disabled={isSubmitting}>
                            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {buttonText}
                        </Button>
                    </SheetFooter>
                </form>
                </Form>
            </div>
        </SheetContent>
    </Sheet>
  );
}

