
"use client";

import { useMemo, useState, useRef } from "react";
import type { Booking, Document as DocType, SignatureStatus, SignatureAnalysis, Buyer } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Download, CheckCircle2, Circle, Upload, FileText, MoreHorizontal, ShieldCheck, UserCheck, Users, Loader2, AlertTriangle, Info, FileUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { useBookings } from "@/context/BookingContext";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-is-mobile";


const primarySaleDocNames = [
    "Application Form",
    "Builder Buyer Agreement",
    "Allotment Letter",
    "Sale Deed"
];

const resaleDocNames = [
    "Agreement to Sell",
    "Original Allotment Letter",
    "Developer NOC",
    "Final Sale Deed"
];

const statusConfig: Record<SignatureStatus, { label: string; icon: React.ReactNode; color: string }> = {
    'Pending Upload': { label: 'Pending Upload', icon: <Circle className="h-3 w-3" />, color: 'text-slate-500' },
    'Draft Uploaded': { label: 'Draft Uploaded', icon: <FileText className="h-3 w-3" />, color: 'text-slate-600' },
    'Sent to Buyer': { label: 'Sent to Buyer', icon: <UserCheck className="h-3 w-3" />, color: 'text-blue-600' },
    'Signed by Buyer': { label: 'Signed by Buyer', icon: <UserCheck className="h-3 w-3" />, color: 'text-blue-600' },
    'Signed by Developer': { label: 'Signed by Developer', icon: <ShieldCheck className="h-3 w-3" />, color: 'text-indigo-600' },
    'Fully Executed': { label: 'Fully Executed', icon: <CheckCircle2 className="h-3 w-3" />, color: 'text-green-600' },
    'Rejected': { label: 'Rejected', icon: <AlertTriangle className="h-3 w-3" />, color: 'text-red-600' }
};

