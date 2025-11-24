

"use client";

import { useState, useEffect, useMemo } from "react";
import { useForm, useFieldArray, useFormContext, FormProvider } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useBookings } from "@/context/BookingContext";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Booking, Commission, CommissionDeduction, CommissionAreaType, CommissionType, AgentSplit, SubAgent, Agent, LeadSource } from "@/lib/types";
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
import { Loader2, PlusCircle, Trash2, AlertTriangle, Info, UserPlus, X, HelpCircle, IndianRupee, Check, CircleDot, MinusCircle } from "lucide-react";
import { Separator } from "../ui/separator";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";
import { Card, CardContent, CardHeader } from "../ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { parseArea, cn } from "@/lib/utils";
import { Tooltip, TooltipProvider, TooltipTrigger, TooltipContent } from "../ui/tooltip";
import { calculateBookingCommission } from "@/lib/commission-logic";


const subAgentSchema = z.object({
    id: z.string(),
    name: z.string().min(1, "Sub-agent name is required."),
    leadSource: z.enum(["our_lead", "their_lead"]),
    overrideRule: z.object({
        type: z.enum(['percentage', 'fixed', 'perSqFt']),
        value: z.coerce.number().positive("Value must be > 0"),
        perSqFtAreaType: z.enum(["superBuiltUpArea", "builtUpArea", "carpetArea"]).optional(),
    }).optional().nullable(),
});

const agentSplitSchema = z.object({
  id: z.string(),
  userId: z.string().optional(),
  name: z.string().min(1, "Agent name is required."),
  sharePercentage: z.coerce.number().min(0.1, "Share % must be > 0.").max(100),
  buyerPassbackAmount: z.coerce.number().min(0, "Passback must be a positive number.").optional(),
  subAgents: z.array(subAgentSchema).optional(),
});

const deductionSchema = z.object({
  type: z.enum(["percentage", "fixed", "perSqFt"]),
  value: z.coerce.number().positive("Value must be > 0"),
  perSqFtAreaType: z.enum(["superBuiltUpArea", "builtUpArea", "carpetArea"]).optional(),
}).superRefine((data, ctx) => {
    if (data.type === 'perSqFt' && !data.perSqFtAreaType) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["perSqFtAreaType"],
            message: "Area type is required for per sq. ft. calculation.",
        });
    }
});


const formSchema = z.object({
  type: z.enum(["percentage", "fixed", "perSqFt"], { required_error: "Commission type is required." }),
  value: z.coerce.number().positive("Value must be a positive number."),
  perSqFtAreaType: z.enum(["superBuiltUpArea", "builtUpArea", "carpetArea"]).optional(),
  deduction: deductionSchema.optional().nullable(),
  agents: z.array(agentSplitSchema).min(1, "At least one agent is required."),
}).superRefine((data, ctx) => {
    if (data.type === 'perSqFt' && !data.perSqFtAreaType) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["perSqFtAreaType"],
            message: "Please select an area type for per sq. ft. calculation.",
        });
    }
    const totalShare = data.agents.reduce((acc, agent) => acc + agent.sharePercentage, 0);
    if (Math.abs(totalShare - 100) > 0.01) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["agents"],
            message: "Total agent share must be exactly 100%",
        });
    }
});

const areaTypeLabels: Record<CommissionAreaType, string> = {
    superBuiltUpArea: 'Super Built-up Area',
    builtUpArea: 'Built-up Area',
    carpetArea: 'Carpet Area'
};

