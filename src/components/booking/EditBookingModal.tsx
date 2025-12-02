
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useFieldArray } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useBookings } from "@/context/BookingContext";
import { Booking, Buyer, Milestone, TaskType, PropertyCategory, ResaleDetails } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import React, { useEffect, useMemo, useState, useRef } from "react";
import { Loader2, CalendarIcon, PlusCircle, GripVertical, Trash2, AlertTriangle, X, User } from "lucide-react";
import { Textarea } from "../ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn, toTitleCase, safeParseDate } from "@/lib/utils";
import { format, differenceInMonths, addMonths, differenceInDays, addDays } from "date-fns";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { DndContext, closestCenter, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "../ui/table";
import { SearchableDatePicker } from "../ui/searchable-date-picker";
import { Alert, AlertTitle, AlertDescription } from "../ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { CSS } from "@dnd-kit/utilities";
import { extractIdInfo } from "@/ai/flows/extractIdInfo";
import { Separator } from "../ui/separator";

interface EditBookingModalProps {
  booking: Booking;
  buyer: Buyer;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

const buyerSchema = z.object({
  fullName: z.string().min(2, "Buyer name must be at least 2 characters."),
  guardianName: z.string().optional(),
  dob: z.string().optional(),
  anniversaryDate: z.string().optional(),
  pan: z.string().optional(),
  aadhaar: z.string().optional(),
  mobile: z.string().optional(),
  email: z.string().email("Invalid email address.").optional().or(z.literal('')),
  address: z.string().optional(),
  correspondenceAddress: z.string().optional(),
  jointBuyer: z.object({
      fullName: z.string().optional().or(z.literal("")),
      guardianName: z.string().optional(),
      dob: z.string().optional(),
      anniversaryDate: z.string().optional(),
      pan: z.string().optional(),
      aadhaar: z.string().optional(),
      mobile: z.string().optional(),
      email: z.string().email("Invalid email address.").optional().or(z.literal('')),
      address: z.string().optional(),
  }).optional(),
});

const textOrNumber = z.union([
    z.string().refine(val => val.trim().toLowerCase() === 'inclusive', {
        message: "Must be a number or the word 'Inclusive'",
    }),
    z.number(),
    z.null(),
    z.undefined(),
    z.literal(''),
]).transform(val => {
    if (typeof val === 'string' && val.trim().toLowerCase() === 'inclusive') return 'Inclusive';
    if (val === null || val === undefined || val === '') return null;
    const num = Number(String(val).replace(/,/g, ''));
    return isNaN(num) ? val : num;
}).refine(val => val === null || val === 'Inclusive' || typeof val === 'number', {
    message: "Must be a number or the word 'Inclusive'",
});


const milestoneSchema = z.object({
  id: z.string(),
  name: z.string().min(1, "Task name is required."),
  date: z.date().nullable(),
  taskType: z.enum(['Payment', 'Document', 'Follow-up', 'Approval']),
  amountDue: z.coerce.number().optional().nullable(),
  sequenceIndex: z.number(),
  completed: z.boolean().default(false),
  assignedTo: z.enum(['Agent', 'Buyer']).default('Buyer'),
  percentage: z.coerce.number().optional().nullable(),
  amountReceived: z.coerce.number().optional().nullable(),
  reminderEnabled: z.boolean().optional(),
  reminderDays: z.coerce.number().optional().nullable(),
});

const resaleDetailsSchema = z.object({
    previousOwnerName: z.string().min(2, "Seller's name is required."),
    previousOwnerJointName: z.string().optional(),
});

const formSchema = z.object({
  buyer: buyerSchema,
  resaleDetails: resaleDetailsSchema.optional(),
  booking: z.object({
    bookingDate: z.date({ required_error: "A booking date is required." }).nullable(),
    lockInPeriodMonths: z.coerce.number().min(0, "Must be a positive number").optional(),
    projectInfo: z.object({
        name: z.string().min(2, "Project name is required."),
        address: z.string().optional(),
        pincode: z.string().optional(),
    }),
    unitInfo: z.object({
        number: z.string().min(1, "Unit number is required."),
        tower: z.string().optional(),
        floor: z.string().optional(),
        configuration: z.string().optional(),
        superBuiltUpArea: z.string().optional(),
        builtUpArea: z.string().optional(),
        carpetArea: z.string().optional(),
        phase: z.string().optional(),
        propertyCategory: z.enum(['residential', 'commercial', 'industrial']).optional(),
        propertyType: z.string().optional(),
    }),
    financials: z.object({
        bookingNumber: z.string().optional(),
        netBasicCost: z.coerce.number().optional().nullable(),
        plcCharges: textOrNumber,
        powerBackupCharges: textOrNumber,
        carParkingCharges: textOrNumber,
        otherCharges: textOrNumber,
        totalCostWithoutTax: z.coerce.number().optional().nullable(),
        totalCostWithTax: z.coerce.number().optional().nullable(),
        gstNumber: z.string().optional(),
        agreementDate: z.date().optional().nullable(),
        registrationDate: z.date().optional().nullable(),
        totalDemand: z.coerce.number().optional().nullable(),
        totalReceived: z.coerce.number().optional().nullable(),
        balanceDue: z.coerce.number().optional().nullable(),
        latePaymentFeeOutstanding: z.coerce.number().optional().nullable(),
    }),
    milestones: z.array(milestoneSchema).optional(),
  })
});

const defaultPropertyTypeOptions = {
    residential: ["Flat / Apartment", "Plot", "Villa / House", "Farmhouse"],
    commercial: ["Office Space", "Retail Shop", "Showroom", "Warehouse", "Studio"],
    industrial: ["Factory", "Industrial Plot"],
};

const fileToDataUri = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
};

type ScanTarget = 'primary-buyer' | 'joint-buyer';

function SortableMilestoneRow({ milestone, index, onMilestoneChange, handleRemoveMilestone, totalPrice }: {
    milestone: z.infer<typeof milestoneSchema>;
    index: number;
    onMilestoneChange: (index: number, updatedMilestone: Partial<z.infer<typeof milestoneSchema>>) => void;
    handleRemoveMilestone: (index: number) => void;
    totalPrice: number;
}) {
    const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: milestone.id });
    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
    };
    
    const handlePercentageChange = (value: string) => {
        const newPercentage = value === '' ? null : Number(value);
        let newAmount: number | null = milestone.amountDue;
        if (newPercentage !== null && totalPrice > 0) {
            newAmount = (totalPrice * newPercentage) / 100;
        }
        onMilestoneChange(index, { percentage: newPercentage, amountDue: newAmount });
    };

    const handleAmountChange = (value: string) => {
        const newAmount = value === '' ? null : Number(value);
        let newPercentage: number | null = milestone.percentage;
        if (newAmount !== null && totalPrice > 0) {
            newPercentage = (newAmount / totalPrice) * 100;
        } else if (newAmount === null) {
            newPercentage = null;
        }
        onMilestoneChange(index, { amountDue: newAmount, percentage: newPercentage });
    }

    return (
        <TableRow ref={setNodeRef} style={style} {...attributes}>
             <TableCell>
                <Button type="button" variant="ghost" size="icon" {...listeners} className="cursor-grab">
                    <GripVertical className="h-4 w-4" />
                </Button>
            </TableCell>
            <TableCell>
                <Input value={milestone.name} onChange={(e) => onMilestoneChange(index, { name: e.target.value })} />
            </TableCell>
            <TableCell>
                <div className="relative">
                <Input
                    type="number"
                    step="0.01"
                    value={milestone.percentage ?? ''}
                    onChange={(e) => handlePercentageChange(e.target.value)}
                    className="pr-6"
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">%</span>
                </div>
            </TableCell>
            <TableCell>
                <SearchableDatePicker date={milestone.date || undefined} setDate={(d) => onMilestoneChange(index, { date: d })} />
            </TableCell>
            <TableCell>
                <Input
                    type="number"
                    value={milestone.amountDue !== null && milestone.amountDue !== undefined ? Math.round(milestone.amountDue) : ""}
                    onChange={(e) => handleAmountChange(e.target.value)}
                    className="bg-background"
                />
            </TableCell>
            <TableCell>
                <Button type="button" variant="ghost" size="icon" onClick={() => handleRemoveMilestone(index)}>
                <Trash2 className="h-4 w-4 text-destructive"/>
                </Button>
            </TableCell>
        </TableRow>
    );
}


