

"use client";

import React, { useState, useMemo, useEffect } from "react";
import type { Booking, Milestone, TaskType, Buyer, PaymentPlanTemplate } from "@/lib/types";
import { useBookings } from "@/context/BookingContext";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-is-mobile";

// UI Components
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Badge } from "@/components/ui/badge";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Textarea } from "../ui/textarea";

// Icons
import { Circle, CheckCircle2, FileText, TrendingUp, User, Mail, Loader2, Send, Search, ArrowUpDown, MoreHorizontal, ClipboardCopy, ListPlus, WandSparkles, Repeat, UserCheck } from "lucide-react";

// Utils
import { cn } from "@/lib/utils";
import { isToday, format, differenceInDays, startOfDay, isBefore, isValid, addDays } from "date-fns";
import { generateForm16BRequest } from "@/ai/flows/generateForm16BRequest";


// Helper functions
const getDueDateString = (date: Date | null, today: Date): string => {
    if (!date || !isValid(date)) return 'Unscheduled';
    const targetDate = startOfDay(date);
    if (targetDate.getTime() === today.getTime()) return 'Due today';
    const diff = differenceInDays(targetDate, today);
    if (diff < 0) return `Overdue by ${Math.abs(diff)} day${Math.abs(diff) > 1 ? 's' : ''}`;
    if (diff === 1) return 'Due tomorrow';
    return `Due in ${diff} days`;
}

const taskTypeIcons: Record<TaskType, React.ReactNode> = {
  Payment: <TrendingUp className="h-4 w-4" />,
  Document: <FileText className="h-4 w-4" />,
  Approval: <CheckCircle2 className="h-4 w-4" />,
  "Follow-up": <User className="h-4 w-4" />,
};

type MilestonePhase = 'Booking & Documentation' | 'Construction' | 'Handover & Possession';

const getMilestonePhase = (name: string): MilestonePhase => {
    const lowerName = name.toLowerCase();
    if (lowerName.includes('possession') || lowerName.includes('handover') || lowerName.includes('mutation') || lowerName.includes('sale deed') || lowerName.includes('occupancy certificate') || lowerName.includes('oc ') || lowerName.includes('occupation cert')) return 'Handover & Possession';
    if (lowerName.match(/(\d+)(st|nd|rd|th)?\s+floor/) || lowerName.includes('slab') || lowerName.includes('foundation') || lowerName.includes('structure')) return 'Construction';
    return 'Booking & Documentation';
};

const getStatus = (milestone: Milestone, today: Date): 'Completed' | 'Overdue' | 'Pending' => {
    if (milestone.completed) return 'Completed';
    if (milestone.date && isBefore(startOfDay(new Date(milestone.date)), today)) return 'Overdue';
    return 'Pending';
}

// Props
interface MilestoneChecklistProps {
  booking: Booking;
}

