

"use client";

import { useMemo, useState, useRef, useEffect } from "react";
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Loader2, FileUp, FileText } from "lucide-react";
import { Separator } from "../ui/separator";
import { Switch } from "../ui/switch";
import { SearchableDatePicker } from "@/components/ui/searchable-date-picker";


const formSchema = z.object({
  projectName: z.string({ required_error: "Please select a project." }),
  stageName: z.string().optional(),
  markAsComplete: z.boolean().default(false),
  completionDate: z.date().optional(),
});

type FormSchemaType = z.infer<typeof formSchema>;

interface ProjectUpdateUploaderProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  projectName?: string | null;
}

export function ProjectUpdateUploader({ isOpen, onOpenChange, projectName }: ProjectUpdateUploaderProps) {
  const { bookings, addProjectUpdate, getMilestonesByProject } = useBookings();
  const { toast } = useToast();
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [formData, setFormData] = useState<FormSchemaType | null>(null);
  const [updateFile, setUpdateFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [projectMilestones, setProjectMilestones] = useState<string[]>([]);

  const projectNames = useMemo(() => {
    const names = new Set(bookings.map(b => b.projectInfo.name));
    return Array.from(names).sort();
  }, [bookings]);

  const form = useForm<FormSchemaType>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      markAsComplete: false,
    }
  });

  const selectedProject = form.watch('projectName');

  useEffect(() => {
    if (isOpen && projectName) {
      form.setValue('projectName', projectName);
    }
    if (!isOpen) {
        form.reset({ projectName: '', stageName: '', markAsComplete: false, completionDate: undefined });
        setUpdateFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }, [isOpen, projectName, form]);
  
  useEffect(() => {
    if (selectedProject) {
        setProjectMilestones(getMilestonesByProject(selectedProject));
    } else {
        setProjectMilestones([]);
    }
  }, [selectedProject, getMilestonesByProject, bookings]);


  const handleFileSelect = (file: File | null | undefined) => {
    if (!file || file.type !== "application/pdf") {
      toast({ title: "Invalid File", description: "Please select a PDF file.", variant: "destructive" });
      setUpdateFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setUpdateFile(file);
  };
  
  const onSubmit = (values: FormSchemaType) => {
    if (!updateFile) {
        toast({ title: "No File Selected", description: "Please select a PDF update file to upload.", variant: "destructive" });
        return;
    }
    setFormData(values);
    setIsConfirming(true);
  };

  const handleConfirmSubmit = async () => {
    if (!formData || !updateFile) return;

    setIsConfirming(false);
    setIsSubmitting(true);
    toast({ title: "Processing Update...", description: "Uploading file and analyzing content. This may take a moment." });

    try {
        const { projectName, stageName, markAsComplete, completionDate } = formData;
        const manualStage = stageName 
            ? { stageName, markAsComplete, completionDate: completionDate || new Date() } 
            : undefined;

        await addProjectUpdate(projectName, updateFile, manualStage);

        toast({ title: "Update Successful!", description: `${formData.projectName} milestones have been automatically updated.` });
        onOpenChange(false);
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        toast({ 
            title: "Update Failed", 
            description: errorMessage, 
            variant: "destructive" 
        });
    } finally {
        setIsSubmitting(false);
        setFormData(null);
    }
  };

  return (
    <>
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="md:max-w-2xl md:mx-auto">
            <SheetHeader>
                <SheetTitle>Upload Construction Update</SheetTitle>
                <SheetDescription>
                    Select a project and upload the developer's latest construction update PDF.
                </SheetDescription>
            </SheetHeader>
            <div className="py-4 max-h-[70vh] overflow-y-auto px-1">
                <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    <FormField
                        control={form.control}
                        name="projectName"
                        render={({ field }) => (
                        <FormItem>
                            <FormLabel>Project</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value || ''} disabled={!!projectName}>
                            <FormControl>
                                <SelectTrigger>
                                <SelectValue placeholder="Select a project" />
                                </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                {projectNames.map(name => (
                                <SelectItem key={name} value={name}>{name}</SelectItem>
                                ))}
                            </SelectContent>
                            </Select>
                            <FormMessage />
                        </FormItem>
                        )}
                    />
                    
                    <FormItem>
                        <FormLabel>Update PDF</FormLabel>
                        <FormControl>
                        <Button type="button" variant="outline" className="w-full" onClick={() => fileInputRef.current?.click()}>
                            <FileUp className="mr-2" /> {updateFile ? 'Replace PDF' : 'Select PDF'}
                        </Button>
                        </FormControl>
                        <input type="file" ref={fileInputRef} onChange={(e) => handleFileSelect(e.target.files?.[0])} className="hidden" accept="application/pdf"/>
                        {updateFile && <p className="text-sm text-muted-foreground mt-2 truncate flex items-center gap-2"><FileText className="h-4 w-4" /> Selected: {updateFile.name}</p>}
                    </FormItem>

                    <Separator className="my-6" />

                    <div className="space-y-2">
                        <FormLabel>Manual Stage Update (Optional)</FormLabel>
                        <p className="text-sm text-muted-foreground">Override AI detection by manually setting the project stage.</p>
                    </div>

                    <FormField
                        control={form.control}
                        name="stageName"
                        render={({ field }) => (
                        <FormItem>
                            <FormLabel>Current Construction Stage</FormLabel>
                            <Select 
                                onValueChange={field.onChange} 
                                value={field.value || ''}
                                disabled={projectMilestones.length === 0}
                            >
                            <FormControl>
                                <SelectTrigger>
                                <SelectValue placeholder={projectMilestones.length > 0 ? "Select a stage" : "No milestones found for this project"} />
                                </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                {projectMilestones.map(name => (
                                <SelectItem key={name} value={name}>{name}</SelectItem>
                                ))}
                            </SelectContent>
                            </Select>
                            <FormMessage />
                        </FormItem>
                        )}
                    />

                    {form.watch('stageName') && (
                        <>
                        <FormField
                            control={form.control}
                            name="markAsComplete"
                            render={({ field }) => (
                                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm mt-4 bg-background">
                                <div className="space-y-0.5">
                                    <FormLabel>Mark stage as complete?</FormLabel>
                                    <FormDescription>
                                    This will mark this milestone as complete for all bookings in this project.
                                    </FormDescription>
                                </div>
                                <FormControl>
                                    <Switch
                                    checked={field.value}
                                    onCheckedChange={field.onChange}
                                    />
                                </FormControl>
                                </FormItem>
                            )}
                        />
                        {form.watch('markAsComplete') && (
                             <FormField
                                control={form.control}
                                name="completionDate"
                                render={({ field }) => (
                                <FormItem className="flex flex-col pt-2">
                                    <FormLabel>Actual Completion Date</FormLabel>
                                    <FormDescription>
                                        When was this stage actually completed? Defaults to today if left blank.
                                    </FormDescription>
                                    <SearchableDatePicker date={field.value} setDate={field.onChange} />
                                    <FormMessage />
                                </FormItem>
                                )}
                            />
                        )}
                        </>
                    )}

                    <SheetFooter className="pt-4">
                        <SheetClose asChild>
                            <Button type="button" variant="ghost">Cancel</Button>
                        </SheetClose>
                        <Button type="submit" disabled={isSubmitting || !updateFile}>
                            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Upload and Process
                        </Button>
                    </SheetFooter>
                </form>
                </Form>
            </div>
        </SheetContent>
    </Sheet>
    <AlertDialog open={isConfirming} onOpenChange={setIsConfirming}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                <AlertDialogDescription>
                    This will apply the update to all bookings in the '{formData?.projectName}' project. 
                    {formData?.stageName && " The selected stage's status and date will be updated across all relevant bookings."}
                     This action cannot be undone.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel onClick={() => setFormData(null)}>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleConfirmSubmit}>
                    Yes, apply update
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