export function EditBookingModal({ booking, buyer, isOpen, onOpenChange }: EditBookingModalProps) {
  const { updateBookingDetails, projects } = useBookings();
  const { toast } = useToast();
  const [isProcessing, setIsProcessing] = useState(false);
  const [scanTarget, setScanTarget] = useState<ScanTarget | null>(null);
  const idScanInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      booking: {
        lockInPeriodMonths: 0
      }
    }
  });

  useEffect(() => {
    if (booking && buyer && isOpen) {
      let lockInMonths = 0;
      if (booking.bookingDate && booking.lockInExpiryDate) {
        lockInMonths = differenceInMonths(new Date(booking.lockInExpiryDate), new Date(booking.bookingDate));
      }

      form.reset({
        buyer: {
            fullName: buyer.fullName || "",
            guardianName: buyer.guardianName || "",
            dob: buyer.dob ? format(safeParseDate(buyer.dob)!, 'yyyy-MM-dd') : "",
            anniversaryDate: buyer.anniversaryDate ? format(safeParseDate(buyer.anniversaryDate)!, 'yyyy-MM-dd') : "",
            pan: buyer.pan || "",
            aadhaar: buyer.aadhaar || "",
            mobile: buyer.mobile || "",
            email: buyer.email || "",
            address: buyer.address || "",
            correspondenceAddress: buyer.correspondenceAddress || "",
            jointBuyer: {
                fullName: buyer.jointBuyer?.fullName || "",
                guardianName: buyer.jointBuyer?.guardianName || "",
                dob: buyer.jointBuyer?.dob ? format(safeParseDate(buyer.jointBuyer.dob)!, 'yyyy-MM-dd') : "",
                anniversaryDate: buyer.jointBuyer?.anniversaryDate ? format(safeParseDate(buyer.jointBuyer.anniversaryDate)!, 'yyyy-MM-dd') : "",
                pan: buyer.jointBuyer?.pan || "",
                aadhaar: buyer.jointBuyer?.aadhaar || "",
                mobile: buyer.jointBuyer?.mobile || "",
                email: buyer.jointBuyer?.email || "",
                address: buyer.jointBuyer?.address || "",
            },
        },
        resaleDetails: {
            previousOwnerName: booking.resaleDetails?.previousOwnerName || "",
            previousOwnerJointName: booking.resaleDetails?.previousOwnerJointName || "",
        },
        booking: {
            bookingDate: booking.bookingDate ? new Date(booking.bookingDate) : null,
            lockInPeriodMonths: lockInMonths,
            projectInfo: {
              name: booking.projectInfo.name || "",
              address: booking.projectInfo.address || "",
              pincode: booking.projectInfo.pincode || "",
            },
            unitInfo: {
              number: booking.unitInfo.number || "",
              tower: booking.unitInfo.tower || "",
              floor: booking.unitInfo.floor || "",
              configuration: booking.unitInfo.configuration || "",
              superBuiltUpArea: booking.unitInfo.superBuiltUpArea || "",
              builtUpArea: booking.unitInfo.builtUpArea || "",
              carpetArea: booking.unitInfo.carpetArea || "",
              phase: booking.unitInfo.phase || "",
              propertyCategory: booking.unitInfo.propertyCategory,
              propertyType: booking.unitInfo.propertyType,
            },
            financials: {
              bookingNumber: booking.financials.bookingNumber ?? "",
              netBasicCost: booking.financials.netBasicCost ?? null,
              plcCharges: booking.financials.plcCharges ?? null,
              powerBackupCharges: booking.financials.powerBackupCharges ?? null,
              carParkingCharges: booking.financials.carParkingCharges ?? null,
              otherCharges: booking.financials.otherCharges ?? null,
              totalCostWithoutTax: booking.financials.totalCostWithoutTax ?? null,
              totalCostWithTax: booking.financials.totalCostWithTax ?? null,
              gstNumber: booking.financials.gstNumber ?? "",
              agreementDate: booking.financials.agreementDate ? new Date(booking.financials.agreementDate) : null,
              registrationDate: booking.financials.registrationDate ? new Date(booking.financials.registrationDate) : null,
              totalDemand: booking.financials.totalDemand ?? undefined,
              totalReceived: booking.financials.totalReceived ?? undefined,
              balanceDue: booking.financials.balanceDue ?? undefined,
              latePaymentFeeOutstanding: booking.financials.latePaymentFeeOutstanding ?? undefined,
            },
            milestones: booking.milestones || [],
        }
      });
    }
  }, [booking, buyer, isOpen, form]);
  
  const { fields: milestoneFields, append, remove, move } = useFieldArray({
    control: form.control,
    name: "booking.milestones",
  });
  
  const totalPrice = form.watch('booking.financials.totalCostWithTax') || 0;
  const projectName = form.watch("booking.projectInfo.name");
  const propertyCategory = form.watch('booking.unitInfo.propertyCategory');

  const availablePropertyTypes = useMemo(() => {
    if (!propertyCategory) return [];
    
    const project = projects.find(p => p.name === projectName);
    const defaultTypes = defaultPropertyTypeOptions[propertyCategory] || [];
    const customTypes = project?.customPropertyTypes?.[propertyCategory] || [];
    
    return [...new Set([...defaultTypes, ...customTypes, 'Other'])];
  }, [propertyCategory, projectName, projects]);

  const propertyType = form.watch('booking.unitInfo.propertyType');
  const isCustomPropertyType = propertyType === 'Other' || (propertyType && !availablePropertyTypes.includes(propertyType));

  const totalPercentage = useMemo(() => {
    return milestoneFields.reduce((sum, milestone) => sum + (milestone.percentage || 0), 0);
  }, [milestoneFields]);

  const { isSubmitting } = form.formState;

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    
    let lockInExpiryDate: Date | null = null;
    if (values.booking.bookingDate && values.booking.lockInPeriodMonths && values.booking.lockInPeriodMonths > 0) {
        lockInExpiryDate = addMonths(values.booking.bookingDate, values.booking.lockInPeriodMonths);
    }
    
    const bookingUpdateData: Partial<Booking> = {
        ...values.booking,
        bookingDate: values.booking.bookingDate || undefined,
        lockInExpiryDate: lockInExpiryDate,
        buyerName: values.buyer.fullName, // Keep denormalized name in sync
        resaleDetails: {
            ...booking.resaleDetails,
            previousOwnerName: values.resaleDetails?.previousOwnerName,
            previousOwnerJointName: values.resaleDetails?.previousOwnerJointName,
        }
    };
    delete (bookingUpdateData as any).lockInPeriodMonths;

    // Normalize project name here
    if (bookingUpdateData.projectInfo) {
        bookingUpdateData.projectInfo.name = toTitleCase(bookingUpdateData.projectInfo.name);
    }

    const buyerUpdateData: Partial<Omit<Buyer, 'id'>> = {
        ...values.buyer,
        jointBuyer: values.buyer.jointBuyer?.fullName ? values.buyer.jointBuyer : null,
    };
    
    await updateBookingDetails(booking.id, bookingUpdateData, buyerUpdateData);
    
    toast({
      title: "Booking Updated",
      description: "The booking details have been successfully saved.",
    });
    onOpenChange(false);
  };
  
  const handleIdScan = async (file: File | null, target: ScanTarget) => {
    if (!file) return;

    setIsProcessing(true);
    toast({ title: `Scanning ${target.replace('-', ' ')} ID...`});
    try {
        const documentDataUri = await fileToDataUri(file);
        const result = await extractIdInfo({ documentDataUri });

        let prefix = 'buyer';
        if (target === 'joint-buyer') prefix = 'buyer.jointBuyer';

        if(result.fullName) form.setValue(`${prefix}.fullName` as any, result.fullName, { shouldDirty: true });
        if(result.guardianName) form.setValue(`${prefix}.guardianName` as any, result.guardianName, { shouldDirty: true });
        if(result.dob) form.setValue(`${prefix}.dob` as any, format(safeParseDate(result.dob)!, 'yyyy-MM-dd'), { shouldDirty: true });
        if(result.pan) form.setValue(`${prefix}.pan` as any, result.pan, { shouldDirty: true });
        if(result.aadhaar) form.setValue(`${prefix}.aadhaar` as any, result.aadhaar, { shouldDirty: true });
        if(result.address) form.setValue(`${prefix}.address` as any, result.address, { shouldDirty: true });

        toast({ title: 'ID Scanned', description: 'Details have been updated in the form.'});
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        toast({ title: "Scan Failed", description: errorMessage, variant: "destructive" });
    } finally {
        setIsProcessing(false);
        setScanTarget(null);
        if (idScanInputRef.current) idScanInputRef.current.value = "";
    }
  };

  const addMilestoneRow = () => {
    append({
        id: `milestone_${Date.now()}`,
        name: '', date: null, taskType: 'Payment', amountDue: 0,
        percentage: 0, sequenceIndex: milestoneFields.length,
        completed: false, assignedTo: 'Buyer', amountReceived: 0,
        reminderEnabled: false, reminderDays: null,
    });
  };
  
  const handleMilestoneChange = (index: number, updatedValues: Partial<z.infer<typeof milestoneSchema>>) => {
      const currentMilestones = form.getValues('booking.milestones') || [];
      const updatedMilestones = [...currentMilestones];
      updatedMilestones[index] = { ...updatedMilestones[index], ...updatedValues };
      form.setValue('booking.milestones', updatedMilestones, { shouldValidate: true });
  };
  
  const handleRemoveMilestone = (index: number) => {
      remove(index);
  };
  
  const handleDragEnd = (event: DragEndEvent) => {
      const { active, over } = event;
      if (active.id !== over?.id) {
          const oldIndex = milestoneFields.findIndex(m => m.id === active.id);
          const newIndex = milestoneFields.findIndex(m => m.id === over!.id);
          move(oldIndex, newIndex);
          const reordered = form.getValues('booking.milestones');
          form.setValue('booking.milestones', reordered.map((item, index) => ({...item, sequenceIndex: index})));
      }
  };


  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Edit Booking Info</DialogTitle>
          <DialogDescription>
            Make changes to the booking details here. This will update the buyer's profile as well. Click save when you're done.
          </DialogDescription>
        </DialogHeader>
         <input type="file" ref={idScanInputRef} onChange={(e) => handleIdScan(e.target.files?.[0] || null, scanTarget!)} className="hidden" accept="application/pdf,image/png,image/jpeg" />
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4 max-h-[70vh] overflow-y-auto pr-4">
            <Accordion type="multiple" defaultValue={['item-buyer']} className="w-full">
              <AccordionItem value="item-buyer">
                <AccordionTrigger>Buyer & Seller Details</AccordionTrigger>
                <AccordionContent className="pt-4 space-y-4">
                    {booking.bookingType === 'resale' && (
                        <>
                        <h4 className="font-medium text-muted-foreground text-sm">Seller Details</h4>
                        <div className="grid grid-cols-2 gap-4">
                             <FormField control={form.control} name="resaleDetails.previousOwnerName" render={({ field }) => ( <FormItem> <FormLabel>Seller Name</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )} />
                             <FormField control={form.control} name="resaleDetails.previousOwnerJointName" render={({ field }) => ( <FormItem> <FormLabel>Joint Seller Name</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )} />
                        </div>
                        <Separator/>
                        </>
                    )}
                   <h4 className="font-medium text-muted-foreground text-sm">Primary Buyer Details</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <FormField control={form.control} name="buyer.fullName" render={({ field }) => ( <FormItem> <FormLabel>Buyer Name</FormLabel> <div className="flex items-center gap-2"><FormControl><Input {...field} value={field.value ?? ""} /></FormControl><Button type="button" variant="outline" size="sm" onClick={() => { setScanTarget('primary-buyer'); idScanInputRef.current?.click(); }} disabled={isProcessing}><User className="h-4 w-4 mr-1"/> Scan ID</Button></div> <FormMessage /> </FormItem> )} />
                    <FormField control={form.control} name="buyer.guardianName" render={({ field }) => ( <FormItem> <FormLabel>Guardian's Name</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )} />
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                      <FormField control={form.control} name="buyer.dob" render={({ field }) => ( <FormItem> <FormLabel>Date of Birth</FormLabel> <FormControl><Input placeholder="YYYY-MM-DD" {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                       <FormField control={form.control} name="buyer.anniversaryDate" render={({ field }) => ( <FormItem> <FormLabel>Anniversary</FormLabel> <FormControl><Input placeholder="YYYY-MM-DD" {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                      <FormField control={form.control} name="buyer.pan" render={({ field }) => ( <FormItem> <FormLabel>PAN</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                      <FormField control={form.control} name="buyer.aadhaar" render={({ field }) => ( <FormItem> <FormLabel>Aadhaar</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                      <FormField control={form.control} name="buyer.mobile" render={({ field }) => ( <FormItem> <FormLabel>Mobile</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                      <FormField control={form.control} name="buyer.email" render={({ field }) => ( <FormItem> <FormLabel>Email</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                  </div>
                  <FormField control={form.control} name="buyer.address" render={({ field }) => ( <FormItem> <FormLabel>Address</FormLabel> <FormControl><Textarea {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                  <FormField control={form.control} name="buyer.correspondenceAddress" render={({ field }) => ( <FormItem> <FormLabel>Correspondence Address</FormLabel> <FormControl><Textarea {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="item-joint-buyer">
                <AccordionTrigger>Joint Buyer Details</AccordionTrigger>
                <AccordionContent className="pt-4 space-y-4">
                   <div className="grid grid-cols-2 gap-4">
                      <FormField control={form.control} name="buyer.jointBuyer.fullName" render={({ field }) => ( <FormItem> <FormLabel>Joint Buyer Name</FormLabel> <div className="flex items-center gap-2"><FormControl><Input {...field} value={field.value ?? ""} /></FormControl><Button type="button" variant="outline" size="sm" onClick={() => { setScanTarget('joint-buyer'); idScanInputRef.current?.click(); }} disabled={!form.getValues('buyer.jointBuyer.fullName') || isProcessing}><User className="h-4 w-4 mr-1"/> Scan ID</Button></div><FormMessage /> </FormItem> )} />
                      <FormField control={form.control} name="buyer.jointBuyer.guardianName" render={({ field }) => ( <FormItem> <FormLabel>Guardian's Name</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )} />
                   </div>
                   <div className="grid grid-cols-3 gap-4">
                      <FormField control={form.control} name="buyer.jointBuyer.dob" render={({ field }) => ( <FormItem> <FormLabel>Date of Birth</FormLabel> <FormControl><Input placeholder="YYYY-MM-DD" {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                       <FormField control={form.control} name="buyer.jointBuyer.anniversaryDate" render={({ field }) => ( <FormItem> <FormLabel>Anniversary</FormLabel> <FormControl><Input placeholder="YYYY-MM-DD" {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                      <FormField control={form.control} name="buyer.jointBuyer.pan" render={({ field }) => ( <FormItem> <FormLabel>PAN</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                      <FormField control={form.control} name="buyer.jointBuyer.aadhaar" render={({ field }) => ( <FormItem> <FormLabel>Aadhaar</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                  </div>
                   <div className="grid grid-cols-2 gap-4">
                      <FormField control={form.control} name="buyer.jointBuyer.mobile" render={({ field }) => ( <FormItem> <FormLabel>Mobile</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                      <FormField control={form.control} name="buyer.jointBuyer.email" render={({ field }) => ( <FormItem> <FormLabel>Email</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                  </div>
                   <FormField control={form.control} name="buyer.jointBuyer.address" render={({ field }) => ( <FormItem> <FormLabel>Address</FormLabel> <FormControl><Textarea {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="item-project">
                <AccordionTrigger>Project &amp; Unit Details</AccordionTrigger>
                <AccordionContent className="pt-4 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <FormField control={form.control} name="booking.projectInfo.name" render={({ field }) => ( <FormItem> <FormLabel>Project Name</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                    <FormField control={form.control} name="booking.projectInfo.pincode" render={({ field }) => ( <FormItem> <FormLabel>Pincode</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                  </div>
                   <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                    <FormField control={form.control} name="booking.unitInfo.propertyCategory" render={({ field }) => ( <FormItem> <FormLabel>Property Category</FormLabel> <Select onValueChange={(value) => { field.onChange(value); form.setValue('booking.unitInfo.propertyType', undefined); }} value={field.value}> <FormControl><SelectTrigger><SelectValue placeholder="Select a category" /></SelectTrigger></FormControl> <SelectContent> <SelectItem value="residential">Residential</SelectItem> <SelectItem value="commercial">Commercial</SelectItem> <SelectItem value="industrial">Industrial</SelectItem> </SelectContent> </Select> <FormMessage /> </FormItem> )}/>
                    {isCustomPropertyType ? (
                        <FormField control={form.control} name="booking.unitInfo.propertyType" render={({ field }) => ( 
                        <div className="flex items-end gap-2">
                          <FormItem className="flex-grow"> 
                              <FormLabel>Custom Property Type</FormLabel> 
                              <FormControl><Input placeholder="Enter custom type" {...field} value={field.value === 'Other' ? '' : field.value ?? ""} /></FormControl> 
                              <FormMessage /> 
                          </FormItem>
                          <Button type="button" size="icon" variant="ghost" className="flex-shrink-0" onClick={() => form.setValue('booking.unitInfo.propertyType', undefined)}><X className="h-4 w-4" /></Button>
                        </div>
                        )}/>
                    ) : (
                        <FormField control={form.control} name="booking.unitInfo.propertyType" render={({ field }) => ( <FormItem> <FormLabel>Property Type</FormLabel> <Select onValueChange={field.onChange} value={field.value} disabled={!propertyCategory}> <FormControl><SelectTrigger><SelectValue placeholder="Select a type" /></SelectTrigger></FormControl> <SelectContent> {availablePropertyTypes.map(type => <SelectItem key={type} value={type}>{type}</SelectItem>)} </SelectContent> </Select> <FormMessage /> </FormItem> )}/>
                    )}
                  </div>
                  <FormField control={form.control} name="booking.projectInfo.address" render={({ field }) => ( <FormItem> <FormLabel>Project Address</FormLabel> <FormControl><Textarea {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                  <div className="grid grid-cols-3 gap-4">
                      <FormField control={form.control} name="booking.unitInfo.number" render={({ field }) => ( <FormItem> <FormLabel>Unit Number</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                      <FormField control={form.control} name="booking.unitInfo.tower" render={({ field }) => ( <FormItem> <FormLabel>Tower</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                      <FormField control={form.control} name="booking.unitInfo.floor" render={({ field }) => ( <FormItem> <FormLabel>Floor</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                      <FormField control={form.control} name="booking.unitInfo.configuration" render={({ field }) => ( <FormItem> <FormLabel>Configuration</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                      <FormField control={form.control} name="booking.unitInfo.phase" render={({ field }) => ( <FormItem> <FormLabel>Phase</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                      <FormField control={form.control} name="booking.unitInfo.superBuiltUpArea" render={({ field }) => ( <FormItem> <FormLabel>Super Built-up Area</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                      <FormField control={form.control} name="booking.unitInfo.builtUpArea" render={({ field }) => ( <FormItem> <FormLabel>Built-up Area</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                      <FormField control={form.control} name="booking.unitInfo.carpetArea" render={({ field }) => ( <FormItem> <FormLabel>Carpet Area</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                  </div>
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="item-financials">
                <AccordionTrigger>Financial &amp; Legal Details</AccordionTrigger>
                <AccordionContent className="pt-4 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="booking.bookingDate"
                      render={({ field }) => (
                        <FormItem className="flex flex-col">
                          <FormLabel>Booking Date</FormLabel>
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button
                                variant={"outline"}
                                className={cn(
                                  "w-full pl-3 text-left font-normal",
                                  !field.value && "text-muted-foreground"
                                )}
                              >
                                {field.value ? format(field.value, "PPP") : <span>Pick a date</span>}
                                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                              <Calendar
                                mode="single"
                                selected={field.value || undefined}
                                onSelect={field.onChange}
                                disabled={(date) => date > new Date()}
                                initialFocus
                              />
                            </PopoverContent>
                          </Popover>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                        control={form.control}
                        name="booking.lockInPeriodMonths"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Lock-in Period (Months)</FormLabel>
                                <FormControl>
                                    <Input type="number" placeholder="e.g., 12" {...field} value={field.value ?? ''} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <FormField control={form.control} name="booking.financials.bookingNumber" render={({ field }) => ( <FormItem> <FormLabel>Booking Number</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                    <FormField control={form.control} name="booking.financials.gstNumber" render={({ field }) => ( <FormItem> <FormLabel>GST Number</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                      <FormField control={form.control} name="booking.financials.netBasicCost" render={({ field }) => ( <FormItem> <FormLabel>Basic Sales Price (₹)</FormLabel> <FormControl><Input type="number" {...field} value={field.value ?? ""} onChange={e => field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} /></FormControl> <FormMessage /> </FormItem> )}/>
                      <FormField control={form.control} name="booking.financials.totalCostWithoutTax" render={({ field }) => ( <FormItem> <FormLabel>Total (w/o Tax) (₹)</FormLabel> <FormControl><Input type="number" {...field} value={field.value ?? ""} onChange={e => field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} /></FormControl> <FormMessage /> </FormItem> )}/>
                      <FormField control={form.control} name="booking.financials.totalCostWithTax" render={({ field }) => ( <FormItem> <FormLabel>Total Price (w/ Tax) (₹)</FormLabel> <FormControl><Input type="number" {...field} value={field.value ?? ""} onChange={e => field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} /></FormControl> <FormMessage /> </FormItem> )}/>
                  </div>
                  <div className="grid grid-cols-4 gap-4">
                      <FormField control={form.control} name="booking.financials.plcCharges" render={({ field }) => ( <FormItem> <FormLabel>PLC Charges</FormLabel> <FormControl><Input type="text" placeholder="Amount or 'Inclusive'" {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                      <FormField control={form.control} name="booking.financials.powerBackupCharges" render={({ field }) => ( <FormItem> <FormLabel>Power Backup</FormLabel> <FormControl><Input type="text" placeholder="Amount or 'Inclusive'" {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                      <FormField control={form.control} name="booking.financials.carParkingCharges" render={({ field }) => ( <FormItem> <FormLabel>Car Parking</FormLabel> <FormControl><Input type="text" placeholder="Amount or 'Inclusive'" {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                      <FormField control={form.control} name="booking.financials.otherCharges" render={({ field }) => ( <FormItem> <FormLabel>Other Charges</FormLabel> <FormControl><Input type="text" placeholder="Amount or 'Inclusive'" {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="booking.financials.agreementDate"
                      render={({ field }) => (
                        <FormItem className="flex flex-col">
                          <FormLabel>Agreement Date</FormLabel>
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button
                                variant={"outline"}
                                className={cn(
                                  "w-full pl-3 text-left font-normal",
                                  !field.value && "text-muted-foreground"
                                )}
                              >
                                {field.value ? format(field.value, "PPP") : <span>Pick a date</span>}
                                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                              <Calendar
                                mode="single"
                                selected={field.value}
                                onSelect={field.onChange}
                                disabled={(date) => date > new Date()}
                                initialFocus
                              />
                            </PopoverContent>
                          </Popover>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="booking.financials.registrationDate"
                      render={({ field }) => (
                        <FormItem className="flex flex-col">
                          <FormLabel>Registration Date</FormLabel>
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button
                                variant={"outline"}
                                className={cn(
                                  "w-full pl-3 text-left font-normal",
                                  !field.value && "text-muted-foreground"
                                )}
                              >
                                {field.value ? format(field.value, "PPP") : <span>Pick a date</span>}
                                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                              <Calendar
                                mode="single"
                                selected={field.value}
                                onSelect={field.onChange}
                                disabled={(date) => date > new Date()}
                                initialFocus
                              />
                            </PopoverContent>
                          </Popover>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="grid grid-cols-4 gap-4">
                      <FormField control={form.control} name="booking.financials.totalDemand" render={({ field }) => ( <FormItem> <FormLabel>Total Demand (₹)</FormLabel> <FormControl><Input type="number" {...field} value={field.value ?? ""} onChange={e => field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} /></FormControl> <FormMessage /> </FormItem> )}/>
                      <FormField control={form.control} name="booking.financials.totalReceived" render={({ field }) => ( <FormItem> <FormLabel>Total Received (₹)</FormLabel> <FormControl><Input type="number" {...field} value={field.value ?? ""} onChange={e => field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} /></FormControl> <FormMessage /> </FormItem> )}/>
                      <FormField control={form.control} name="booking.financials.balanceDue" render={({ field }) => ( <FormItem> <FormLabel>Balance Due (₹)</FormLabel> <FormControl><Input type="number" {...field} value={field.value ?? ""} onChange={e => field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} /></FormControl> <FormMessage /> </FormItem> )}/>
                      <FormField control={form.control} name="booking.financials.latePaymentFeeOutstanding" render={({ field }) => ( <FormItem> <FormLabel>Late Fees (₹)</FormLabel> <FormControl><Input type="number" {...field} value={field.value ?? ""} onChange={e => field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} /></FormControl> <FormMessage /> </FormItem> )}/>
                  </div>
                </AccordionContent>
              </AccordionItem>
                <AccordionItem value="item-milestones">
                    <AccordionTrigger>Tasks &amp; Milestones</AccordionTrigger>
                    <AccordionContent className="pt-4 space-y-4">
                       {milestoneFields.length > 0 && (
                            <div className="rounded-md border">
                            <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                                <Table>
                                    <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-12"></TableHead>
                                        <TableHead className="w-[40%]">Task Name</TableHead>
                                        <TableHead className="w-[15%]">%</TableHead>
                                        <TableHead>Due Date</TableHead>
                                        <TableHead className="w-[20%]">Amount</TableHead>
                                        <TableHead>Action</TableHead>
                                    </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        <SortableContext items={milestoneFields} strategy={verticalListSortingStrategy}>
                                            {milestoneFields.map((field, index) => (
                                                <SortableMilestoneRow
                                                    key={field.id}
                                                    milestone={field}
                                                    index={index}
                                                    onMilestoneChange={handleMilestoneChange}
                                                    handleRemoveMilestone={handleRemoveMilestone}
                                                    totalPrice={totalPrice}
                                                />
                                            ))}
                                        </SortableContext>
                                    </TableBody>
                                    <TableFooter>
                                      <TableRow>
                                          <TableCell colSpan={2} className="font-semibold">Total</TableCell>
                                          <TableCell className="font-semibold text-right pr-6">{totalPercentage.toFixed(2)}%</TableCell>
                                          <TableCell colSpan={3}></TableCell>
                                      </TableRow>
                                    </TableFooter>
                                </Table>
                            </DndContext>
                            </div>
                        )}
                        {totalPercentage > 100.01 && (
                            <Alert variant="destructive" className="mt-4">
                                <AlertTriangle className="h-4 w-4" />
                                <AlertTitle>Warning: Exceeds 100%</AlertTitle>
                                <AlertDescription>
                                    The total milestone percentage is {totalPercentage.toFixed(2)}%. Please adjust the values.
                                </AlertDescription>
                            </Alert>
                        )}
                         <Button type="button" variant="outline" size="sm" onClick={addMilestoneRow}>
                            <PlusCircle className="mr-2 h-4 w-4"/>
                            Add Task
                        </Button>
                    </AccordionContent>
              </AccordionItem>
            </Accordion>
            
            <DialogFooter className="pt-6">
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" disabled={isSubmitting || isProcessing}>
                {(isSubmitting || isProcessing) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
