
"use client";

import React, { useMemo, useState, useRef } from 'react';
import { useFormContext, useFieldArray } from 'react-hook-form';
import { DndContext, closestCenter, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableFooter,
} from "../ui/table";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert";
import { Checkbox } from "../ui/checkbox";
import { SearchableDatePicker } from "../ui/searchable-date-picker";
import { PlusCircle, GripVertical, Trash2, AlertTriangle, WandSparkles, Loader2, FileUp } from "lucide-react";
import type { UseFormReturn } from 'react-hook-form';
import type { formSchema } from './BookingForm';
import type { z } from 'zod';
import { useToast } from '@/hooks/use-toast';
import { scanPaymentPlan } from '@/services/pdf-parser';
import { addDays } from 'date-fns';
import { safeParseDate } from '@/lib/utils';
import { FormField, FormControl } from '../ui/form';

type FormSchemaType = z.infer<typeof formSchema>;

const fileToDataUri = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
};

function SortableMilestoneRow({ milestone, index, handleRemoveMilestone, totalPrice, bookingType }: {
    milestone: FormSchemaType['booking']['milestones'][number];
    index: number;
    handleRemoveMilestone: (index: number) => void;
    totalPrice: number;
    bookingType: 'primary' | 'resale';
}) {
    const { control, setValue } = useFormContext<FormSchemaType>();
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
        setValue(`booking.milestones.${index}.percentage`, newPercentage, { shouldDirty: true });
        setValue(`booking.milestones.${index}.amountDue`, newAmount, { shouldDirty: true });
    };

    const handleAmountChange = (value: string) => {
        const newAmount = value === '' ? null : Number(value);
        let newPercentage: number | null = milestone.percentage;
        if (newAmount !== null && totalPrice > 0) {
            newPercentage = (newAmount / totalPrice) * 100;
        } else if (newAmount === null) {
            newPercentage = null;
        }
        setValue(`booking.milestones.${index}.amountDue`, newAmount, { shouldDirty: true });
        setValue(`booking.milestones.${index}.percentage`, newPercentage, { shouldDirty: true });
    }
    
    return (
        <TableRow ref={setNodeRef} style={style} {...attributes}>
             <TableCell>
                <Button type="button" variant="ghost" size="icon" {...listeners} className="cursor-grab">
                    <GripVertical className="h-4 w-4" />
                </Button>
            </TableCell>
            <TableCell>
                 <div className="flex items-center gap-2">
                    {bookingType === 'resale' && (
                        <FormField
                            control={control}
                            name={`booking.milestones.${index}.completed`}
                            render={({ field }) => (
                                <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                            )}
                        />
                    )}
                    <FormField
                        control={control}
                        name={`booking.milestones.${index}.name`}
                        render={({ field }) => <Input {...field} />}
                    />
                </div>
            </TableCell>
            {bookingType === 'primary' && (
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
            )}
            <TableCell>
                <FormField
                    control={control}
                    name={`booking.milestones.${index}.date`}
                    render={({ field }) => (
                        <SearchableDatePicker date={field.value} setDate={field.onChange} />
                    )}
                />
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

interface MilestoneManagerProps {
  bookingType: 'primary' | 'resale';
}


export function MilestoneManager({ bookingType }: MilestoneManagerProps) {
  const { control, getValues, setValue } = useFormContext<FormSchemaType>();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isScanning, setIsScanning] = useState(false);
  
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: "booking.milestones",
  });

  const totalCostWithTax = getValues('booking.financials.totalCostWithTax');
  const amountPaidToSeller = getValues('resale.amountPaidToSeller');
  const developerLiabilityAssumed = getValues('resale.developerLiabilityAssumed');
  
  const totalPrice = useMemo(() => {
    if (bookingType === 'resale') {
      return (amountPaidToSeller || 0) + (developerLiabilityAssumed || 0);
    }
    return totalCostWithTax || 0;
  }, [bookingType, totalCostWithTax, amountPaidToSeller, developerLiabilityAssumed]);


  const totalPercentage = useMemo(() => {
    return fields.reduce((sum, milestone) => sum + (milestone.percentage || 0), 0);
  }, [fields]);
  
  const addMilestoneRow = () => {
    append({
        id: `milestone_${Math.random().toString(36).substring(2, 9)}`,
        name: '', date: null, taskType: 'Payment', amountDue: 0,
        percentage: 0, sequenceIndex: fields.length, completed: false,
        assignedTo: 'Buyer', amountReceived: 0, reminderEnabled: false,
        reminderDays: null,
    });
  };
  
  const handleRemoveMilestone = (index: number) => {
    remove(index);
  };
  
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (active.id !== over?.id) {
        const oldIndex = fields.findIndex(m => m.id === active.id);
        const newIndex = fields.findIndex(m => m.id === over!.id);
        move(oldIndex, newIndex);
        const reordered = getValues('booking.milestones');
        setValue('booking.milestones', reordered.map((item, index) => ({...item, sequenceIndex: index})));
    }
  };
  
  const handleFileSelect = async (file: File | null) => {
      if (!file) return;
      setIsScanning(true);
      toast({ title: "Scanning Payment Plan...", description: "AI is analyzing the document."});
      try {
          const pdfDataUri = await fileToDataUri(file);
          const result = await scanPaymentPlan(pdfDataUri);
          
          const bookingDate = getValues('booking.bookingDate');
          const currentTotalPrice = totalPrice;

          const newMilestones = result.milestones.map((m, index) => {
            let calculatedDate = safeParseDate(m.date);
            if (!calculatedDate && bookingDate && m.name?.toLowerCase().includes('on booking')) {
                calculatedDate = bookingDate;
            }
            
            let finalAmount: number | null = null;
            let finalPercentage: number | null = null;

            if (m.percentage != null && m.percentage > 0) {
                finalPercentage = m.percentage;
                if (currentTotalPrice > 0) {
                    finalAmount = (currentTotalPrice * finalPercentage) / 100;
                }
            } else if (m.amount != null && m.amount > 0) {
                finalAmount = m.amount;
                if (currentTotalPrice > 0) {
                    finalPercentage = (finalAmount / currentTotalPrice) * 100;
                }
            }
            
            return {
                id: `milestone_scanned_${Date.now()}_${index}`,
                name: m.name,
                percentage: finalPercentage,
                date: calculatedDate,
                amountDue: finalAmount,
                taskType: 'Payment' as const,
                sequenceIndex: fields.length + index,
                completed: false, assignedTo: 'Buyer' as const,
                amountReceived: 0, reminderEnabled: false, reminderDays: null,
            };
        });

          setValue('booking.milestones', [...fields, ...newMilestones]);
          toast({ title: "Scan Complete", description: `${newMilestones.length} milestones were extracted and added.` });

      } catch (error) {
          const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
          toast({ title: "Scan Failed", description: errorMessage, variant: "destructive" });
      } finally {
          setIsScanning(false);
          if(fileInputRef.current) fileInputRef.current.value = "";
      }
  }

  return (
    <AccordionItem value="item-milestones" className="border rounded-lg bg-background overflow-hidden">
        <AccordionTrigger className="px-4 py-3 hover:no-underline [&[data-state=open]]:border-b">
            <h3 className="font-semibold text-base">Payment Plan</h3>
        </AccordionTrigger>
        <AccordionContent className="p-4 space-y-4">
            <div className="p-4 rounded-lg bg-muted/50">
                <p className="text-sm text-muted-foreground mb-2">
                    {bookingType === 'primary' 
                    ? "Populate the developer's payment plan here." 
                    : "Enter the original developer payment plan. You can then mark the stages paid by the seller."
                    }
                </p>
                <Button type="button" variant="outline" className="w-full" onClick={() => fileInputRef.current?.click()} disabled={isScanning}>
                    {isScanning ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <WandSparkles className="mr-2 h-4 w-4" />}
                    Scan Plan from Document
                </Button>
                <input type="file" ref={fileInputRef} className="hidden" accept="application/pdf,image/png,image/jpeg" onChange={(e) => handleFileSelect(e.target.files?.[0] || null)} />
            </div>
          
            {fields.length > 0 && (
                <div className="rounded-md border">
                <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                    <Table>
                        <TableHeader>
                        <TableRow>
                            <TableHead className="w-12"></TableHead>
                            <TableHead className="w-[40%]">Task Name</TableHead>
                            {bookingType === 'primary' && <TableHead className="w-[15%]">%</TableHead>}
                            <TableHead>Due Date</TableHead>
                            <TableHead className="w-[20%]">Amount</TableHead>
                            <TableHead>Action</TableHead>
                        </TableRow>
                        </TableHeader>
                        <TableBody>
                            <SortableContext items={fields} strategy={verticalListSortingStrategy}>
                                {fields.map((field, index) => (
                                    <SortableMilestoneRow
                                        key={field.id}
                                        milestone={field}
                                        index={index}
                                        handleRemoveMilestone={handleRemoveMilestone}
                                        totalPrice={totalPrice}
                                        bookingType={bookingType}
                                    />
                                ))}
                            </SortableContext>
                        </TableBody>
                        {bookingType === 'primary' && (
                        <TableFooter>
                          <TableRow>
                              <TableCell colSpan={2} className="font-semibold">Total</TableCell>
                              <TableCell className="font-semibold text-right pr-6">{totalPercentage.toFixed(2)}%</TableCell>
                              <TableCell colSpan={3}></TableCell>
                          </TableRow>
                        </TableFooter>
                        )}
                    </Table>
                </DndContext>
                </div>
            )}
            {bookingType === 'primary' && totalPercentage > 100.01 && (
                <Alert variant="destructive" className="mt-4">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>Warning: Exceeds 100%</AlertTitle>
                    <AlertDescription>The total milestone percentage is {totalPercentage.toFixed(2)}%. Please adjust the values.</AlertDescription>
                </Alert>
            )}
             <Button type="button" variant="outline" size="sm" onClick={addMilestoneRow}>
                <PlusCircle className="mr-2 h-4 w-4"/>
                Add Task
            </Button>
        </AccordionContent>
    </AccordionItem>
  );
}
