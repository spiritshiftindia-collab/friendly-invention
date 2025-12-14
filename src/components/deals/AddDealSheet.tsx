
'use client';

import { useMemo, useState, useRef, useCallback } from 'react';
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useBookings } from '@/context/BookingContext';
import { useToast } from '@/hooks/use-toast';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  SheetClose,
} from "@/components/ui/sheet";
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Loader2, Mic } from 'lucide-react';
import { extractDealInfoFromText } from '@/ai/flows/extractDealInfoFromText';
import type { ExtractDealInfoFromTextOutput } from '@/lib/ai-types';

const formSchema = z.object({
    contactName: z.string().min(2, "Contact name is required."),
    dealType: z.enum(['buy', 'sell'], { required_error: "Please select a deal type."}),
    note: z.string().min(10, "Please provide a brief note about the deal."),
});

interface AddDealSheetProps {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
}

export function AddDealSheet({ isOpen, onOpenChange }: AddDealSheetProps) {
    const { addDeal } = useBookings();
    const { toast } = useToast();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isListening, setIsListening] = useState(false);
    const recognitionRef = useRef<any>(null);

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            contactName: "",
            dealType: "buy",
            note: "",
        },
    });

    const isBusy = isSubmitting || isListening;

    const populateFormFromAi = useCallback((data: ExtractDealInfoFromTextOutput) => {
        if (data.contactName) form.setValue('contactName', data.contactName, { shouldValidate: true });
        if (data.dealType) form.setValue('dealType', data.dealType, { shouldValidate: true });
        if (data.note) form.setValue('note', data.note, { shouldValidate: true });
        toast({ title: "Details Extracted!", description: "AI has filled the form from your voice. Please review." });
    }, [form, toast]);


    const startListening = useCallback(() => {
        const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (!SpeechRecognition) {
            toast({ title: "Voice Recognition Not Supported", variant: "destructive" });
            return;
        }

        if (recognitionRef.current) {
            recognitionRef.current.stop();
        }

        const recognition = new SpeechRecognition();
        recognition.lang = 'en-IN';
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;
        recognitionRef.current = recognition;

        setIsListening(true);
        recognition.start();

        recognition.onresult = async (event: any) => {
            const transcript = event.results[0][0].transcript;
            setIsListening(false);
            setIsSubmitting(true);
            toast({ title: "Processing your request...", description: "AI is extracting details." });

            try {
                const result = await extractDealInfoFromText({ text: transcript });
                populateFormFromAi(result);
            } catch (e) {
                toast({ title: "AI Error", description: "Could not process your voice command.", variant: "destructive"});
            } finally {
                setIsSubmitting(false);
            }
        };

        recognition.onend = () => setIsListening(false);
        recognition.onerror = (event: any) => {
            toast({ title: "Voice Recognition Error", description: event.error, variant: "destructive" });
            setIsListening(false);
        };
    }, [toast, populateFormFromAi]);

    const stopListening = () => {
        if (recognitionRef.current) {
            recognitionRef.current.stop();
        }
        setIsListening(false);
    };

    const handleDictateClick = () => {
        if (isListening) stopListening();
        else startListening();
    };

    async function onSubmit(values: z.infer<typeof formSchema>) {
        setIsSubmitting(true);
        try {
            toast({ title: "Analyzing Deal...", description: "AI is structuring the information."});
            const aiResult = await extractDealInfoFromText({ text: values.note });

            const finalDealData = {
                contactName: values.contactName,
                dealType: values.dealType,
                note: values.note,
                ...aiResult
            };

            await addDeal(finalDealData);
            toast({ title: "Deal Added!", description: `A new ${values.dealType} deal for ${values.contactName} has been created.`});
            form.reset();
            onOpenChange(false);
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
            toast({ title: "Failed to add deal", description: errorMessage, variant: "destructive" });
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <Sheet open={isOpen} onOpenChange={onOpenChange}>
            <SheetContent>
                <SheetHeader>
                    <SheetTitle>Quick Add Deal</SheetTitle>
                    <SheetDescription>
                        Capture a new lead or inventory item. The system will analyze your notes to structure the data.
                    </SheetDescription>
                </SheetHeader>
                <div className="py-4 max-h-[85vh] overflow-y-auto px-1">
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                            <FormField
                                control={form.control}
                                name="contactName"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Contact Name</FormLabel>
                                        <FormControl><Input placeholder="e.g., Rohan from the club" {...field} /></FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="dealType"
                                render={({ field }) => (
                                <FormItem className="space-y-3">
                                    <FormLabel>Deal Type</FormLabel>
                                    <FormControl>
                                        <RadioGroup onValueChange={field.onChange} defaultValue={field.value} className="flex gap-4 items-center">
                                            <FormItem className="flex items-center space-x-2"><FormControl><RadioGroupItem value="buy" /></FormControl><FormLabel>Buy Requirement</FormLabel></FormItem>
                                            <FormItem className="flex items-center space-x-2"><FormControl><RadioGroupItem value="sell" /></FormControl><FormLabel>Sell Requirement</FormLabel></FormItem>
                                        </RadioGroup>
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="note"
                                render={({ field }) => (
                                    <FormItem>
                                    <FormLabel>Requirement / Inventory Note</FormLabel>
                                    <FormControl><Textarea rows={6} placeholder="Type or dictate details: e.g., 'Wants 3BHK in Azure Residences, budget ~2 Cr, 1500-1600 sqft...'" {...field} /></FormControl>
                                    <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <SheetFooter className="flex-col-reverse sm:flex-row gap-2 pt-4">
                                <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={handleDictateClick} disabled={isBusy && !isListening}>
                                    {isListening ? (
                                        <>
                                            <Mic className="mr-2 h-4 w-4 animate-pulse text-red-500" />
                                            Listening...
                                        </>
                                    ) : (
                                        <>
                                            <Mic className="mr-2 h-4 w-4" />
                                            Dictate Note
                                        </>
                                    )}
                                </Button>
                                <Button type="submit" className="w-full sm:w-auto" disabled={isBusy}>
                                    {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                                    Add Deal
                                </Button>
                            </SheetFooter>
                        </form>
                    </Form>
                </div>
            </SheetContent>
        </Sheet>
    );
}
