
"use client";

import { useMemo, useState, useEffect } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRouter, useSearchParams } from "next/navigation";
import { useBookings } from "@/context/BookingContext";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { parseArea } from "@/lib/utils";
import type { Booking, CommissionInvoiceBooking, AgentCommissionStatus } from "@/lib/types";
import { useIsMobile } from "@/hooks/use-is-mobile";

// UI Components
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SearchableDatePicker } from "@/components/ui/searchable-date-picker";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import { Loader2, PlusCircle, Circle, CheckCircle, ChevronsRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Tabs, TabsList, TabsTrigger } from "../ui/tabs";


const invoiceBookingSchema = z.object({
  bookingId: z.string(),
  unitNumber: z.string(),
  buyerName: z.string(),
  totalCommissionDue: z.coerce.number(),
  commissionPaidToDate: z.coerce.number(),
  commissionToInvoice: z.coerce.number().min(0, "Cannot be negative"),
});

const formSchema = z.object({
  invoiceTitle: z.string().min(3, "Title must be at least 3 characters."),
  invoiceDate: z.date(),
  developerName: z.string().optional(),
  remarks: z.string().optional(),
  bookings: z.array(invoiceBookingSchema),
});

const GST_RATE = 0.18;

export function InvoiceForm() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { user } = useAuth();
    const { bookings, commissionInvoices, addCommissionInvoice, projects: allProjects, getAgentCommissionStatus, getBookingById } = useBookings();
    const { toast } = useToast();
    const isMobile = useIsMobile();

    const [selectedBookings, setSelectedBookings] = useState<Record<string, boolean>>({});
    const [projectFilter, setProjectFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState<AgentCommissionStatus | 'all'>('eligible');

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            invoiceTitle: "",
            developerName: "",
            remarks: "",
            invoiceDate: new Date(),
            bookings: [],
        }
    });

    const { fields, append, remove, update } = useFieldArray({
        control: form.control,
        name: "bookings",
        keyName: "key",
    });

    const projectNames = useMemo(() => Array.from(new Set(bookings.map(b => b.projectInfo.name))).sort(), [bookings]);

    const calculateCommission = (booking: Booking): number => {
        if (!user?.uid) return 0;
        const project = allProjects.find(p => p.name === booking.projectInfo.name);
        const commissionRule = booking.commission?.value ? booking.commission : project?.defaultCommission;
        if (!commissionRule) return 0;
        
        const agentSplit = commissionRule.agents.find(a => a.userId === user.uid);
        if (!agentSplit) return 0;
        
        const unitValue = booking.financials.netBasicCost ?? 0;
        let grossBookingCommission = 0;

        if (commissionRule.type === 'percentage' && commissionRule.value) {
            grossBookingCommission = (unitValue * commissionRule.value) / 100;
        } else if (commissionRule.type === 'fixed' && commissionRule.value) {
            grossBookingCommission = commissionRule.value;
        } else if (commissionRule.type === 'perSqFt' && commissionRule.perSqFtAreaType && commissionRule.value) {
            const area = parseArea(booking.unitInfo[commissionRule.perSqFtAreaType]);
            if(area) grossBookingCommission = area * commissionRule.value;
        }
        
        return (grossBookingCommission * agentSplit.sharePercentage) / 100;
    };

    const handleSelectBooking = (booking: Booking, checked: boolean) => {
        const existingIndex = fields.findIndex(f => f.bookingId === booking.id);
        
        if (checked && existingIndex === -1) {
            setSelectedBookings(prev => ({...prev, [booking.id]: true}));
            const totalCommissionDue = calculateCommission(booking);
            append({
                bookingId: booking.id,
                unitNumber: booking.unitInfo.number,
                buyerName: booking.buyerName,
                totalCommissionDue,
                commissionPaidToDate: 0, // Simplified for now
                commissionToInvoice: totalCommissionDue,
            }, { shouldFocus: false });
        } else if (!checked && existingIndex !== -1) {
             setSelectedBookings(prev => {
                const newSelection = { ...prev };
                delete newSelection[booking.id];
                return newSelection;
            });
            remove(existingIndex);
        }
    };

    useEffect(() => {
        const preselectBookingId = searchParams.get('bookingId');
        if (preselectBookingId) {
            const booking = getBookingById(preselectBookingId);
            if (booking) {
                // Check if it's not already in the form to prevent duplicates
                const isAlreadyInForm = fields.some(f => f.bookingId === preselectBookingId);
                if (!isAlreadyInForm) {
                    handleSelectBooking(booking, true);
                }
                 // Clean the URL to prevent re-triggering on refresh
                router.replace('/invoices/create', { scroll: false });
            }
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchParams, getBookingById, fields]);


    const uninvoicedBookings = useMemo(() => {
        if (!user?.uid) return [];

        const bookingIdsInFinalInvoices = new Set<string>();
        commissionInvoices
            .filter(inv => inv.status === 'submitted' || inv.status === 'paid')
            .forEach(inv => {
                inv.bookings.forEach(b => bookingIdsInFinalInvoices.add(b.bookingId));
            });

        return bookings
            .map(b => {
                const project = allProjects.find(p => p.name === b.projectInfo.name);
                const agent = b.commission?.agents.find(a => a.userId === user.uid);
                return {
                    ...b,
                    derivedStatus: agent ? getAgentCommissionStatus(b, agent.id, project) : 'pending_release',
                };
            })
            .filter(b => {
                if (b.derivedStatus === 'paid') return false; // Never show paid commissions
                
                if (projectFilter !== 'all' && b.projectInfo.name !== projectFilter) return false;
                
                if (statusFilter !== 'all' && b.derivedStatus !== statusFilter) return false;
                
                const isAlreadyInvoiced = bookingIdsInFinalInvoices.has(b.id);
                return !isAlreadyInvoiced;
            });
    }, [bookings, user?.uid, projectFilter, statusFilter, commissionInvoices, allProjects, getAgentCommissionStatus]);
    
    const invoiceSummary = useMemo(() => {
        const subtotal = form.getValues('bookings').reduce((acc, b) => acc + b.commissionToInvoice, 0);
        const gstAmount = subtotal * GST_RATE;
        const totalAmount = subtotal + gstAmount;
        return { subtotal, gstAmount, totalAmount };
    }, [form.watch('bookings')]);

    const onSubmit = async (values: z.infer<typeof formSchema>) => {
        if (!user) {
            toast({ title: "You must be logged in.", variant: "destructive" });
            return;
        }
        if (values.bookings.length === 0) {
            toast({ title: "No bookings selected", description: "Please add at least one booking to the invoice.", variant: "destructive" });
            return;
        }

        try {
            await addCommissionInvoice({
                userId: user.uid,
                invoiceTitle: values.invoiceTitle,
                invoiceDate: values.invoiceDate,
                status: 'draft',
                subtotal: invoiceSummary.subtotal,
                gstAmount: invoiceSummary.gstAmount,
                totalAmount: invoiceSummary.totalAmount,
                developerName: values.developerName,
                remarks: values.remarks,
                bookings: values.bookings,
                totalPaid: 0,
                balanceDue: invoiceSummary.totalAmount,
                paymentStatus: 'unpaid',
                payments: [],
            });

            toast({ title: "Invoice Saved as Draft", description: "You can find it in the Invoices section."});
            router.push("/invoices");
        } catch(error) {
            console.error("Failed to save invoice:", error);
            const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
            toast({ title: "Save Failed", description: errorMessage, variant: "destructive" });
        }
    };
    
    const statusConfig: Record<AgentCommissionStatus, { label: string; color: string; icon: React.ReactNode }> = {
        pending_release: { label: "Pending", color: "bg-slate-100 text-slate-800", icon: <Circle className="mr-2 h-3 w-3" /> },
        eligible: { label: "Eligible", color: "bg-amber-100 text-amber-800", icon: <ChevronsRight className="mr-2 h-3 w-3" /> },
        paid: { label: "Paid", color: "bg-green-100 text-green-800", icon: <CheckCircle className="mr-2 h-3 w-3" /> },
    };


    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
                <Card>
                    <CardHeader>
                        <CardTitle>Invoice Details</CardTitle>
                    </CardHeader>
                    <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <FormField control={form.control} name="invoiceTitle" render={({ field }) => (
                            <FormItem>
                                <FormLabel>Invoice Title</FormLabel>
                                <FormControl><Input placeholder="e.g. Q3 Commission Invoice" {...field} /></FormControl>
                                <FormMessage />
                            </FormItem>
                        )} />
                        <FormField control={form.control} name="invoiceDate" render={({ field }) => (
                            <FormItem className="flex flex-col">
                                <FormLabel>Invoice Date</FormLabel>
                                <FormControl><SearchableDatePicker date={field.value} setDate={field.onChange} /></FormControl>
                                <FormMessage />
                            </FormItem>
                        )} />
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Select Bookings</CardTitle>
                        <CardDescription>Choose which bookings to add to this invoice.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="flex flex-col sm:flex-row gap-4 mb-4">
                            <div className="flex-grow">
                                <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
                                    <TabsList className="grid w-full grid-cols-3">
                                        <TabsTrigger value="eligible">Eligible</TabsTrigger>
                                        <TabsTrigger value="pending_release">Pending</TabsTrigger>
                                        <TabsTrigger value="all">All Un-invoiced</TabsTrigger>
                                    </TabsList>
                                </Tabs>
                            </div>
                            <Select value={projectFilter} onValueChange={setProjectFilter}>
                                <SelectTrigger className="w-full sm:w-[250px]"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Projects</SelectItem>
                                    {projectNames.map(name => <SelectItem key={name} value={name}>{name}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        {isMobile ? (
                            <div className="space-y-4">
                                {uninvoicedBookings.length > 0 ? uninvoicedBookings.map(b => {
                                    const statusInfo = statusConfig[b.derivedStatus];
                                    return (
                                        <div key={b.id} data-state={selectedBookings[b.id] && "selected"} className="p-4 border rounded-lg data-[state=selected]:bg-muted/50 flex items-start gap-4">
                                            <Checkbox
                                                checked={selectedBookings[b.id] || false}
                                                onCheckedChange={(checked) => handleSelectBooking(b, !!checked)}
                                                className="mt-1"
                                            />
                                            <div className="flex-grow space-y-1">
                                                <p className="font-semibold">{b.projectInfo.name} - {b.unitInfo.number}</p>
                                                <p className="text-sm text-muted-foreground">{b.buyerName}</p>
                                                <div className="flex justify-between items-center pt-2 border-t mt-2">
                                                    <Badge variant='outline' className={cn("border-transparent", statusInfo.color)}>
                                                        {statusInfo.icon}
                                                        {statusInfo.label}
                                                    </Badge>
                                                    <p className="font-medium">₹{calculateCommission(b).toLocaleString()}</p>
                                                </div>
                                            </div>
                                        </div>
                                    )
                                }) : (
                                    <p className="text-center py-6 text-muted-foreground">No bookings match the selected filters.</p>
                                )}
                            </div>
                        ) : (
                        <div className="rounded-md border max-h-64 overflow-y-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-12"></TableHead>
                                        <TableHead>Project</TableHead>
                                        <TableHead>Unit</TableHead>
                                        <TableHead>Buyer</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">Commission</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {uninvoicedBookings.length > 0 ? uninvoicedBookings.map(b => {
                                        const statusInfo = statusConfig[b.derivedStatus];
                                        return (
                                            <TableRow key={b.id} data-state={selectedBookings[b.id] && "selected"}>
                                                <TableCell>
                                                    <Checkbox
                                                        checked={selectedBookings[b.id] || false}
                                                        onCheckedChange={(checked) => handleSelectBooking(b, !!checked)}
                                                    />
                                                </TableCell>
                                                <TableCell>{b.projectInfo.name}</TableCell>
                                                <TableCell>{b.unitInfo.number}</TableCell>
                                                <TableCell>{b.buyerName}</TableCell>
                                                <TableCell>
                                                    <Badge variant='outline' className={cn("border-transparent", statusInfo.color)}>
                                                        {statusInfo.icon}
                                                        {statusInfo.label}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-right font-medium">₹{calculateCommission(b).toLocaleString()}</TableCell>
                                            </TableRow>
                                        )
                                    }) : (
                                        <TableRow><TableCell colSpan={6} className="h-24 text-center">No bookings match the selected filters.</TableCell></TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                        )}
                    </CardContent>
                </Card>

                {fields.length > 0 && (
                    <Card>
                        <CardHeader>
                            <CardTitle>Invoice Preview</CardTitle>
                        </CardHeader>
                        <CardContent>
                             <div className="rounded-md border">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Unit</TableHead>
                                            <TableHead>Buyer</TableHead>
                                            <TableHead>Total Due</TableHead>
                                            <TableHead>Amount to Invoice</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {fields.map((field, index) => (
                                            <TableRow key={field.key}>
                                                <TableCell>{field.unitNumber}</TableCell>
                                                <TableCell>{field.buyerName}</TableCell>
                                                <TableCell>₹{field.totalCommissionDue.toLocaleString()}</TableCell>
                                                <TableCell>
                                                    <FormField control={form.control} name={`bookings.${index}.commissionToInvoice`} render={({ field: formField }) => (
                                                        <Input type="number" {...formField} value={formField.value ?? ''} onChange={e => formField.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} className="text-right" />
                                                    )} />
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                             </div>
                        </CardContent>
                        <CardFooter className="bg-muted/50 p-4 justify-end text-right">
                           <div className="w-full max-w-xs space-y-2 ml-auto">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Subtotal</span>
                                    <span>₹{invoiceSummary.subtotal.toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">GST (18%)</span>
                                    <span>₹{invoiceSummary.gstAmount.toLocaleString()}</span>
                                </div>
                                <Separator/>
                                <div className="flex justify-between font-bold text-lg">
                                    <span>Total Invoice</span>
                                    <span>₹{invoiceSummary.totalAmount.toLocaleString()}</span>
                                </div>
                            </div>
                        </CardFooter>
                    </Card>
                )}
                
                <div className="flex justify-end gap-2">
                    <Button variant="ghost" type="button" onClick={() => router.back()}>Cancel</Button>
                    <Button type="submit" disabled={form.formState.isSubmitting}>
                        {form.formState.isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Save as Draft
                    </Button>
                </div>
            </form>
        </Form>
    );
}