export function DocumentManager({ booking }: { booking: Booking }) {
    const { uploadAndAnalyzeDocument, updateDocumentStatus, getBuyerById, addMilestone } = useBookings();
    const { toast } = useToast();
    const [uploadingDoc, setUploadingDoc] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const originalDocInputRef = useRef<HTMLInputElement>(null);
    const isMobile = useIsMobile();
    
    const standardDocNames = useMemo(() => booking.bookingType === 'resale' ? resaleDocNames : primarySaleDocNames, [booking.bookingType]);

    const handleFileSelect = async (docName: string, file: File | null) => {
        if (!file) return;
        if (file.type !== "application/pdf") {
            toast({ title: "Invalid File Type", description: "Please upload a PDF.", variant: "destructive" });
            return;
        }

        const buyer = await getBuyerById(booking.buyerId);
        if (!buyer) {
            toast({ title: "Upload Failed", description: "Could not find buyer information for this booking.", variant: "destructive" });
            return;
        }

        setUploadingDoc(docName);
        try {
            await uploadAndAnalyzeDocument(booking.id, docName, file, buyer);
            toast({ title: "Upload & Analysis Complete", description: `"${docName}" has been analyzed and its status updated.` });
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
            toast({ title: "Upload Failed", description: errorMessage, variant: "destructive" });
        } finally {
            setUploadingDoc(null);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    const handleOriginalDocUpload = async (file: File | null) => {
        if (!file) return;
        if (file.type !== "application/pdf") {
            toast({ title: "Invalid File Type", description: "Please upload a PDF.", variant: "destructive" });
            return;
        }
        setUploadingDoc("Original Allotment Letter");
        toast({ title: "Scanning original document...", description: "AI is extracting the payment plan."});
        try {
            // This would call a new service function
            const { scanPaymentPlan, addMilestone } = await import('@/services/pdf-parser');
            
            const pdfDataUri = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result as string);
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });

            const { milestones: extractedMilestones } = await scanPaymentPlan(pdfDataUri);
            
            if (extractedMilestones.length === 0) {
                throw new Error("Could not find a payment plan in the document.");
            }

            let liabilityToOffset = booking.resaleDetails?.developerLiabilityAssumed || 0;

            const newMilestones = extractedMilestones.map((m, index) => {
                let amountDue = m.amount || 0;
                if (!amountDue && m.percentage && booking.resaleDetails?.previousOwnerPurchasePrice) {
                    amountDue = (booking.resaleDetails.previousOwnerPurchasePrice * m.percentage) / 100;
                }
                
                const isPaidBySeller = liabilityToOffset > 0;
                const paidAmount = isPaidBySeller ? Math.min(liabilityToOffset, amountDue) : 0;
                liabilityToOffset -= paidAmount;

                return {
                    name: m.name,
                    date: m.date ? new Date(m.date) : null,
                    taskType: 'Payment' as const,
                    amountDue: amountDue,
                    amountReceived: paidAmount,
                    completed: isPaidBySeller && amountDue > 0 && liabilityToOffset >= 0,
                    paidBy: isPaidBySeller ? 'previous_owner' as const : 'new_owner' as const,
                    sequenceIndex: index,
                    percentage: m.percentage || null,
                    assignedTo: 'Buyer' as const,
                    reminderEnabled: false,
                    reminderDays: null,
                };
            });
            
            await addMilestone(booking.id, newMilestones);
            
            // Also "upload" the document itself
            await uploadAndAnalyzeDocument(booking.id, "Original Allotment Letter", file, (await getBuyerById(booking.buyerId))!);

            toast({ title: "Original Plan Added", description: "Payment milestones have been populated from the document."});

        } catch (error) {
             const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
            toast({ title: "Processing Failed", description: errorMessage, variant: "destructive" });
        } finally {
            setUploadingDoc(null);
        }
    }
    
    const onStatusChange = (docId: string, newStatus: SignatureStatus) => {
        updateDocumentStatus(booking.id, docId, newStatus);
        toast({ title: "Status Updated", description: "The document status has been manually updated."});
    };

    const documentsInOrder = useMemo(() => {
        const docMap = new Map<string, DocType>();
        (booking.documents || []).forEach(doc => docMap.set(doc.name, doc));

        // Start with placeholders for all standard documents
        const finalDocs = standardDocNames.map(name => {
            if (docMap.has(name)) {
                return docMap.get(name)!;
            }
            return {
                id: `placeholder-${name.replace(/\s+/g, '-')}`,
                name,
                status: 'Pending Upload' as SignatureStatus,
                url: '',
                uploadedAt: new Date(),
            };
        });

        // Special handling for Application Form to see if it was uploaded at creation
        if (booking.bookingType !== 'resale') {
            const appFormIndex = finalDocs.findIndex(doc => doc.name === "Application Form");
            if (appFormIndex !== -1 && booking.applicationForm?.url) {
                finalDocs[appFormIndex] = {
                    ...finalDocs[appFormIndex],
                    id: 'application-form',
                    url: booking.applicationForm.url,
                    status: 'Fully Executed', // If it exists, it's considered done
                    uploadedAt: booking.bookingDate || new Date(),
                };
            }
        }
        
        return finalDocs;

    }, [booking, standardDocNames]);
    
    if (isMobile === undefined) {
      return null;
    }

    const renderContent = () => {
        if (isMobile) {
            return (
                <div className="p-4 space-y-4">
                    {documentsInOrder.map(doc => {
                        const config = statusConfig[doc.status] || statusConfig['Pending Upload'];
                        const isUploading = uploadingDoc === doc.name;
                        return (
                            <Card key={doc.id} className="bg-muted/50">
                                <CardContent className="p-4">
                                    <div className="flex justify-between items-start gap-2">
                                        <p className="font-semibold">{doc.name}</p>
                                        <Badge variant="outline" className={cn("border-transparent font-semibold", config.color)}>
                                            <div className="flex items-center gap-1.5">
                                                {isUploading ? <Loader2 className="h-3 w-3 animate-spin" /> : config.icon}
                                                {isUploading ? "Analyzing..." : config.label}
                                            </div>
                                        </Badge>
                                    </div>
                                    <div className="flex justify-end gap-2 mt-4">
                                        {doc.url && (
                                            <Button asChild variant="ghost" size="sm">
                                                <a href={doc.url} target="_blank" rel="noopener noreferrer"><Download className="h-4 w-4 mr-2" />Download</a>
                                            </Button>
                                        )}
                                        <Button variant="secondary" size="sm" onClick={() => { fileInputRef.current!.dataset.docName = doc.name; fileInputRef.current?.click(); }} disabled={isUploading || doc.name === 'Application Form'}>
                                            <Upload className="h-4 w-4 mr-2" />Upload
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        )
                    })}
                </div>
            )
        }

        return (
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead className="w-[30%]">Document Name</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>AI Analysis</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {documentsInOrder.map(doc => {
                        const config = statusConfig[doc.status] || statusConfig['Pending Upload'];
                        const isUploading = uploadingDoc === doc.name;
                        
                        return (
                            <TableRow key={doc.id}>
                                <TableCell className="font-medium">{doc.name}</TableCell>
                                <TableCell>
                                    <Badge variant="outline" className={cn("border-transparent font-semibold", config.color)}>
                                        <div className="flex items-center gap-1.5">
                                            {isUploading ? <Loader2 className="h-3 w-3 animate-spin" /> : config.icon}
                                            {isUploading ? "Analyzing..." : config.label}
                                        </div>
                                    </Badge>
                                </TableCell>
                                <TableCell>
                                    {doc.analysis ? (
                                         <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                            <Users className="h-4 w-4 text-green-600" />
                                            <span className="truncate" title={doc.analysis.detectedSigners.join(', ')}>
                                                {doc.analysis.detectedSigners.join(', ')}
                                            </span>
                                        </div>
                                    ) : (
                                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                            <Info className="h-4 w-4" />
                                            <span>No analysis data</span>
                                        </div>
                                    )}
                                </TableCell>
                                <TableCell className="text-right">
                                    <div className="flex justify-end gap-1">
                                        {doc.url ? (
                                            <Button asChild variant="ghost" size="icon">
                                                <a href={doc.url} target="_blank" rel="noopener noreferrer" aria-label="View receipt"><Download className="h-4 w-4" /></a>
                                            </Button>
                                        ) : <div className="w-9 h-9" />}
                                        <Button variant="ghost" size="icon" onClick={() => { fileInputRef.current!.dataset.docName = doc.name; fileInputRef.current?.click(); }} disabled={isUploading || (booking.bookingType !== 'resale' && doc.name === 'Application Form')}>
                                            <Upload className="h-4 w-4" />
                                        </Button>
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent>
                                                <DropdownMenuSeparator />
                                                <DropdownMenuItem onSelect={() => onStatusChange(doc.id, 'Draft Uploaded')}>Set as Draft</DropdownMenuItem>
                                                <DropdownMenuItem onSelect={() => onStatusChange(doc.id, 'Signed by Buyer')}>Set as Buyer Signed</DropdownMenuItem>
                                                <DropdownMenuItem onSelect={() => onStatusChange(doc.id, 'Fully Executed')}>Set as Fully Executed</DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </div>
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        )
    }

    const needsOriginalDocUpload = booking.bookingType === 'resale' && booking.milestones.length === 0;

    return (
        <Card className="shadow-lg">
            <CardHeader>
                <div className="flex justify-between items-center">
                    <CardTitle>Document Manager</CardTitle>
                    {needsOriginalDocUpload && (
                        <Button variant="outline" size="sm" onClick={() => originalDocInputRef.current?.click()} disabled={!!uploadingDoc}>
                            {uploadingDoc === "Original Allotment Letter" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileUp className="mr-2 h-4 w-4" />}
                            Upload Original Allotment/BBA
                        </Button>
                    )}
                </div>
                <CardDescription>Track and manage all required legal documents for this booking.</CardDescription>
            </CardHeader>
            <CardContent className="px-0 pt-0">
                <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept="application/pdf"
                    onChange={(e) => {
                        const docName = fileInputRef.current?.dataset.docName;
                        if (docName && e.target.files?.[0]) {
                            handleFileSelect(docName, e.target.files[0]);
                        }
                    }}
                />
                 <input
                    type="file"
                    ref={originalDocInputRef}
                    className="hidden"
                    accept="application/pdf"
                    onChange={(e) => handleOriginalDocUpload(e.target.files?.[0] || null)}
                />
                {renderContent()}
            </CardContent>
        </Card>
    );
}
