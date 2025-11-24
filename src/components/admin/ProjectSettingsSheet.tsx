

"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useForm, useFieldArray, Control, UseFormSetValue, FormProvider, useFormContext } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useBookings } from "@/context/BookingContext";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Project, Commission, CommissionAreaType, CommissionReleaseRules, CommissionReleaseCondition, SubAgent, Agent } from "@/lib/types";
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
import { Loader2, PlusCircle, Trash2, AlertTriangle, UserPlus, X, RefreshCw, FileUp, Star, GripVertical, Save } from "lucide-react";
import { Separator } from "../ui/separator";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "../ui/switch";
import { Card, CardContent } from "../ui/card";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Check, ChevronsUpDown } from "lucide-react"
import { cn } from "@/lib/utils"

const subAgentSchema = z.object({
    id: z.string(),
    name: z.string().min(1, "Sub-agent name is required."),
    commissionType: z.enum(["percentage", "fixed", "perSqFt"]),
    commissionValue: z.coerce.number().positive("Value must be > 0"),
    perSqFtAreaType: z.enum(["superBuiltUpArea", "builtUpArea", "carpetArea"]).optional(),
}).superRefine((data, ctx) => {
    if (data.commissionType === 'perSqFt' && !data.perSqFtAreaType) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["perSqFtAreaType"],
            message: "Area type is required for per sq. ft. calculation.",
        });
    }
});


const agentSplitSchema = z.object({
  id: z.string(),
  userId: z.string().optional(),
  name: z.string().min(1, "Agent name is required."),
  sharePercentage: z.coerce.number().min(0.1, "Share % must be > 0.").max(100),
  subAgents: z.array(subAgentSchema).optional(),
});

const commissionSchema = z.object({
  type: z.enum(["percentage", "fixed", "perSqFt"]),
  value: z.coerce.number().positive("Value must be a positive number.").optional().nullable(),
  perSqFtAreaType: z.enum(["superBuiltUpArea", "builtUpArea", "carpetArea"]).optional(),
  agents: z.array(agentSplitSchema).min(1, "At least one agent is required."),
}).superRefine((data, ctx) => {
    // Only validate commission rules if a commission value has been entered.
    if (!data.value) {
        return;
    }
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

const releaseConditionSchema = z.object({
    type: z.enum(['milestone_completed', 'payment_received_percent'], { required_error: "Condition type is required." }),
    value: z.any().refine(val => val !== undefined && val !== null && val !== '', { message: "Value is required." }),
});

const formSchema = z.object({
    lockInPeriodMonths: z.coerce.number().min(0, "Lock-in period must be 0 or more.").optional(),
    commission: commissionSchema.optional(),
    commissionReleaseRules: z.object({
        type: z.enum(['all', 'any']),
        conditions: z.array(releaseConditionSchema),
    }).optional(),
}).superRefine((data, ctx) => {
    if (data.commissionReleaseRules?.conditions) {
        data.commissionReleaseRules.conditions.forEach((condition, index) => {
            if (condition.type === 'payment_received_percent') {
                const numValue = Number(condition.value);
                if (isNaN(numValue) || numValue <= 0 || numValue > 100) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        path: [`commissionReleaseRules.conditions.${index}.value`],
                        message: "Percentage must be between 1 and 100.",
                    });
                }
            } else if (condition.type === 'milestone_completed') {
                if (!condition.value || typeof condition.value !== 'string') {
                     ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        path: [`commissionReleaseRules.conditions.${index}.value`],
                        message: "Please select a milestone.",
                    });
                }
            }
        });
    }
});