// Main Component
export function MilestoneChecklist({ booking }: MilestoneChecklistProps) {
  const isMobile = useIsMobile();
  const { toast } = useToast();
  const { getBuyerById, projects, updateMilestone: updateBookingMilestone, addMilestone, generateResaleTasks } = useBookings();
  const [letterContent, setLetterContent] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [buyer, setBuyer] = useState<Buyer | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [isAssigning, setIsAssigning] = useState(false);

  React.useEffect(() => {
    const fetchBuyer = async () => {
      if (booking.buyerId) {
        const fetchedBuyer = await getBuyerById(booking.buyerId);
        setBuyer(fetchedBuyer ?? null);
      }
    };
    fetchBuyer();
  }, [booking.buyerId, getBuyerById]);
  
  const availablePaymentPlans = useMemo(() => {
    const project = projects.find(p => p.name === booking.projectInfo.name);
    return project?.paymentPlanTemplates || [];
  }, [projects, booking.projectInfo.name]);
  
  if (isMobile === undefined) {
    return null;
  }

  const handleGenerateRequest = async (milestone: Milestone) => {
    if (!buyer) {
        toast({ title: "Buyer data not found.", variant: "destructive"});
        return;
    }

    const payment = milestone.linkedPaymentId ? booking.payments.find(p => p.id === milestone.linkedPaymentId) : null;
    if (!payment || !payment.grossAmount || !payment.tdsAmount) {
        toast({
            title: "Missing Data",
            description: "Cannot generate letter. Payment must have TDS details.",
            variant: "destructive",
        });
        return;
    }
    setIsGenerating(true);
    try {
        const result = await generateForm16BRequest({
            buyerName: buyer.fullName,
            buyerPan: buyer.pan || 'NOT PROVIDED',
            jointBuyerName: buyer.jointBuyer?.fullName,
            jointBuyerPan: buyer.jointBuyer?.pan,
            sellerName: "The Developer", 
            sellerPan: "ABCDE1234F",
            projectName: booking.projectInfo.name,
            unitNumber: booking.unitInfo.number,
            paymentDate: format(new Date(payment.date), "yyyy-MM-dd"),
            grossAmount: payment.grossAmount,
            tdsAmount: payment.tdsAmount,
        });
        
        if (!result.requestLetter) throw new Error("AI failed to generate letter.");
        setLetterContent(result.requestLetter);

    } catch (error) {
        toast({
            title: "Generation Failed",
            description: "Could not generate the request letter.",
            variant: "destructive",
        });
    } finally {
        setIsGenerating(false);
    }
  };

  const handleAssignPlan = async () => {
    if (!selectedPlanId) return;
    const selectedTemplate = availablePaymentPlans.find(p => p.id === selectedPlanId);
    if (!selectedTemplate) return;
    
    setIsAssigning(true);
    toast({ title: "Generating Milestones...", description: "Please wait while we create the schedule."});
    try {
        const newMilestones = selectedTemplate.stages.map((stage, index): Omit<Milestone, 'id'> => {
            let calculatedDate = null;
            const trigger = stage.trigger?.toLowerCase() ?? '';
            const name = stage.stage.toLowerCase();
            
            if (name.includes('on booking') && booking.bookingDate) {
                calculatedDate = new Date(booking.bookingDate);
            } else if (trigger.match(/within\s+(\d+)\s+days/i) && booking.bookingDate) {
                const days = parseInt(trigger.match(/within\s+(\d+)\s+days/i)![1], 10);
                calculatedDate = addDays(new Date(booking.bookingDate), days);
            }
            return {
                name: stage.stage, date: calculatedDate, completed: false, percentage: stage.percentage,
                amountDue: stage.amount, amountReceived: 0, reminderEnabled: false, reminderDays: 2,
                taskType: 'Payment', assignedTo: 'Agent', comment: stage.remarks, sequenceIndex: index,
            }
        });

        await addMilestone(booking.id, newMilestones);
        toast({ title: "Plan Applied!", description: `${newMilestones.length} milestones have been added to this booking.`});
        setSelectedPlanId(null);

    } catch (error) {
         toast({ title: "Failed to Apply Plan", description: "An error occurred while assigning the payment plan.", variant: "destructive" });
    } finally {
        setIsAssigning(false);
    }
  };

  const handleGenerateResaleTasks = async () => {
      setIsGenerating(true);
      try {
          await generateResaleTasks(booking.id);
          toast({ title: "Tasks Generated!", description: "Resale payment tasks have been added."});
      } catch (error) {
          const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
          toast({ title: "Failed to Generate Tasks", description: errorMessage, variant: "destructive" });
      } finally {
          setIsGenerating(false);
      }
  }

  const hasNoMilestones = booking.milestones.length === 0;
  const isResaleWithNoMilestones = hasNoMilestones && booking.bookingType === 'resale';

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <div className="flex justify-between items-center">
            <CardTitle>Tasks & Milestones</CardTitle>
            {hasNoMilestones && booking.bookingType === 'primary' && availablePaymentPlans.length > 0 && (
                 <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button size="sm" variant="outline"><ListPlus className="mr-2 h-4 w-4" /> Assign Plan</Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="p-2 space-y-2">
                        <p className="text-sm font-medium px-2">Select a plan template:</p>
                        <Select onValueChange={setSelectedPlanId}>
                            <SelectTrigger><SelectValue/></SelectTrigger>
                            <SelectContent>
                                {availablePaymentPlans.map(p => <SelectItem key={p.id} value={p.id}>{p.name} {p.isDefault && "(Default)"}</SelectItem>)}
                            </SelectContent>
                        </Select>
                        <Button size="sm" className="w-full" onClick={handleAssignPlan} disabled={!selectedPlanId || isAssigning}>
                            {isAssigning && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                            Apply Plan
                        </Button>
                    </DropdownMenuContent>
                 </DropdownMenu>
            )}
        </div>
      </CardHeader>
      <CardContent className="px-0 sm:px-0">
        {hasNoMilestones ? (
            <div className="text-center p-10 text-muted-foreground">
              {isResaleWithNoMilestones ? (
                  <>
                      <p className="mb-4">This resale booking is missing payment tasks.</p>
                      <Button onClick={handleGenerateResaleTasks} disabled={isGenerating}>
                          {isGenerating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          <WandSparkles className="mr-2 h-4 w-4"/>
                          Generate Resale Tasks
                      </Button>
                  </>
              ) : (
                  <>
                      <p>No payment milestones or tasks found.</p>
                      <p className="text-sm">You can add plans in Project Settings.</p>
                  </>
              )}
            </div>
        ) : (
            isMobile ? 
                <TimelineView booking={booking} onGenerateRequest={handleGenerateRequest} isGenerating={isGenerating}/> : 
                <TableView booking={booking} onGenerateRequest={handleGenerateRequest} isGenerating={isGenerating} />
        )}
      </CardContent>

      <AlertDialog open={!!letterContent} onOpenChange={(open) => !open && setLetterContent(null)}>
        <AlertDialogContent className="max-w-2xl">
            <AlertDialogHeader>
                <AlertDialogTitle>Form 16B Request Letter</AlertDialogTitle>
                <AlertDialogDescription>
                    Copy the text below and send it to the developer.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="relative pt-4">
                <Textarea readOnly value={letterContent || ""} className="h-64 bg-muted/50 font-mono text-xs pr-12" />
                <Button size="icon" variant="ghost" className="absolute top-6 right-2 h-8 w-8" onClick={() => { if (letterContent) { navigator.clipboard.writeText(letterContent); toast({ title: "Copied!" }); } }}>
                    <ClipboardCopy className="h-4 w-4" />
                </Button>
            </div>
            <AlertDialogFooter><AlertDialogAction onClick={() => setLetterContent(null)}>Close</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

// Common props for views
interface ViewProps extends MilestoneChecklistProps {
    onGenerateRequest: (milestone: Milestone) => void;
    isGenerating: boolean;
}

// Desktop Table View Component
const TableView = ({ booking, onGenerateRequest, isGenerating }: ViewProps) => {
    const { updateMilestone } = useBookings();
    const { toast } = useToast();
    
    const [typeFilter, setTypeFilter] = useState<TaskType | 'all'>('all');
    const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'overdue' | 'completed'>('all');
    const [searchTerm, setSearchTerm] = useState('');
    const [sortConfig, setSortConfig] = useState<{ key: 'name' | 'date' | 'sequenceIndex'; direction: 'asc' | 'desc' }>({ key: 'sequenceIndex', direction: 'asc' });
    const [isMounted, setIsMounted] = useState(false);

    useEffect(() => {
        setIsMounted(true);
    }, []);

    const takeoverMilestoneIndex = useMemo(() => {
        if (booking.bookingType !== 'resale' || !booking.resaleDetails?.takeoverMilestoneName) return -1;
        // Use sequenceIndex for robust handover point detection
        const takeoverMilestone = booking.milestones.find(m => m.name === booking.resaleDetails?.takeoverMilestoneName);
        return takeoverMilestone ? takeoverMilestone.sequenceIndex : -1;
    }, [booking]);


    const groupedMilestones = useMemo(() => {
        let milestones = [...booking.milestones];
        const today = startOfDay(new Date());

        // Apply filters
        if (isMounted && statusFilter !== 'all') {
            milestones = milestones.filter(m => getStatus(m, today).toLowerCase() === statusFilter);
        }
        if (typeFilter !== 'all') {
            milestones = milestones.filter(m => m.taskType === typeFilter);
        }
        if (searchTerm) {
            milestones = milestones.filter(m => m.name.toLowerCase().includes(searchTerm.toLowerCase()));
        }

        // Apply sorting
        milestones.sort((a, b) => {
            const { key, direction } = sortConfig;
            let aVal, bVal;

            switch (key) {
                case 'date':
                    const dateA = a.date ? new Date(a.date).getTime() : Infinity;
                    const dateB = b.date ? new Date(b.date).getTime() : Infinity;
                    aVal = isNaN(dateA) ? Infinity : dateA;
                    bVal = isNaN(dateB) ? Infinity : dateB;
                    break;
                case 'name':
                    aVal = a.name.toLowerCase();
                    bVal = b.name.toLowerCase();
                    break;
                case 'sequenceIndex':
                default:
                    aVal = a.sequenceIndex;
                    bVal = b.sequenceIndex;
                    break;
            }

            if (aVal < bVal) return direction === 'asc' ? -1 : 1;
            if (aVal > bVal) return direction === 'asc' ? 1 : -1;
            return 0;
        });

        // Group by phase
        return milestones.reduce((acc, milestone) => {
            const phase = getMilestonePhase(milestone.name);
            if (!acc[phase]) acc[phase] = [];
            acc[phase].push(milestone);
            return acc;
        }, {} as Record<MilestonePhase, Milestone[]>);

    }, [booking.milestones, statusFilter, typeFilter, searchTerm, sortConfig, isMounted]);

    const handleSort = (key: 'name' | 'date') => {
        if (sortConfig.key === key) {
            setSortConfig(prev => ({...prev, direction: prev.direction === 'asc' ? 'desc' : 'asc' }));
        } else {
            setSortConfig({ key, direction: 'asc' });
        }
    };

    const handleCompletedChange = (milestoneId: string, completed: boolean) => {
        updateMilestone(booking.id, milestoneId, { completed });
        toast({ title: "Task updated", description: `Task marked as ${completed ? 'complete' : 'incomplete'}.` });
    };
    
    const allPhases = ['Booking & Documentation', 'Construction', 'Handover & Possession'] as MilestonePhase[];

    return (
        <div className="space-y-4 px-2 sm:px-6">
            <div className="flex flex-col md:flex-row gap-2 p-2 border rounded-lg bg-muted/50">
                <div className="relative flex-grow">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Search tasks..." className="pl-10 w-full bg-background" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
                </div>
                <div className="flex gap-2">
                    <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as any)}>
                        <SelectTrigger className="w-full md:w-[150px] bg-background"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Types</SelectItem>
                            {Object.keys(taskTypeIcons).map(type => <SelectItem key={type} value={type}>{type}</SelectItem>)}
                        </SelectContent>
                    </Select>
                     <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)} className="w-full">
                        <TabsList className="grid w-full grid-cols-4 h-10 bg-background">
                            <TabsTrigger value="all">All</TabsTrigger>
                            <TabsTrigger value="pending">Pending</TabsTrigger>
                            <TabsTrigger value="overdue">Overdue</TabsTrigger>
                            <TabsTrigger value="completed">Completed</TabsTrigger>
                        </TabsList>
                    </Tabs>
                </div>
            </div>

            <Accordion type="multiple" defaultValue={allPhases} className="w-full space-y-4">
                {allPhases.map(phase => {
                    const milestones = groupedMilestones[phase] || [];
                    if (milestones.length === 0 && !searchTerm && typeFilter === 'all' && statusFilter === 'all') return null;
                    if (milestones.length === 0) return null;

                    return (
                        <AccordionItem key={phase} value={phase} className="border rounded-lg bg-background overflow-hidden">
                             <AccordionTrigger className="px-4 py-3 hover:no-underline [&[data-state=open]]:border-b">
                                <h3 className="font-semibold text-base">{phase} ({milestones.length})</h3>
                            </AccordionTrigger>
                            <AccordionContent className="p-0">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="w-[35%] cursor-pointer" onClick={() => handleSort('name')}><div className="flex items-center gap-2">Task Name <ArrowUpDown className="h-3 w-3" /></div></TableHead>
                                            <TableHead>Type</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead className="cursor-pointer" onClick={() => handleSort('date')}><div className="flex items-center gap-2">Due Date <ArrowUpDown className="h-3 w-3" /></div></TableHead>
                                            <TableHead>Amount Due</TableHead>
                                            <TableHead>Amount Paid</TableHead>
                                            <TableHead>Balance</TableHead>
                                            <TableHead className="text-right">Action</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {milestones.map((m) => {
                                            const isHandoverPoint = takeoverMilestoneIndex !== -1 && m.sequenceIndex === takeoverMilestoneIndex;
                                            return (
                                                <React.Fragment key={m.id}>
                                                    {isHandoverPoint && <ResaleHandoverPoint booking={booking} colSpan={8} />}
                                                    <TaskTableRow milestone={m} onCompletedChange={handleCompletedChange} onGenerateRequest={onGenerateRequest} isGenerating={isGenerating} />
                                                </React.Fragment>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </AccordionContent>
                        </AccordionItem>
                    );
                })}
            </Accordion>
        </div>
    );
}

const ResaleHandoverPoint = ({ booking, colSpan = 1 }: { booking: Booking, colSpan?: number }) => (
     <TableRow className="bg-primary/5 hover:bg-primary/10">
        <TableCell colSpan={colSpan} className="text-center py-2 px-4">
            <div className="flex items-center justify-center gap-3">
                <div className="flex-1 border-t border-dashed border-primary/50" />
                <div className="flex items-center gap-2 text-xs font-semibold text-primary flex-shrink-0">
                    <Repeat className="h-3 w-3"/>
                    <span>Ownership Transferred to {booking.buyerName} on {format(new Date(booking.resaleDetails!.resaleDate), "dd MMM yyyy")}</span>
                </div>
                <div className="flex-1 border-t border-dashed border-primary/50" />
            </div>
        </TableCell>
    </TableRow>
);

const TaskTableRow = ({ milestone, onCompletedChange, onGenerateRequest, isGenerating }: { milestone: Milestone, onCompletedChange: (id: string, completed: boolean) => void, onGenerateRequest: (milestone: Milestone) => void, isGenerating: boolean }) => {
    const [isMounted, setIsMounted] = useState(false);
    useEffect(() => { setIsMounted(true) }, []);

    const today = startOfDay(new Date());
    const status = isMounted ? getStatus(milestone, today) : milestone.completed ? 'Completed' : 'Pending';

    const displayAmountPaid = milestone.amountReceived ?? 0;
    const balance = (milestone.amountDue ?? 0) - displayAmountPaid;
    
    // Correctly display paid amount for completed tasks
    const finalAmountPaid = status === 'Completed' && milestone.amountDue ? milestone.amountDue : displayAmountPaid;
    const finalBalance = status === 'Completed' && milestone.amountDue ? 0 : balance;

    const isForm16BTask = milestone.name.toLowerCase().includes('form 16b');

    const statusBadge = (
        <div className="flex items-center gap-2">
            <Badge variant={status === 'Completed' ? 'default' : status === 'Overdue' ? 'destructive' : 'secondary'} className={cn(status === 'Completed' && 'bg-green-600')}>
                {status}
            </Badge>
            {milestone.paidBy === 'previous_owner' && (
                <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                           <UserCheck className="h-4 w-4 text-muted-foreground" />
                        </TooltipTrigger>
                        <TooltipContent>
                            <p>Paid by Previous Owner</p>
                        </TooltipContent>
                    </Tooltip>
                </TooltipProvider>
            )}
        </div>
    );

    return (
        <TableRow>
            <TableCell className="font-medium">{milestone.name}</TableCell>
            <TableCell><TooltipProvider><Tooltip><TooltipTrigger>{taskTypeIcons[milestone.taskType]}</TooltipTrigger><TooltipContent>{milestone.taskType}</TooltipContent></Tooltip></TooltipProvider></TableCell>
            <TableCell>{statusBadge}</TableCell>
            <TableCell>{milestone.date ? format(new Date(milestone.date), 'dd MMM yyyy') : 'N/A'}</TableCell>
            <TableCell>{milestone.amountDue ? `₹${milestone.amountDue.toLocaleString()}` : '-'}</TableCell>
            <TableCell>{finalAmountPaid > 0 ? `₹${finalAmountPaid.toLocaleString()}` : '-'}</TableCell>
            <TableCell>{milestone.taskType === 'Payment' && milestone.amountDue ? `₹${finalBalance.toLocaleString()}` : '-'}</TableCell>
            <TableCell className="text-right">
                <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => onCompletedChange(milestone.id, !milestone.completed)}>{milestone.completed ? 'Mark as Pending' : 'Mark as Complete'}</DropdownMenuItem>
                        {isForm16BTask && !milestone.completed && <DropdownMenuItem onClick={() => onGenerateRequest(milestone)} disabled={isGenerating}>{isGenerating ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Generating...</> : <><Mail className="mr-2 h-4 w-4" /><span>Generate Request</span></>}</DropdownMenuItem>}
                        {!milestone.completed && <DropdownMenuItem>Send Reminder</DropdownMenuItem>}
                    </DropdownMenuContent>
                </DropdownMenu>
            </TableCell>
        </TableRow>
    );
};

// Mobile Timeline View Component
const TimelineView = ({ booking, onGenerateRequest, isGenerating }: ViewProps) => {
    const { updateMilestone } = useBookings();

    const handoverIndex = useMemo(() => {
        if (booking.bookingType !== 'resale' || !booking.resaleDetails?.takeoverMilestoneName) return -1;
        const takeoverMilestone = booking.milestones.find(m => m.name === booking.resaleDetails?.takeoverMilestoneName);
        return takeoverMilestone ? takeoverMilestone.sequenceIndex : -1;
    }, [booking]);

    const groupedMilestones = useMemo(() => {
        const milestones = [...booking.milestones].sort((a, b) => {
            if(a.sequenceIndex !== b.sequenceIndex) return a.sequenceIndex - b.sequenceIndex;
            const dateA = a.date ? new Date(a.date).getTime() : Infinity;
            const dateB = b.date ? new Date(b.date).getTime() : Infinity;
            return dateA - dateB;
        });
        return milestones.reduce((acc, milestone, index) => {
            const phase = handoverIndex !== -1 && index < handoverIndex ? 'Booking & Documentation' : getMilestonePhase(milestone.name);
            if (!acc[phase]) acc[phase] = [];
            acc[phase].push(milestone);
            return acc;
        }, {} as Record<MilestonePhase, Milestone[]>);
    }, [booking.milestones, handoverIndex]);

    const handleCompletedChange = (milestoneId: string, completed: boolean) => {
        updateMilestone(booking.id, milestoneId, { completed });
    };
    
    const allPhases = ['Booking & Documentation', 'Construction', 'Handover & Possession'] as MilestonePhase[];

    return (
        <Accordion type="multiple" defaultValue={allPhases} className="w-full">
            {allPhases.map((phase, phaseIndex) => {
                const milestones = groupedMilestones[phase];
                if (!milestones || milestones.length === 0) return null;
                const phaseColor = phaseIndex === 0 ? "bg-blue-500" : phaseIndex === 1 ? "bg-amber-500" : "bg-green-500";

                return (
                    <AccordionItem key={phase} value={phase} className="border-b-0">
                        <AccordionTrigger className="p-4 hover:no-underline"><h3 className="font-semibold text-base">{phase}</h3></AccordionTrigger>
                        <AccordionContent className="pb-4">
                            <div className="relative pl-8 pr-4">
                                <div className={cn("absolute left-4 top-0 h-full w-1 rounded-full", phaseColor)} />
                                <div className="space-y-6">
                                    {milestones.map((m) => {
                                        const isHandoverPoint = handoverIndex !== -1 && m.sequenceIndex === handoverIndex;
                                        return (
                                            <React.Fragment key={m.id}>
                                                {isHandoverPoint && <MobileResaleHandoverPoint booking={booking} />}
                                                <TimelineCard milestone={m} onCompletedChange={handleCompletedChange} onGenerateRequest={onGenerateRequest} isGenerating={isGenerating} phaseColor={phaseColor}/>
                                            </React.Fragment>
                                        )
                                    })}
                                </div>
                            </div>
                        </AccordionContent>
                    </AccordionItem>
                )
            })}
        </Accordion>
    );
};

const MobileResaleHandoverPoint = ({ booking }: { booking: Booking }) => (
    <div className="relative flex items-center justify-center my-4 -ml-4">
        <div className="absolute inset-y-0 left-0 w-4 border-l border-dashed border-primary" />
        <div className="relative flex items-center gap-2 bg-primary/10 text-primary px-3 py-1 rounded-full border border-primary/20">
            <Repeat className="h-4 w-4"/>
            <p className="text-xs font-semibold">Ownership Transferred</p>
        </div>
    </div>
);


const TimelineCard = ({ milestone, onCompletedChange, onGenerateRequest, isGenerating, phaseColor }: { milestone: Milestone, onCompletedChange: (id: string, completed: boolean) => void, onGenerateRequest: (milestone: Milestone) => void, isGenerating: boolean, phaseColor: string }) => {
    const [isMounted, setIsMounted] = useState(false);
    useEffect(() => {
        setIsMounted(true);
    }, []);

    const today = startOfDay(new Date());
    const status = isMounted ? getStatus(milestone, today) : milestone.completed ? 'Completed' : 'Pending';
    const dueDateString = isMounted && milestone.date ? getDueDateString(new Date(milestone.date), today) : 'Loading...';
    
    const isForm16BTask = milestone.name.toLowerCase().includes('form 16b');
    
    const displayAmountPaid = milestone.amountReceived ?? 0;
    const balance = (milestone.amountDue ?? 0) - displayAmountPaid;
    const finalAmountPaid = status === 'Completed' && milestone.amountDue ? milestone.amountDue : displayAmountPaid;
    const finalBalance = status === 'Completed' && milestone.amountDue ? 0 : balance;

    const dueDateClassName = cn("text-xs", {
        "text-destructive font-medium": status === 'Overdue',
        "text-primary font-semibold": milestone.date && isToday(new Date(milestone.date)),
        "text-muted-foreground": status === 'Pending',
    });
    
    return (
        <div className="relative">
            <div className={cn("absolute -left-[19px] top-1.5 h-4 w-4 rounded-full border-4 border-background", phaseColor)}>
                 {status === 'Completed' && <CheckCircle2 className="h-full w-full text-white bg-green-500 rounded-full" />}
            </div>
            <div className="rounded-lg border bg-card text-card-foreground shadow-sm p-3">
                <div className="flex justify-between items-start gap-2">
                    <div className="flex-1">
                        <p className="font-semibold leading-snug">{milestone.name}</p>
                        <div className="flex items-center gap-2 mt-2 flex-wrap">
                            <Badge variant="outline">{milestone.taskType}</Badge>
                            {status !== 'Completed' && <span className={dueDateClassName}>{dueDateString}</span>}
                        </div>
                         {milestone.taskType === 'Payment' && milestone.amountDue != null && (
                            <div className="mt-2 text-xs text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1">
                                {status === 'Completed' ? (
                                    <span className="font-medium text-green-600 flex items-center gap-1">
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        Paid: ₹{(finalAmountPaid ?? 0).toLocaleString('en-IN')}
                                    </span>
                                ) : (
                                    <>
                                        <span>
                                            Paid: <span className="font-medium text-foreground">₹{(finalAmountPaid ?? 0).toLocaleString('en-IN')}</span>
                                        </span>
                                        <span>
                                            Balance: <span className="font-medium text-foreground">₹{finalBalance.toLocaleString('en-IN')}</span>
                                        </span>
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                    <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 rounded-full" onClick={() => onCompletedChange(milestone.id, !milestone.completed)}>
                        {milestone.completed ? <CheckCircle2 className="h-6 w-6 text-green-500" /> : <Circle className="h-6 w-6 text-border transition-colors group-hover:text-primary" />}
                    </Button>
                </div>
                {!milestone.completed && (
                    <div className="mt-3 border-t pt-3 flex flex-col gap-2">
                        <Button variant="secondary" size="sm" className="w-full"><Send /> Send Reminder</Button>
                        {isForm16BTask && (
                             <Button variant="outline" size="sm" className="w-full" onClick={() => onGenerateRequest(milestone)} disabled={isGenerating}>
                                {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Mail className="mr-2 h-4 w-4" />}
                                Generate Request
                            </Button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};