interface CommissionSetupSheetProps {
  booking: Booking;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommissionSetupSheet({ booking, isOpen, onOpenChange }: CommissionSetupSheetProps) {
  const { updateCommission, projects, agents: allAgents } = useBookings();
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      type: "percentage",
      agents: [],
      deduction: null,
    },
  });
  
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "agents",
  });

  useEffect(() => {
    if (!isOpen) {
        form.reset(); // Clear form on close
        return;
    }
    if (!user || allAgents.length === 0) return;

    // Load once logic
    const effectiveCommission = booking.commission?.value 
        ? booking.commission 
        : projects.find(p => p.name === booking.projectInfo.name)?.defaultCommission;

    let finalAgents: AgentSplit[] = [];
    if (effectiveCommission?.agents?.length) {
        finalAgents = effectiveCommission.agents.map(agentRule => {
            const agentProfile = allAgents.find(a => a.name === agentRule.name || a.id === agentRule.id);
            return {
                ...agentRule,
                id: agentProfile?.id || agentRule.id || `temp_${Date.now()}`,
                userId: agentProfile?.userId || agentRule.userId || '',
                subAgents: (agentRule.subAgents || []).map(sa => {
                    const subAgentProfile = allAgents.find(a => a.name === sa.name || a.id === sa.id);
                    return { ...sa, id: subAgentProfile?.id || sa.id || `new_sa_${Date.now()}`, leadSource: sa.leadSource || 'our_lead' };
                }),
            };
        });
    } else {
        const superAgent = allAgents.find(a => a.userId === user.uid);
        if (superAgent) {
            finalAgents = [{
                id: superAgent.id,
                name: superAgent.name,
                userId: superAgent.userId,
                sharePercentage: 100,
                status: 'pending_release',
                subAgents: [],
            }];
        }
    }
    
    form.reset({
        type: effectiveCommission?.type || "percentage",
        value: effectiveCommission?.value || undefined,
        perSqFtAreaType: effectiveCommission?.perSqFtAreaType || undefined,
        deduction: effectiveCommission?.deduction || null,
        agents: finalAgents,
    });
    
  }, [isOpen, booking, projects, form, user, allAgents]);


  const watchedAgents = form.watch('agents') || [];
  const totalShare = watchedAgents.reduce((acc, agent) => acc + (agent.sharePercentage || 0), 0);
  const commissionType = form.watch('type');
  const selectedAreaType = form.watch('perSqFtAreaType');

  const areaValueMessage = useMemo(() => {
    if (commissionType === 'perSqFt' && selectedAreaType) {
        const value = booking.unitInfo[selectedAreaType];
        if (value) {
            const parsed = parseArea(value);
            return `Current Value: ${parsed > 0 ? value : 'Not set'}`;
        }
        return "The selected area is not set for this unit. Please edit the booking to add it.";
    }
    return null;
  }, [commissionType, selectedAreaType, booking.unitInfo]);


  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setIsSubmitting(true);
    
    const newCommissionData: Commission = {
        type: values.type,
        value: values.value,
        payableOn: 'booking',
        deduction: values.deduction,
        agents: values.agents.map(formAgent => {
            const existingAgentData = booking.commission?.agents.find(a => a.id === formAgent.id);
            const newSubAgents = (formAgent.subAgents || []).map(formSubAgent => {
                const existingSubAgentData = existingAgentData?.subAgents?.find(sa => sa.id === formSubAgent.id);
                return {
                    id: formSubAgent.id,
                    name: formSubAgent.name,
                    leadSource: formSubAgent.leadSource,
                    overrideRule: formSubAgent.overrideRule,
                    payouts: existingSubAgentData?.payouts || [],
                };
            });

            return {
                id: formAgent.id,
                name: formAgent.name,
                userId: formAgent.userId!,
                sharePercentage: formAgent.sharePercentage,
                buyerPassbackAmount: formAgent.buyerPassbackAmount,
                buyerPassbackPaid: existingAgentData?.buyerPassbackPaid || false,
                status: existingAgentData?.status || 'pending_release',
                paymentDate: existingAgentData?.paymentDate,
                commissionReceived: existingAgentData?.commissionReceived || 0,
                subAgents: newSubAgents,
            };
        })
    };

    if (values.type === 'perSqFt') {
        newCommissionData.perSqFtAreaType = values.perSqFtAreaType;
    }
    
    await updateCommission(booking.id, newCommissionData);

    toast({
      title: "Commission Setup Saved",
      description: `Commission details for this booking have been updated.`,
    });

    setIsSubmitting(false);
    onOpenChange(false);
  };
  
  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="md:max-w-2xl md:mx-auto">
            <SheetHeader>
                <SheetTitle>Setup Commission</SheetTitle>
                <SheetDescription>
                    Define the commission structure for this specific booking.
                </SheetDescription>
            </SheetHeader>
            <div className="py-4 max-h-[70vh] overflow-y-auto px-1">
                {!user ? (
                    <div className="flex items-center justify-center h-48">
                        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                ) : (
                <FormProvider {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    
                    <FormField
                      control={form.control}
                      name="type"
                      render={({ field }) => (
                        <FormItem className="space-y-3">
                          <FormLabel>Brokerage Type</FormLabel>
                          <FormControl>
                            <RadioGroup
                              onValueChange={field.onChange}
                              value={field.value}
                              className="flex flex-col md:flex-row md:space-x-4 space-y-2 md:space-y-0"
                            >
                              <FormItem className="flex items-center space-x-2 space-y-0">
                                <FormControl><RadioGroupItem value="percentage" /></FormControl>
                                <FormLabel className="font-normal">% of Basic Sales Price</FormLabel>
                              </FormItem>
                              <FormItem className="flex items-center space-x-2 space-y-0">
                                <FormControl><RadioGroupItem value="fixed" /></FormControl>
                                <FormLabel className="font-normal">Fixed Amount (₹)</FormLabel>
                              </FormItem>
                              <FormItem className="flex items-center space-x-2 space-y-0">
                                <FormControl><RadioGroupItem value="perSqFt" /></FormControl>
                                <FormLabel className="font-normal">₹ per sq. ft.</FormLabel>
                              </FormItem>
                            </RadioGroup>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    {commissionType === 'perSqFt' && (
                        <div className="space-y-4">
                            <FormField
                                control={form.control}
                                name="perSqFtAreaType"
                                render={({ field }) => (
                                    <FormItem className="space-y-3 p-4 border rounded-lg bg-muted/50">
                                    <FormLabel>Area for Calculation</FormLabel>
                                    <FormControl>
                                        <RadioGroup
                                        onValueChange={field.onChange}
                                        value={field.value}
                                        className="flex flex-col md:flex-row md:space-x-4 space-y-2 md:space-y-0"
                                        >
                                        {(Object.keys(areaTypeLabels) as CommissionAreaType[]).map(areaType => (
                                            <FormItem key={areaType} className="flex items-center space-x-2 space-y-0">
                                                <FormControl><RadioGroupItem value={areaType} /></FormControl>
                                                <FormLabel className="font-normal">{areaTypeLabels[areaType]}</FormLabel>
                                            </FormItem>
                                        ))}
                                        </RadioGroup>
                                    </FormControl>
                                    <FormMessage />
                                    </FormItem>
                                )}
                            />
                            {areaValueMessage && (
                                <div className="text-xs p-2 rounded-md bg-blue-50 text-blue-800 border border-blue-200 flex items-center gap-2">
                                    <Info className="h-4 w-4 flex-shrink-0" />
                                    <p>{areaValueMessage}</p>
                                </div>
                            )}
                        </div>
                    )}

                    <FormField
                        control={form.control}
                        name="value"
                        render={({ field }) => (
                        <FormItem>
                            <FormLabel>
                                {commissionType === 'percentage' ? 'Commission Rate (%)' 
                                : commissionType === 'fixed' ? 'Commission Amount (₹)'
                                : 'Rate per sq. ft. (₹)'}
                            </FormLabel>
                            <FormControl>
                                <Input type="number" placeholder={
                                    commissionType === 'percentage' ? "e.g. 2.5" 
                                    : commissionType === 'fixed' ? "e.g. 50000"
                                    : "e.g. 100"
                                } {...field} value={field.value ?? ''} onChange={e => field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                        )}
                    />
                    
                    <Separator/>
                    <DeductionSection booking={booking} />
                    <Separator/>

                    <div>
                        <FormLabel>Agent Splits</FormLabel>
                        <div className="space-y-4 mt-2">
                        {fields.map((fieldData, index) => {
                            const isSuperAgent = fieldData.userId === user?.uid;
                            return (
                                <AgentSplitForm
                                    key={fieldData.id}
                                    agentIndex={index}
                                    control={form.control}
                                    removeAgent={remove}
                                    isSuperAgent={isSuperAgent}
                                    isLastAgent={fields.length <= 1}
                                    allAgents={allAgents}
                                    booking={booking}
                                />
                            )
                        })}
                         <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="mt-4"
                            onClick={() => append({ id: `new_${Date.now()}`, name: "", sharePercentage: 0, userId: "", subAgents: [] })}
                          >
                            <PlusCircle />
                            Add Agent
                          </Button>
                        </div>

                         <div className="mt-4 p-3 rounded-md bg-muted font-medium flex justify-between items-center">
                            <span>Total Share:</span>
                            <span className={totalShare !== 100 ? 'text-destructive' : 'text-green-600'}>
                                {totalShare.toFixed(2)}%
                            </span>
                        </div>
                        {form.formState.errors.agents && (
                             <p className="text-sm font-medium text-destructive flex items-center gap-2 mt-2">
                                <AlertTriangle className="h-4 w-4"/>
                                {form.formState.errors.agents.message || (form.formState.errors.agents as any).root?.message}
                             </p>
                        )}
                    </div>
                    
                    <SheetFooter className="pt-4">
                        <SheetClose asChild>
                            <Button type="button" variant="ghost">Cancel</Button>
                        </SheetClose>
                        <Button type="submit" disabled={isSubmitting}>
                            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Save Commission Setup
                        </Button>
                    </SheetFooter>
                </form>
                </FormProvider>
                )}
            </div>
        </SheetContent>
    </Sheet>
  );
}

function DeductionSection({ booking }: { booking: Booking }) {
    const { control, watch, setValue } = useFormContext<z.infer<typeof formSchema>>();
    
    const deduction = watch("deduction");
    const deductionType = watch("deduction.type");
    const selectedAreaType = watch("deduction.perSqFtAreaType");
    const commissionValue = watch('value') || 0;
    const commissionType = watch('type');

    const areaValueMessage = useMemo(() => {
        if (deductionType === 'perSqFt' && selectedAreaType) {
            const value = booking.unitInfo[selectedAreaType];
            if (value) {
                const parsed = parseArea(value);
                return `Current Value: ${parsed > 0 ? value : 'Not set'}`;
            }
            return "This area is not set for the unit.";
        }
        return null;
    }, [deductionType, selectedAreaType, booking.unitInfo]);
    
    const { grossCommission, deductionAmount, netCommission } = useMemo(() => {
        const unitValue = booking.financials.netBasicCost || 0;
        let gross = 0;
        if (commissionType === 'percentage') {
            gross = (unitValue * commissionValue) / 100;
        } else if (commissionType === 'fixed') {
            gross = commissionValue;
        } else if (commissionType === 'perSqFt' && watch('perSqFtAreaType')) {
            const area = parseArea(booking.unitInfo[watch('perSqFtAreaType')!]);
            if (area > 0) gross = area * commissionValue;
        }

        let deductionAmt = 0;
        if (deduction?.value && deduction.value > 0) {
            if (deduction.type === 'fixed') {
                deductionAmt = deduction.value;
            } else if (deduction.type === 'percentage') {
                deductionAmt = (gross * deduction.value) / 100;
            } else if (deduction.type === 'perSqFt' && deduction.perSqFtAreaType) {
                const area = parseArea(booking.unitInfo[deduction.perSqFtAreaType]);
                if (area > 0) deductionAmt = area * deduction.value;
            }
        }
        
        return {
            grossCommission: gross,
            deductionAmount: deductionAmt,
            netCommission: gross - deductionAmt
        };

    }, [booking.financials, booking.unitInfo, commissionType, commissionValue, deduction, watch]);

    return (
        <Card className="bg-background/50">
            <CardHeader className="p-4">
                <h4 className="font-semibold">Developer Deductions (Optional)</h4>
                <p className="text-sm text-muted-foreground">Record any deductions from the total commission by the developer.</p>
            </CardHeader>
            <CardContent className="p-4 pt-0">
                {!deduction ? (
                    <Button type="button" variant="secondary" onClick={() => setValue("deduction", { type: 'fixed', value: 0 })}>
                        <MinusCircle className="mr-2 h-4 w-4" /> Add Deduction
                    </Button>
                ) : (
                    <div className="rounded-lg border p-4 space-y-4 relative bg-background">
                        <Button variant="ghost" size="icon" className="absolute top-2 right-2 h-6 w-6 text-muted-foreground" onClick={() => setValue("deduction", null)}>
                            <X className="h-4 w-4" />
                        </Button>
                        <FormField
                            control={control}
                            name="deduction.type"
                            render={({ field }) => (
                                <FormItem className="space-y-3">
                                    <FormLabel>Deduction Type</FormLabel>
                                    <FormControl>
                                        <RadioGroup onValueChange={field.onChange} value={field.value} className="flex flex-wrap gap-x-4 gap-y-2">
                                            <FormItem className="flex items-center space-x-2 space-y-0"><FormControl><RadioGroupItem value="fixed" /></FormControl><FormLabel className="font-normal text-xs">Fixed Amount (₹)</FormLabel></FormItem>
                                            <FormItem className="flex items-center space-x-2 space-y-0"><FormControl><RadioGroupItem value="percentage" /></FormControl><FormLabel className="font-normal text-xs">% of Gross Commission</FormLabel></FormItem>
                                            <FormItem className="flex items-center space-x-2 space-y-0"><FormControl><RadioGroupItem value="perSqFt" /></FormControl><FormLabel className="font-normal text-xs">₹ per sq. ft.</FormLabel></FormItem>
                                        </RadioGroup>
                                    </FormControl>
                                </FormItem>
                            )}
                        />
                        {deductionType === 'perSqFt' && (
                            <div className="space-y-2">
                                <FormField
                                    control={control}
                                    name="deduction.perSqFtAreaType"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-xs">Area for Calculation</FormLabel>
                                            <Select onValueChange={field.onChange} value={field.value}>
                                                <FormControl><SelectTrigger className="h-9"><SelectValue /></SelectTrigger></FormControl>
                                                <SelectContent>
                                                    {(Object.keys(areaTypeLabels) as CommissionAreaType[]).map(areaType => (
                                                        <SelectItem key={areaType} value={areaType}>{areaTypeLabels[areaType]}</SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <FormMessage/>
                                        </FormItem>
                                    )}
                                />
                                {areaValueMessage && (
                                    <div className="text-xs p-2 rounded-md bg-blue-50 text-blue-800 border border-blue-200 flex items-center gap-2">
                                        <Info className="h-4 w-4 flex-shrink-0" />
                                        <p>{areaValueMessage}</p>
                                    </div>
                                )}
                            </div>
                        )}
                        <FormField
                            control={control}
                            name="deduction.value"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Deduction Value</FormLabel>
                                    <FormControl><Input type="number" {...field} className="h-9" value={field.value ?? ''} onChange={e => field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} /></FormControl>
                                    <FormMessage/>
                                </FormItem>
                            )}
                        />
                    </div>
                )}
                {grossCommission > 0 && (
                    <div className="mt-4 p-3 rounded-lg border bg-muted/50 text-sm space-y-1 font-medium">
                        <div className="flex justify-between"><span>Gross Commission</span> <span>₹{grossCommission.toLocaleString()}</span></div>
                        <div className="flex justify-between text-destructive"><span>Deduction</span> <span>- ₹{deductionAmount.toLocaleString()}</span></div>
                        <Separator className="my-1"/>
                        <div className="flex justify-between font-bold text-primary"><span>Net Commission to Split</span> <span>₹{netCommission.toLocaleString()}</span></div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

function AgentSplitForm({ agentIndex, control, removeAgent, isSuperAgent, isLastAgent, allAgents, booking }: {
  agentIndex: number,
  control: any,
  removeAgent: (index: number) => void,
  isSuperAgent: boolean,
  isLastAgent: boolean,
  allAgents: Agent[],
  booking: Booking
}) {
    const { user } = useAuth();
    const { projects } = useBookings();
    const { fields: subAgentFields, append: appendSubAgent, remove: removeSubAgent } = useFieldArray({
        control,
        name: `agents.${agentIndex}.subAgents`
    });
    
    const { setValue, watch } = useFormContext<z.infer<typeof formSchema>>();
    const agentId = watch(`agents.${agentIndex}.id`);
    
    const availableSubAgents = useMemo(() => {
        return allAgents.filter(agent => agent.userId !== user?.uid);
    }, [allAgents, user]);

    return (
        <Card className="bg-background/70 p-4 space-y-4">
            <div className="flex justify-between items-start">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-grow">
                     <FormField
                        control={control}
                        name={`agents.${agentIndex}.id`}
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Agent Name</FormLabel>
                                <Select onValueChange={(selectedAgentId) => {
                                        const selectedAgent = allAgents.find(a => a.id === selectedAgentId);
                                        if (selectedAgent) {
                                            field.onChange(selectedAgentId);
                                            setValue(`agents.${agentIndex}.name`, selectedAgent.name, { shouldValidate: true });
                                            setValue(`agents.${agentIndex}.userId`, selectedAgent.userId);
                                        }
                                    }} value={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select an agent" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            {allAgents.map(agent => (
                                                <SelectItem key={agent.id} value={agent.id}>{agent.name}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    {/* Hidden fields to store name and userId */}
                    <FormField control={control} name={`agents.${agentIndex}.name`} render={({ field }) => <Input {...field} type="hidden" />} />
                    <FormField control={control} name={`agents.${agentIndex}.userId`} render={({ field }) => <Input {...field} type="hidden" />} />

                    <FormField
                        control={control}
                        name={`agents.${agentIndex}.sharePercentage`}
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Share (%)</FormLabel>
                                <FormControl>
                                    <Input type="number" placeholder="e.g. 50" {...field} value={field.value ?? ''} onChange={e => field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                     <FormField
                        control={control}
                        name={`agents.${agentIndex}.buyerPassbackAmount`}
                        render={({ field }) => (
                            <FormItem className="col-span-1 sm:col-span-2">
                                <FormLabel>Buyer Passback (₹)</FormLabel>
                                <FormControl>
                                    <Input type="number" placeholder="e.g. 50000" {...field} value={field.value ?? ''} onChange={e => field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </div>
                 <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-destructive hover:text-destructive flex-shrink-0 ml-2"
                    onClick={() => removeAgent(agentIndex)}
                    disabled={isLastAgent}
                    >
                    <Trash2 className="h-4 w-4" />
                </Button>
            </div>

            <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <FormLabel>Sub-Agent Details</FormLabel>
                    <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                        appendSubAgent({ 
                            id: '',
                            name: '',
                            leadSource: 'our_lead',
                        });
                    }}
                    >
                    <UserPlus className="mr-2 h-4 w-4" /> Add Sub-Agent
                    </Button>
                </div>
                {subAgentFields.map((subAgentField, subAgentIndex) => {
                    const tempCommissionData = { ...booking.commission, agents: watch('agents'), deduction: watch('deduction') };
                    const commissionCalcResult = calculateBookingCommission({ ...booking, commission: tempCommissionData }, projects, allAgents);
                    const agentCalc = commissionCalcResult?.agents.find(a => a.id === agentId);
                    const subAgentCalc = agentCalc?.subAgents?.find(sa => sa.id === watch(`agents.${agentIndex}.subAgents.${subAgentIndex}.id`));

                    return (
                        <Card key={subAgentField.id} className="bg-background/70 relative">
                            <CardContent className="p-4 space-y-4">
                                <Button variant="ghost" size="icon" className="absolute top-1 right-1 h-6 w-6" onClick={() => removeSubAgent(subAgentIndex)}>
                                    <X className="h-4 w-4 text-destructive" />
                                </Button>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <FormField
                                        control={control}
                                        name={`agents.${agentIndex}.subAgents.${subAgentIndex}.id`}
                                        render={({ field }) => (
                                            <FormItem className="flex-grow">
                                                <FormLabel>Sub-Agent Name</FormLabel>
                                                <Select onValueChange={(agentId) => {
                                                    const selectedAgent = availableSubAgents.find(a => a.id === agentId);
                                                    if (selectedAgent) {
                                                        field.onChange(agentId);
                                                        setValue(`agents.${agentIndex}.subAgents.${subAgentIndex}.name`, selectedAgent.name, { shouldValidate: true });
                                                    }
                                                }} value={field.value}>
                                                    <FormControl>
                                                        <SelectTrigger>
                                                            <SelectValue placeholder="Select a sub-agent" />
                                                        </SelectTrigger>
                                                    </FormControl>
                                                    <SelectContent>
                                                        {availableSubAgents.map(agent => (
                                                            <SelectItem key={agent.id} value={agent.id}>{agent.name}</SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={control}
                                        name={`agents.${agentIndex}.subAgents.${subAgentIndex}.leadSource`}
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Lead Source</FormLabel>
                                                <Select onValueChange={field.onChange} value={field.value}>
                                                    <FormControl>
                                                        <SelectTrigger>
                                                            <SelectValue placeholder="Select lead source" />
                                                        </SelectTrigger>
                                                    </FormControl>
                                                    <SelectContent>
                                                        <SelectItem value="our_lead">Company / Our Lead</SelectItem>
                                                        <SelectItem value="their_lead">Sub-Agent's Lead</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>
                                
                                {subAgentCalc && (
                                <div className="p-3 rounded-md border bg-muted/50 text-sm space-y-2">
                                     {subAgentCalc?.hurdleDetails?.found && (
                                         <div className="flex justify-between items-center text-xs">
                                             <span className="text-muted-foreground flex items-center gap-1.5"><CircleDot className="h-3 w-3"/> Hurdle Status</span>
                                             <span className={cn('font-medium', subAgentCalc.hurdleDetails.met ? 'text-green-600' : 'text-destructive')}>
                                                {subAgentCalc.hurdleDetails.met ? `Met (> ₹${subAgentCalc.hurdleDetails.required.toLocaleString()})` : `Not Met (Needs > ₹${subAgentCalc.hurdleDetails.required.toLocaleString()})`}
                                             </span>
                                        </div>
                                     )}
                                     <div className="flex justify-between items-center">
                                        <span className="text-muted-foreground">Applied Rule</span>
                                        <span className="font-medium text-primary text-right">{subAgentCalc?.appliedRule || "N/A"}</span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-muted-foreground">Default Payout</span>
                                        <span className="font-medium">₹{subAgentCalc?.payableAmount.toLocaleString() ?? '0'}</span>
                                    </div>
                                </div>
                                )}
                                
                                <FormField
                                    control={control}
                                    name={`agents.${agentIndex}.subAgents.${subAgentIndex}.overrideRule`}
                                    render={({ field }) => (
                                         !field.value ? (
                                             <Button type="button" variant="link" size="sm" className="p-0 h-auto" onClick={() => field.onChange({ type: 'fixed', value: 0})}>
                                                Set manual override
                                            </Button>
                                         ) : (
                                            <SubAgentOverrideForm
                                                control={control}
                                                agentIndex={agentIndex}
                                                subAgentIndex={subAgentIndex}
                                                onRemove={() => field.onChange(null)}
                                            />
                                         )
                                    )}
                                />
                            </CardContent>
                        </Card>
                    )
                })}
            </div>
        </Card>
    );
}