interface ProjectSettingsSheetProps {
  project: Project | null;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

const areaTypeLabels: Record<CommissionAreaType, string> = {
    superBuiltUpArea: 'Super Built-up Area',
    builtUpArea: 'Built-up Area',
    carpetArea: 'Carpet Area'
};

export function ProjectSettingsSheet({ project, isOpen, onOpenChange }: ProjectSettingsSheetProps) {
  const { updateProjectDefaults, getMilestonesByProject, applyProjectDefaultsToExistingBookings, agents: allAgents } = useBookings();
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [projectMilestoneNames, setProjectMilestoneNames] = useState<string[]>([]);
  
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      lockInPeriodMonths: 0,
      commissionReleaseRules: {
          type: 'all',
          conditions: [],
      },
    }
  });
  
  const { fields: agentFields, append: appendAgent, remove: removeAgent } = useFieldArray({
    control: form.control,
    name: "commission.agents",
  });
  
  const { fields: conditionFields, append: appendCondition, remove: removeCondition, update: updateCondition } = useFieldArray({
      control: form.control,
      name: "commissionReleaseRules.conditions",
  });

  useEffect(() => {
    if (!isOpen) {
        form.reset(); // Clear form on close
        return;
    }
    if (!project || !user || allAgents.length === 0) return;

    const defaultCommission = project.defaultCommission;
    let agents = [];

    if (defaultCommission?.agents?.length) {
        agents = defaultCommission.agents.map(a => ({ 
            ...a, 
            id: allAgents.find(agent => agent.name === a.name)?.id || a.id,
            userId: allAgents.find(agent => agent.name === a.name)?.userId || a.userId
        }));
    } else {
        const superAgent = allAgents.find(a => a.userId === user.uid);
        if (superAgent) {
            agents.push({
                id: superAgent.id,
                name: superAgent.name,
                userId: superAgent.userId,
                sharePercentage: 100,
            });
        }
    }

    form.reset({
        lockInPeriodMonths: project.lockInPeriodMonths || 0,
        commission: {
            type: defaultCommission?.type || "percentage",
            value: defaultCommission?.value || undefined,
            perSqFtAreaType: defaultCommission?.perSqFtAreaType || undefined,
            agents: agents,
        },
        commissionReleaseRules: {
            type: project.commissionReleaseRules?.type || 'all',
            conditions: (project.commissionReleaseRules?.conditions || []).map(c => ({
                type: c.type,
                value: c.value
            })),
        },
    });

    setProjectMilestoneNames(getMilestonesByProject(project.name));

}, [isOpen, project, form, getMilestonesByProject, user, allAgents]);


  const commissionData = form.watch('commission');
  const totalShare = (commissionData?.agents || []).reduce((acc, agent) => acc + (agent.sharePercentage || 0), 0);
  const commissionType = commissionData?.type;

  const handleApplyToExisting = async () => {
    if (!project) return;
    setIsApplying(true);
    try {
        await applyProjectDefaultsToExistingBookings(project.id);
        toast({
            title: "Defaults Applied!",
            description: `Rules for '${project.name}' have been applied to all its existing bookings.`,
        });
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        toast({ title: "Failed to Apply", description: errorMessage, variant: "destructive" });
    } finally {
        setIsApplying(false);
    }
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!project || !user) return;
    setIsSubmitting(true);

    const commissionValue = values.commission?.value;
    let commissionDataToSave: Commission | undefined;
    
    // Only define commission object if there's a valid value.
    if (commissionValue && commissionValue > 0 && values.commission) {
        commissionDataToSave = {
            type: values.commission.type,
            value: commissionValue,
            payableOn: 'booking', 
            agents: values.commission.agents.map(a => ({
                id: a.id,
                name: a.name,
                userId: a.userId!,
                sharePercentage: a.sharePercentage,
                status: 'pending_release',
                subAgents: (a.subAgents || []).map(sa => ({ ...sa, status: 'pending_release' }))
            }))
        };
        // Only include perSqFtAreaType if the type is perSqFt
        if (values.commission.type === 'perSqFt') {
            commissionDataToSave.perSqFtAreaType = values.commission.perSqFtAreaType;
        } else {
            // Explicitly remove perSqFtAreaType if not needed, to prevent 'undefined' issues
            delete commissionDataToSave.perSqFtAreaType;
        }
    } else {
        commissionDataToSave = undefined; // Ensure it's explicitly undefined if no value
    }
    
    try {
        await updateProjectDefaults(project.id, project.name, {
            lockInPeriodMonths: values.lockInPeriodMonths,
            defaultCommission: commissionDataToSave,
            commissionReleaseRules: values.commissionReleaseRules,
        });
        toast({
            title: "Project Settings Saved",
            description: `Defaults for '${project.name}' have been updated.`,
        });
        onOpenChange(false);
    } catch(error) {
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        toast({ title: "Save Failed", description: errorMessage, variant: "destructive" });
    } finally {
        setIsSubmitting(false);
    }
  };

  const handleConditionTypeChange = (index: number, newType: 'milestone_completed' | 'payment_received_percent') => {
    updateCondition(index, { type: newType, value: newType === 'payment_received_percent' ? '' : undefined });
  };


  if (!project) return null;

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="md:max-w-4xl md:mx-auto">
            <SheetHeader>
                <SheetTitle>Default Settings for {project.name}</SheetTitle>
                <SheetDescription>
                    Set defaults for lock-in periods, commissions, and payment plans for all new bookings in this project.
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
                        name="lockInPeriodMonths"
                        render={({ field }) => (
                        <FormItem>
                            <FormLabel>Default Lock-in Period (Months)</FormLabel>
                            <FormControl>
                                <Input type="number" placeholder="e.g. 12" {...field} value={field.value ?? ''} onChange={e => field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                        )}
                    />
                    
                    <Separator/>

                    <FormLabel className="text-lg">Default Commission Structure</FormLabel>
                    
                    <FormField
                      control={form.control}
                      name="commission.type"
                      render={({ field }) => (
                        <FormItem className="space-y-3">
                          <FormLabel>Brokerage Type</FormLabel>
                          <FormControl>
                            <RadioGroup
                              onValueChange={field.onChange}
                              defaultValue={field.value}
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
                         <FormField
                            control={form.control}
                            name="commission.perSqFtAreaType"
                            render={({ field }) => (
                                <FormItem className="space-y-3 p-4 border rounded-lg bg-muted/50">
                                <FormLabel>Area for Calculation</FormLabel>
                                <FormControl>
                                    <RadioGroup
                                    onValueChange={field.onChange}
                                    defaultValue={field.value}
                                    className="flex flex-col md:flex-row md:space-x-4 space-y-2 md:space-y-0"
                                    >
                                        <FormItem className="flex items-center space-x-2 space-y-0">
                                            <FormControl><RadioGroupItem value="superBuiltUpArea" /></FormControl>
                                            <FormLabel className="font-normal">Super Built-up Area</FormLabel>
                                        </FormItem>
                                        <FormItem className="flex items-center space-x-2 space-y-0">
                                            <FormControl><RadioGroupItem value="builtUpArea" /></FormControl>
                                            <FormLabel className="font-normal">Built-up Area</FormLabel>
                                        </FormItem>
                                         <FormItem className="flex items-center space-x-2 space-y-0">
                                            <FormControl><RadioGroupItem value="carpetArea" /></FormControl>
                                            <FormLabel className="font-normal">Carpet Area</FormLabel>
                                        </FormItem>
                                    </RadioGroup>
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                        />
                    )}

                    <FormField
                        control={form.control}
                        name="commission.value"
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

                    <div>
                        <FormLabel>Default Agent Splits</FormLabel>
                        <div className="space-y-4 mt-2">
                        {agentFields.map((field, index) => (
                          <AgentSplitForm 
                            key={field.id}
                            agentIndex={index}
                            control={form.control}
                            removeAgent={removeAgent}
                            isSuperAgent={field.userId === user?.uid}
                            isLastAgent={agentFields.length <= 1}
                            allAgents={allAgents}
                          />
                        ))}
                         <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="mt-4"
                            onClick={() => appendAgent({ id: `new_${Date.now()}`, name: "", sharePercentage: 0, userId: "" })}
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
                        {form.formState.errors.commission?.agents && (
                             <p className="text-sm font-medium text-destructive flex items-center gap-2 mt-2">
                                <AlertTriangle className="h-4 w-4"/>
                                {form.formState.errors.commission.agents.message || (form.formState.errors.commission.agents as any).root?.message}
                             </p>
                        )}
                    </div>

                    <Separator/>
                    <FormLabel className="text-lg">Commission Release Rules</FormLabel>
                    
                     <FormField
                        control={form.control}
                        name="commissionReleaseRules.type"
                        render={({ field }) => (
                          <FormItem className="space-y-3">
                            <FormLabel>Release when conditions are met:</FormLabel>
                            <FormControl>
                              <RadioGroup
                                onValueChange={field.onChange}
                                value={field.value}
                                className="flex space-x-4"
                              >
                                <FormItem className="flex items-center space-x-2 space-y-0">
                                  <FormControl><RadioGroupItem value="all" /></FormControl>
                                  <FormLabel className="font-normal">All</FormLabel>
                                </FormItem>
                                <FormItem className="flex items-center space-x-2 space-y-0">
                                  <FormControl><RadioGroupItem value="any" /></FormControl>
                                  <FormLabel className="font-normal">Any</FormLabel>
                                </FormItem>
                              </RadioGroup>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                       <div>
                        <div className="space-y-4 mt-2">
                            {conditionFields.map((field, index) => (
                            <div key={field.id} className="flex items-end gap-2 p-3 border rounded-lg bg-muted/50">
                                <FormField
                                    control={form.control}
                                    name={`commissionReleaseRules.conditions.${index}.type`}
                                    render={({ field: typeField }) => (
                                        <FormItem className="w-1/3">
                                            <FormLabel>Condition Type</FormLabel>
                                            <Select onValueChange={(value) => handleConditionTypeChange(index, value as 'milestone_completed' | 'payment_received_percent')} value={typeField.value}>
                                                <FormControl><SelectTrigger><SelectValue/></SelectTrigger></FormControl>
                                                <SelectContent>
                                                    <SelectItem value="milestone_completed">Milestone Complete</SelectItem>
                                                    <SelectItem value="payment_received_percent">Payment Received %</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </FormItem>
                                    )}
                                />
                                {form.watch(`commissionReleaseRules.conditions.${index}.type`) === 'milestone_completed' ? (
                                    <FormField
                                        control={form.control}
                                        name={`commissionReleaseRules.conditions.${index}.value`}
                                        render={({ field }) => (
                                            <FormItem className="flex-grow">
                                                <FormLabel>Milestone</FormLabel>
                                                <Select onValueChange={field.onChange} value={field.value ?? ''}>
                                                    <FormControl><SelectTrigger><SelectValue placeholder="Select milestone" /></SelectTrigger></FormControl>
                                                    <SelectContent>
                                                        {projectMilestoneNames.map(name => <SelectItem key={name} value={name}>{name}</SelectItem>)}
                                                    </SelectContent>
                                                </Select>
                                                <FormMessage/>
                                            </FormItem>
                                        )}
                                    />
                                ) : (
                                    <FormField
                                        control={form.control}
                                        name={`commissionReleaseRules.conditions.${index}.value`}
                                        render={({ field }) => (
                                             <FormItem className="flex-grow">
                                                <FormLabel>Payment %</FormLabel>
                                                <FormControl><Input type="number" placeholder="e.g. 20" {...field} value={field.value ?? ''} onChange={e => field.onChange(e.target.valueAsNumber || '')} /></FormControl>
                                                <FormMessage/>
                                             </FormItem>
                                        )}
                                    />
                                )}
                                 <Button type="button" variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => removeCondition(index)}>
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </div>
                            ))}
                            <Button type="button" variant="outline" size="sm" onClick={() => appendCondition({ type: 'payment_received_percent', value: '' })}>
                                <PlusCircle className="mr-2 h-4 w-4"/> Add Condition
                            </Button>
                        </div>
                       </div>
                    
                    <SheetFooter className="pt-4 flex flex-col-reverse sm:flex-row sm:justify-between w-full">
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={handleApplyToExisting}
                            disabled={isApplying || isSubmitting}
                        >
                            {isApplying && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                             <RefreshCw className="mr-2 h-4 w-4" />
                            Apply to Existing
                        </Button>
                        <div className="flex justify-end gap-2">
                            <SheetClose asChild>
                                <Button type="button" variant="ghost">Cancel</Button>
                            </SheetClose>
                            <Button type="submit" disabled={isSubmitting || isApplying}>
                                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Save Defaults
                            </Button>
                        </div>
                    </SheetFooter>
                </form>
                </FormProvider>
                )}
            </div>
        </SheetContent>
    </Sheet>
  );
}

function AgentSplitForm({ agentIndex, control, removeAgent, isSuperAgent, isLastAgent, allAgents }: {
  agentIndex: number,
  control: any,
  removeAgent: (index: number) => void,
  isSuperAgent: boolean,
  isLastAgent: boolean,
  allAgents: Agent[]
}) {
    const { user } = useAuth();
    const { fields: subAgentFields, append: appendSubAgent, remove: removeSubAgent } = useFieldArray({
        control,
        name: `commission.agents.${agentIndex}.subAgents`
    });
    
    const { setValue, watch } = useFormContext();
    
    const availableSubAgents = useMemo(() => {
        // Exclude the current super-agent (user) from being selected as a sub-agent
        return allAgents.filter(agent => agent.userId !== user?.uid);
    }, [allAgents, user]);

    return (
        <Card className="bg-background/70 p-4 space-y-4">
            <div className="flex justify-between items-start">
                <div className="grid grid-cols-2 gap-4 flex-grow">
                     <FormField
                        control={control}
                        name={`commission.agents.${agentIndex}.id`}
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Agent Name</FormLabel>
                                <Select onValueChange={(agentId) => {
                                        const selectedAgent = allAgents.find(a => a.id === agentId);
                                        if (selectedAgent) {
                                            field.onChange(agentId);
                                            setValue(`commission.agents.${agentIndex}.name`, selectedAgent.name);
                                            setValue(`commission.agents.${agentIndex}.userId`, selectedAgent.userId);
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
                    <FormField control={control} name={`commission.agents.${agentIndex}.name`} render={({ field }) => <Input {...field} type="hidden" />} />
                    <FormField control={control} name={`commission.agents.${agentIndex}.userId`} render={({ field }) => <Input {...field} type="hidden" />} />

                    <FormField
                        control={control}
                        name={`commission.agents.${agentIndex}.sharePercentage`}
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
                            commissionType: 'percentage', 
                            commissionValue: 10,
                        });
                    }}
                    >
                    <UserPlus className="mr-2 h-4 w-4" /> Add Sub-Agent
                    </Button>
                </div>
                {subAgentFields.map((subAgentField, subAgentIndex) => {
                    const commissionType = watch(`commission.agents.${agentIndex}.subAgents.${subAgentIndex}.commissionType`);
                    return (
                        <Card key={subAgentField.id} className="bg-background/70 relative">
                            <CardContent className="p-4 space-y-4">
                                <Button variant="ghost" size="icon" className="absolute top-2 right-2 h-6 w-6" onClick={() => removeSubAgent(subAgentIndex)}>
                                    <X className="h-4 w-4 text-destructive" />
                                </Button>
                                <FormField
                                    control={control}
                                    name={`commission.agents.${agentIndex}.subAgents.${subAgentIndex}.id`}
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Sub-Agent Name</FormLabel>
                                            <Select onValueChange={(agentId) => {
                                                const selectedAgent = availableSubAgents.find(a => a.id === agentId);
                                                if (selectedAgent) {
                                                    field.onChange(agentId);
                                                    setValue(`commission.agents.${agentIndex}.subAgents.${subAgentIndex}.name`, selectedAgent.name, { shouldValidate: true });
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
                                    name={`commission.agents.${agentIndex}.subAgents.${subAgentIndex}.commissionType`}
                                    render={({ field }) => (
                                        <FormItem className="space-y-3">
                                        <FormLabel>Payout Type</FormLabel>
                                        <FormControl>
                                            <RadioGroup
                                            onValueChange={field.onChange}
                                            value={field.value}
                                            className="flex flex-wrap gap-x-4 gap-y-2"
                                            >
                                            <FormItem className="flex items-center space-x-2 space-y-0">
                                                <FormControl><RadioGroupItem value="percentage" /></FormControl>
                                                <FormLabel className="font-normal text-xs">% of Agent's Share</FormLabel>
                                            </FormItem>
                                            <FormItem className="flex items-center space-x-2 space-y-0">
                                                <FormControl><RadioGroupItem value="fixed" /></FormControl>
                                                <FormLabel className="font-normal text-xs">Fixed (₹)</FormLabel>
                                            </FormItem>
                                            <FormItem className="flex items-center space-x-2 space-y-0">
                                                <FormControl><RadioGroupItem value="perSqFt" /></FormControl>
                                                <FormLabel className="font-normal text-xs">₹ per sq. ft.</FormLabel>
                                            </FormItem>
                                            </RadioGroup>
                                        </FormControl>
                                        <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                {commissionType === 'perSqFt' && (
                                    <FormField
                                        control={control}
                                        name={`commission.agents.${agentIndex}.subAgents.${subAgentIndex}.perSqFtAreaType`}
                                        render={({ field }) => (
                                            <FormItem className="space-y-3 pt-2">
                                            <FormLabel>Area for Calculation</FormLabel>
                                            <FormControl>
                                                <RadioGroup
                                                onValueChange={field.onChange}
                                                value={field.value}
                                                className="flex flex-wrap gap-x-4 gap-y-2"
                                                >
                                                {(Object.keys(areaTypeLabels) as CommissionAreaType[]).map(areaType => (
                                                    <FormItem key={areaType} className="flex items-center space-x-2 space-y-0">
                                                        <FormControl><RadioGroupItem value={areaType} /></FormControl>
                                                        <FormLabel className="font-normal text-xs">{areaTypeLabels[areaType]}</FormLabel>
                                                    </FormItem>
                                                ))}
                                                </RadioGroup>
                                            </FormControl>
                                            <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                )}
                                <FormField
                                    control={control}
                                    name={`commission.agents.${agentIndex}.subAgents.${subAgentIndex}.commissionValue`}
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Payout Value</FormLabel>
                                            <FormControl><Input type="number" placeholder="e.g. 30 (for %) or 15000 (for fixed)" {...field} value={field.value ?? ''} onChange={e => field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} /></FormControl>
                                            <FormMessage />
                                        </FormItem>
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
