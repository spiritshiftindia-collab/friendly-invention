
'use client';

import { useMemo, useState, useRef, useCallback } from 'react';
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useBookings } from '@/context/BookingContext';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Handshake, Loader2, Search, Mic } from 'lucide-react';
import { DealCard } from '@/components/deals/DealCard';
import type { Deal, PropertyCategory } from '@/lib/types';
import { extractDealInfoFromText } from '@/ai/flows/extractDealInfoFromText';
import { DealsFilters, type DealFiltersState } from '@/components/deals/DealsFilters';


const formSchema = z.object({
    contactName: z.string().min(2, "Contact name is required."),
    dealType: z.enum(['buy', 'sell'], { required_error: "Please select a deal type."}),
    note: z.string().min(10, "Please provide a brief note about the deal."),
});

function QuickAddDeal() {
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

    const populateFormFromAi = useCallback((data: z.infer<typeof import('@/lib/ai-types').ExtractDealInfoFromTextOutputSchema>) => {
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
            setIsSubmitting(true); // Re-use submitting state for AI processing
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
            // Always run AI extraction on the note text, whether typed or dictated.
            toast({ title: "Analyzing Deal...", description: "AI is structuring the information."});
            const aiResult = await extractDealInfoFromText({ text: values.note });

            // Merge AI results with the form values. AI results take precedence for structured fields.
            const finalDealData = {
                contactName: values.contactName,
                dealType: values.dealType,
                note: values.note,
                ...aiResult
            };

            await addDeal(finalDealData);
            toast({ title: "Deal Added!", description: `A new ${values.dealType} deal for ${values.contactName} has been created.`});
            form.reset();
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
            toast({ title: "Failed to add deal", description: errorMessage, variant: "destructive" });
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <Card>
            <CardContent className="p-6">
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
                        </div>
                        <FormField
                            control={form.control}
                            name="note"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>Requirement / Inventory Note</FormLabel>
                                <FormControl><Textarea placeholder="Type or dictate details: e.g., 'Wants 3BHK in Azure Residences, budget ~2 Cr, 1500-1600 sqft...'" {...field} /></FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                        />
                        <div className="flex justify-end gap-2">
                             <Button type="button" variant="outline" onClick={handleDictateClick} disabled={isBusy && !isListening}>
                                {isListening ? (
                                    <>
                                        <Mic className="mr-2 h-4 w-4 animate-pulse text-red-500" />
                                        Listening...
                                    </>
                                ) : (
                                    <>
                                        <Mic className="mr-2 h-4 w-4" />
                                        Dictate Deal
                                    </>
                                )}
                            </Button>
                            <Button type="submit" disabled={isBusy}>
                                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                                Add Deal
                            </Button>
                        </div>
                    </form>
                </Form>
            </CardContent>
        </Card>
    );
}

export default function DealsPage() {
    const { deals, isLoading } = useBookings();
    const [activeTab, setActiveTab] = useState<'buyers' | 'sellers'>('buyers');
    const [filters, setFilters] = useState<DealFiltersState>({
        searchTerm: '',
        budget: { min: undefined, max: undefined },
        size: { min: undefined, max: undefined },
        propertyCategory: 'all',
        bhk: [],
        location: '',
    });

    const filteredDeals = useMemo(() => {
        if (!deals) return [];
        
        const lowercasedSearch = filters.searchTerm.toLowerCase();
        const typeFilter = activeTab === 'buyers' ? 'buy' : 'sell';

        return deals.filter(deal => {
            const matchesType = deal.dealType === typeFilter;
            if (!matchesType) return false;

            if (filters.propertyCategory !== 'all' && deal.propertyCategory !== filters.propertyCategory) {
                return false;
            }
            
            const lowercasedLocationFilter = filters.location.toLowerCase();
            if (filters.location && 
                !(deal.location?.toLowerCase().includes(lowercasedLocationFilter) ||
                  deal.city?.toLowerCase().includes(lowercasedLocationFilter) ||
                  deal.state?.toLowerCase().includes(lowercasedLocationFilter))) {
                return false;
            }

            if (filters.bhk.length > 0 && !filters.bhk.includes(deal.bhk || 0)) {
                return false;
            }

            if (filters.budget.min && (deal.budget?.max ?? deal.budget?.min ?? 0) < filters.budget.min) {
                return false;
            }
             if (filters.budget.max && (deal.budget?.min ?? deal.budget?.max ?? Infinity) > filters.budget.max) {
                return false;
            }
            
            if (filters.size.min && (deal.size?.max ?? deal.size?.min ?? 0) < filters.size.min) {
                return false;
            }
             if (filters.size.max && (deal.size?.min ?? deal.size?.max ?? Infinity) > filters.size.max) {
                return false;
            }

            if (!filters.searchTerm) return true;
            
            const matchesSearch =
              deal.contactName.toLowerCase().includes(lowercasedSearch) ||
              deal.note.toLowerCase().includes(lowercasedSearch) ||
              (deal.projectName && deal.projectName.toLowerCase().includes(lowercasedSearch)) ||
              (deal.propertyType && deal.propertyType.toLowerCase().includes(lowercasedSearch)) ||
              (deal.bhk && `${deal.bhk}bhk`.includes(lowercasedSearch));

            return matchesSearch;
        });
    }, [deals, filters, activeTab]);

    if (isLoading) {
        return <div className="flex justify-center items-center h-64"><Loader2 className="h-8 w-8 animate-spin" /></div>
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold font-headline text-foreground flex items-center gap-2">
                    <Handshake className="h-6 w-6" />
                    Deals Hub
                </h1>
                <p className="text-sm text-muted-foreground">
                    Capture and manage all your pre-booking inquiries and inventory in one place.
                </p>
            </div>
            
            <QuickAddDeal />
            
            <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as any)}>
                <div className="flex flex-col sm:flex-row gap-4 justify-between items-center">
                    <TabsList>
                        <TabsTrigger value="buyers">Buyers ({deals?.filter(d => d.dealType === 'buy').length || 0})</TabsTrigger>
                        <TabsTrigger value="sellers">Sellers ({deals?.filter(d => d.dealType === 'sell').length || 0})</TabsTrigger>
                    </TabsList>
                    <div className="relative w-full sm:w-auto flex-grow sm:flex-grow-0 sm:max-w-xs">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input 
                            placeholder={`Search ${activeTab}...`} 
                            className="pl-10" 
                            value={filters.searchTerm}
                            onChange={(e) => setFilters(prev => ({...prev, searchTerm: e.target.value}))}
                        />
                    </div>
                     <DealsFilters filters={filters} setFilters={setFilters} />
                </div>

                <TabsContent value="buyers" className="mt-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredDeals.map(deal => <DealCard key={deal.id} deal={deal} />)}
                    </div>
                     {filteredDeals.length === 0 && <p className="text-center text-muted-foreground py-10">No buy requirements found.</p>}
                </TabsContent>
                 <TabsContent value="sellers" className="mt-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredDeals.map(deal => <DealCard key={deal.id} deal={deal} />)}
                    </div>
                    {filteredDeals.length === 0 && <p className="text-center text-muted-foreground py-10">No sell requirements found.</p>}
                </TabsContent>
            </Tabs>
        </div>
    )
}
