
"use client";

import React, { useState, useEffect, useMemo } from "react";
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
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2, UserCheck, Trash2, Merge, Edit } from "lucide-react";
import type { Project } from "@/lib/types";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";
import { cn } from "@/lib/utils";

const formSchema = z.object({
  masterProjectId: z.string({ required_error: "Please select a master project." }),
  finalProjectName: z.string().min(2, "Project name is required."),
});

type FormSchemaType = z.infer<typeof formSchema>;

interface MergeProjectsSheetProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  projects: Project[];
}

export function MergeProjectsSheet({ isOpen, onOpenChange, projects }: MergeProjectsSheetProps) {
  const { mergeProjects, bookings } = useBookings();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const isSingleProjectEdit = projects.length === 1;
  const title = isSingleProjectEdit ? "Rename Project" : "Merge Duplicate Projects";
  const description = isSingleProjectEdit 
    ? "Update the name of this project. This will be reflected in all associated bookings."
    : "Select a master project, confirm the final name, and merge. All bookings will be reassigned. This action is permanent.";
  const buttonText = isSingleProjectEdit ? "Save Name" : "Confirm Merge";
  const buttonIcon = isSingleProjectEdit ? <Edit className="mr-2 h-4 w-4" /> : <Merge className="mr-2 h-4 w-4" />;

  const form = useForm<FormSchemaType>({
    resolver: zodResolver(formSchema),
  });
  
  const projectBookingCounts = useMemo(() => {
    const counts = new Map<string, number>();
    projects.forEach(p => {
        const count = bookings.filter(b => b.projectInfo.name === p.name).length;
        counts.set(p.id, count);
    });
    return counts;
  }, [projects, bookings]);

  useEffect(() => {
    if (isOpen && projects.length > 0) {
      // If there's only one project, it's an edit. If multiple, find the one with most bookings.
      const bestProject = projects.length === 1 
        ? projects[0]
        : [...projects].sort((a,b) => (projectBookingCounts.get(b.id) ?? 0) - (projectBookingCounts.get(a.id) ?? 0))[0];
      
      form.reset({
        masterProjectId: bestProject.id,
        finalProjectName: bestProject.name,
      });
    }
  }, [isOpen, projects, form, projectBookingCounts]);
  
  const masterProjectId = form.watch("masterProjectId");

  const handleSelectMaster = (projectId: string) => {
    form.setValue("masterProjectId", projectId, { shouldValidate: true });
    const selectedProject = projects.find(p => p.id === projectId);
    if (selectedProject) {
        form.setValue("finalProjectName", selectedProject.name);
    }
  }

  const onSubmit = async (values: FormSchemaType) => {
    setIsSubmitting(true);
    try {
        const masterProject = projects.find(p => p.id === values.masterProjectId);
        if (!masterProject) throw new Error("Master project not found");

        const projectsToDelete = projects.filter(p => p.id !== values.masterProjectId);
        
        await mergeProjects(
            {...masterProject, name: values.finalProjectName }, 
            projectsToDelete
        );
        
        toast({
          title: `Project ${isSingleProjectEdit ? 'Renamed' : 'Merged'}!`,
          description: `All relevant bookings have been updated to "${values.finalProjectName}".`,
        });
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
  
  const projectsToDeleteCount = projects.length - 1;

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="md:max-w-2xl w-full">
            <SheetHeader>
                <SheetTitle>{title}</SheetTitle>
                <SheetDescription>
                    {description}
                </SheetDescription>
            </SheetHeader>
            <div className="py-4 max-h-[85vh] overflow-y-auto px-1">
                 <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* Left Side: Profile Selection */}
                            {!isSingleProjectEdit && (
                                <div className="space-y-4">
                                    <FormLabel>1. Select Master Project</FormLabel>
                                    <RadioGroup value={masterProjectId} onValueChange={handleSelectMaster}>
                                        {projects.map(project => (
                                            <FormItem key={project.id} className="flex items-start space-x-3 space-y-0 rounded-md border p-3">
                                                <FormControl><RadioGroupItem value={project.id}/></FormControl>
                                                <div className="text-sm">
                                                    <FormLabel className="font-semibold">{project.name}</FormLabel>
                                                    <p className="text-xs text-muted-foreground">{projectBookingCounts.get(project.id) ?? 0} booking(s)</p>
                                                </div>
                                            </FormItem>
                                        ))}
                                    </RadioGroup>
                                </div>
                            )}

                            {/* Right Side: Final Profile Editor */}
                            <div className={cn("space-y-4", isSingleProjectEdit && "col-span-2")}>
                                <FormLabel>{isSingleProjectEdit ? "Project Name" : "2. Confirm Final Name"}</FormLabel>
                                <div className="space-y-3 rounded-md border p-4 bg-muted/50">
                                     <FormField control={form.control} name="finalProjectName" render={({ field }) => (<FormItem><FormLabel className="text-xs">Project Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
                                </div>
                            </div>
                        </div>

                        <SheetFooter className="pt-4 flex-col sm:flex-row sm:justify-between">
                            {projectsToDeleteCount > 0 ? (
                                <div className="text-sm text-destructive flex items-center gap-2">
                                    <Trash2 className="h-4 w-4" />
                                    <span>{projectsToDeleteCount} project(s) will be deleted.</span>
                                </div>
                            ) : <div></div>}
                            <div className="flex gap-2 justify-end">
                                <SheetClose asChild>
                                    <Button type="button" variant="ghost">Cancel</Button>
                                </SheetClose>
                                <Button type="submit" disabled={isSubmitting}>
                                    {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : buttonIcon}
                                    {buttonText}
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
