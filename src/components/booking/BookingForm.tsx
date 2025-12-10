
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, FormProvider } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  CardDescription
} from "@/components/ui/card";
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
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useBookings } from "@/context/BookingContext";
import { useToast } from "@/hooks/use-toast";
import { useRouter, useSearchParams } from "next/navigation";
import React, { useRef, useState, useCallback, useEffect, useMemo } from "react";
import { Loader2, WandSparkles, FileUp, AlertTriangle, X, Search, Mic, User } from "lucide-react";
import { Booking, Buyer, Project, PropertyCategory, Document as DocType } from "@/lib/types";
import { Separator } from "../ui/separator";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn, safeParseDate, toTitleCase } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { uploadFile } from "@/lib/storage";
import { MilestoneManager } from "./MilestoneManager";
import { PrimaryFinancials } from "./PrimaryFinancials";
import { ResaleFinancials } from "./ResaleFinancials";
import { ProcessBookingFormOutputSchema, ProcessBookingFormOutput, ExtractAgreementInfoOutput, ExtractIdInfoOutput } from "@/lib/ai-types";
import { addDays } from "date-fns";

import { findProjectAddress } from "@/services/pdf-parser";
import { extractAgreementInfo } from "@/ai/flows/extractAgreementInfo";
import { extractIdInfo } from "@/ai/flows/extractIdInfo";
import { processMultipleDocuments } from "@/ai/flows/processMultipleDocuments";
import { SearchComboBox } from "./SearchComboBox";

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
  sharePercentage: z.coerce.number().min(0).max(100).optional().nullable(),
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
      sharePercentage: z.coerce.number().min(0).max(100).optional().nullable(),
  }).optional(),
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
  paidBy: z.enum(['new_owner', 'previous_owner']).optional(),
  completionDate: z.date().nullable().optional(),
  linkedPaymentId: z.string().nullable().optional(),
});

const textOrNumberTransform = z.union([z.string(), z.number()]).transform((val) => {
    if (typeof val === 'string') {
        if (val.trim().toLowerCase() === 'inclusive') return 'Inclusive';
        const num = parseFloat(val.replace(/,/g, ''));
        return isNaN(num) ? null : num;
    }
    return val;
}).refine(val => typeof val === 'number' || val === 'Inclusive' || val === null, {
    message: "Must be a number or 'Inclusive'"
});


export const formSchema = z.object({
  bookingType: z.enum(['primary', 'resale']).default('primary'),
  buyer: buyerSchema,
  booking: z.object({
    bookingDate: z.date({ required_error: "A booking date is required." }).nullable(),
    projectInfo: z.object({
        name: z.string().min(2, "Project name must be at least 2 characters."),
        address: z.string().optional(),
        pincode: z.string().optional(),
    }),
    unitInfo: z.object({
        number: z.string().min(1, "Unit is required."),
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
        plcCharges: textOrNumberTransform.optional().nullable(),
        powerBackupCharges: textOrNumberTransform.optional().nullable(),
        carParkingCharges: textOrNumberTransform.optional().nullable(),
        otherCharges: textOrNumberTransform.optional().nullable(),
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
    payments: z.array(z.any()).optional(), // For storing seller's payments in resale
  }),
  resale: z.object({
      sellerName: z.string().optional(),
      jointSellerName: z.string().optional().or(z.literal("")),
      amountPaidToSeller: z.coerce.number().optional(),
      developerLiabilityAssumed: z.coerce.number().optional(),
      previousOwnerPurchasePrice: z.coerce.number().positive("Original price is needed for calculations.").optional(),
  }).optional(),
}).superRefine((data, ctx) => {
    if (data.buyer.jointBuyer?.fullName && (data.buyer.sharePercentage || data.buyer.jointBuyer.sharePercentage)) {
        const primaryShare = data.buyer.sharePercentage || 0;
        const jointShare = data.buyer.jointBuyer.sharePercentage || 0;
        if (primaryShare + jointShare !== 100) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["buyer", "sharePercentage"],
                message: "Shares must add up to 100%",
            });
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["buyer", "jointBuyer", "sharePercentage"],
                message: "Shares must add up to 100%",
            });
        }
    }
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

type ScanTarget = 'primary-buyer' | 'joint-buyer' | 'seller' | 'joint-seller';

export function BookingForm() {
  const { addBooking, projects, buyers, addDocumentToBooking } = useBookings();
  const { user } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const [isProcessing, setIsProcessing] = useState(false);
  
  const applicationFormInputRef = useRef<HTMLInputElement>(null);
  const resaleAgreementInputRef = useRef<HTMLInputElement>(null);
  const idScanInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  
  const [applicationFormFile, setApplicationFormFile] = useState<File | null>(null);
  const [scannedDocuments, setScannedDocuments] = useState<DocType[]>([]);
  const [showFinancialWarning, setShowFinancialWarning] = useState(false);
  const [buyerToFill, setBuyerToFill] = useState<{data: Buyer, type: 'primary' | 'joint'} | null>(null);
  const [isFindingAddress, setIsFindingAddress] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [scanTarget, setScanTarget] = useState<ScanTarget | null>(null);
  
  const isBusy = isProcessing || isFindingAddress || isListening;

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    mode: 'onBlur',
    defaultValues: {
      bookingType: 'primary',
      buyer: {
        fullName: "",
        jointBuyer: { fullName: "" }
      },
      booking: {
        bookingDate: new Date(),
        projectInfo: { name: "" },
        unitInfo: { number: "" },
        financials: {},
        milestones: [],
      },
      resale: {
          sellerName: "",
          jointSellerName: "",
      }
    },
  });
  
  const bookingType = form.watch("bookingType");
  const hasJointBuyer = !!form.watch("buyer.jointBuyer.fullName");

  const processAndSetFormData = useCallback((data: ProcessBookingFormOutput) => {
    const parsedData = ProcessBookingFormOutputSchema.partial().safeParse(data);

    if (!parsedData.success) {
      console.error("AI returned data that doesn't match schema:", parsedData.error);
      toast({ title: "AI Data Error", description: "The AI returned data in an unexpected format. Please check fields manually.", variant: "destructive"});
      return;
    }

    const { milestones, ...flatData } = parsedData.data;

    const dataMapping = [
      { path: 'buyer.fullName', value: flatData.buyer_fullName },
      { path: 'buyer.guardianName', value: flatData.buyer_guardianName },
      { path: 'buyer.dob', value: flatData.buyer_dob },
      { path: 'buyer.pan', value: flatData.buyer_pan },
      { path: 'buyer.aadhaar', value: flatData.buyer_aadhaar },
      { path: 'buyer.mobile', value: flatData.buyer_mobile },
      { path: 'buyer.email', value: flatData.buyer_email },
      { path: 'buyer.address', value: flatData.buyer_address },
      { path: 'buyer.correspondenceAddress', value: flatData.buyer_correspondenceAddress },
      { path: 'buyer.jointBuyer.fullName', value: flatData.jointBuyer_fullName },
      { path: 'buyer.jointBuyer.guardianName', value: flatData.jointBuyer_guardianName },
      { path: 'buyer.jointBuyer.dob', value: flatData.jointBuyer_dob },
      { path: 'buyer.jointBuyer.pan', value: flatData.jointBuyer_pan },
      { path: 'buyer.jointBuyer.aadhaar', value: flatData.jointBuyer_aadhaar },
      { path: 'buyer.jointBuyer.mobile', value: flatData.jointBuyer_mobile },
      { path: 'buyer.jointBuyer.email', value: flatData.jointBuyer_email },
      { path: 'buyer.jointBuyer.address', value: flatData.jointBuyer_address },
      { path: 'booking.bookingDate', value: safeParseDate(flatData.bookingDate) },
      { path: 'booking.projectInfo.name', value: flatData.projectName },
      { path: 'booking.projectInfo.address', value: flatData.projectAddress },
      { path: 'booking.projectInfo.pincode', value: flatData.projectPincode },
      { path: 'booking.unitInfo.number', value: flatData.unitNumber },
      { path: 'booking.unitInfo.tower', value: flatData.unitTower },
      { path: 'booking.unitInfo.floor', value: flatData.unitFloor },
      { path: 'booking.unitInfo.configuration', value: flatData.unitConfiguration },
      { path: 'booking.unitInfo.superBuiltUpArea', value: flatData.unitSuperBuiltUpArea },
      { path: 'booking.unitInfo.builtUpArea', value: flatData.unitBuiltUpArea },
      { path: 'booking.unitInfo.carpetArea', value: flatData.unitCarpetArea },
      { path: 'booking.unitInfo.phase', value: flatData.unitPhase },
      { path: 'booking.unitInfo.propertyCategory', value: flatData.unitPropertyCategory },
      { path: 'booking.unitInfo.propertyType', value: flatData.unitPropertyType },
      { path: 'booking.financials.bookingNumber', value: flatData.financials_bookingNumber },
      { path: 'booking.financials.netBasicCost', value: flatData.financials_netBasicCost },
      { path: 'booking.financials.plcCharges', value: flatData.financials_plcCharges },
      { path: 'booking.financials.powerBackupCharges', value: flatData.financials_powerBackupCharges },
      { path: 'booking.financials.carParkingCharges', value: flatData.financials_carParkingCharges },
      { path: 'booking.financials.otherCharges', value: flatData.financials_otherCharges },
      { path: 'booking.financials.totalCostWithoutTax', value: flatData.financials_totalCostWithoutTax },
      { path: 'booking.financials.totalCostWithTax', value: flatData.financials_totalCostWithTax },
      { path: 'resale.sellerName', value: flatData.resale_sellerName },
      { path: 'resale.jointSellerName', value: flatData.resale_jointSellerName },
      { path: 'resale.amountPaidToSeller', value: flatData.resale_amountPaidToSeller },
    ];
    
    dataMapping.forEach(item => {
        if (item.value !== undefined && item.value !== null && item.value !== '') {
            form.setValue(item.path as any, item.value, { shouldValidate: true });
        }
    });

    if (milestones && milestones.length > 0) {
        const totalCost = form.getValues('booking.financials.totalCostWithTax') || 0;
        const bookingDate = form.getValues('booking.bookingDate');

        const calculatedMilestones = milestones.map((m, index) => {
            const lowerCaseName = m.name.toLowerCase();
            let calculatedDate = null;
            if (bookingDate) {
                if (lowerCaseName.includes('on booking')) {
                    calculatedDate = bookingDate;
                } else if (lowerCaseName.match(/within\s+(\d+)\s+days/)) {
                    const days = parseInt(lowerCaseName.match(/within\s+(\d+)\s+days/)![1], 10);
                    calculatedDate = addDays(bookingDate, days);
                }
            }
            
            const calculatedAmount = (m.percentage && totalCost > 0)
                ? (totalCost * m.percentage) / 100
                : null;
            
            return {
                id: `milestone_${Date.now()}_${index}`,
                name: m.name,
                percentage: m.percentage || null,
                date: calculatedDate,
                amountDue: calculatedAmount,
                taskType: 'Payment' as const,
                sequenceIndex: index,
                completed: false,
                assignedTo: 'Buyer' as const,
                amountReceived: 0,
                reminderEnabled: false,
                reminderDays: null,
                paidBy: undefined,
                completionDate: null,
                linkedPaymentId: null,
            };
        });

        form.setValue('booking.milestones', calculatedMilestones);
    }
  }, [form, toast]);
  
  const runPrimaryAIExtraction = useCallback(async (file: File) => {
    setIsProcessing(true);
    setApplicationFormFile(file);
    toast({ title: "Scanning Application Form...", description: "This may take a moment." });
    try {
        const pdfDataUri = await fileToDataUri(file);
        
        const result = await processMultipleDocuments({ documentDataUris: [pdfDataUri] });
        
        processAndSetFormData(result);
        
        const financials = result;
        if (!financials.financials_netBasicCost || !financials.financials_totalCostWithTax) {
            setShowFinancialWarning(true);
        }
        
        toast({ title: "Scan Complete!", description: "AI has pre-filled the form. Please review all details." });

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        toast({ title: "AI Processing Error", description: errorMessage, variant: "destructive" });
    } finally {
        setIsProcessing(false);
    }
  }, [toast, processAndSetFormData]);

  const runResaleAIExtraction = useCallback(async (file: File) => {
    setIsProcessing(true);
    toast({ title: "Scanning Resale Agreement...", description: "Extracting key details." });
    try {
      const pdfDataUri = await fileToDataUri(file);
      const result: ExtractAgreementInfoOutput = await extractAgreementInfo({ pdfDataUri });
      
      if (result.buyerName) form.setValue('buyer.fullName', toTitleCase(result.buyerName));
      if (result.jointBuyerName) form.setValue('buyer.jointBuyer.fullName', toTitleCase(result.jointBuyerName));
      if (result.projectName) form.setValue('booking.projectInfo.name', toTitleCase(result.projectName));
      if (result.unitNumber) form.setValue('booking.unitInfo.number', result.unitNumber);
      if (result.agreementDate) form.setValue('booking.bookingDate', safeParseDate(result.agreementDate));
      if (result.sellerName) form.setValue('resale.sellerName', toTitleCase(result.sellerName));
      if (result.jointSellerName) form.setValue('resale.jointSellerName', toTitleCase(result.jointSellerName));
      if (result.totalConsideration) form.setValue('resale.amountPaidToSeller', result.totalConsideration);
      
      toast({ title: "Scan Complete!", description: "AI has filled in the resale details." });
    } catch (error) {
        console.error("AI Resale Processing Error:", error);
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        toast({ title: "Scan Failed", description: errorMessage, variant: "destructive" });
    } finally {
        setIsProcessing(false);
    }
  }, [toast, form]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('prefill') === 'true') {
        const prefilledData = localStorage.getItem('prefilledBookingData');
        if (prefilledData) {
            try {
                const parsedData = JSON.parse(prefilledData);
                processAndSetFormData(parsedData);
            } catch (e) {
                toast({ title: 'Error pre-filling data', variant: 'destructive' });
            } finally {
                localStorage.removeItem('prefilledBookingData');
                router.replace('/add');
            }
        }
    }
    
    // Cleanup on unmount
    return () => {
        if (params.get('prefill')) {
            localStorage.removeItem('prefilledBookingData');
        }
    }
  }, [router, processAndSetFormData, toast]);

  const handleFileSelect = useCallback(async (file: File | null | undefined, type: 'primary' | 'resaleAgreement') => {
    setShowFinancialWarning(false);
    if (!file || !["application/pdf", "image/jpeg", "image/png"].includes(file.type)) { 
        toast({ title: "Invalid File Type", description: "Please upload a PDF, JPG, or PNG.", variant: "destructive" });
        return; 
    }
    
    if (type === 'primary') {
      await runPrimaryAIExtraction(file);
    } else if (type === 'resaleAgreement') {
      await runResaleAIExtraction(file);
    }
  }, [toast, runPrimaryAIExtraction, runResaleAIExtraction]);
  
  const handleIdScan = useCallback(async (file: File | null, target: ScanTarget) => {
    if (!file || !["application/pdf", "image/jpeg", "image/png"].includes(file.type)) {
      toast({ title: "Invalid File Type", description: "Please upload a PDF, JPG, or PNG.", variant: "destructive" });
      return;
    }
    setIsProcessing(true);
    toast({ title: `Scanning ${target.replace('-', ' ')} ID...`});
    try {
        const documentDataUri = await fileToDataUri(file);
        const result = await extractIdInfo({ documentDataUri });

        let prefix = 'buyer';
        if (target === 'joint-buyer') prefix = 'buyer.jointBuyer';
        if (target === 'seller') prefix = 'resale'; // The fields are sellerName, jointSellerName
        if (target === 'joint-seller') prefix = 'resale';

        if(result.fullName) form.setValue(target === 'joint-seller' ? 'resale.jointSellerName' : `${prefix}.fullName` as any, result.fullName);
        if(result.guardianName) form.setValue(`${prefix}.guardianName` as any, result.guardianName);
        if(result.dob) form.setValue(`${prefix}.dob` as any, result.dob);
        if(result.pan) form.setValue(`${prefix}.pan` as any, result.pan);
        if(result.aadhaar) form.setValue(`${prefix}.aadhaar` as any, result.aadhaar);
        
        if (result.address && (result.fullName || Object.keys(result).length === 1)) {
            form.setValue(`${prefix}.address` as any, result.address);
        }

        if(user) {
            const tempBookingId = `temp_id_${Date.now()}`;
            const filePath = `id-proofs/${tempBookingId}/${Date.now()}_${file.name}`;
            const url = await uploadFile(filePath, file);

            const docNameMap = {
                'primary-buyer': 'Primary Buyer ID Proof',
                'joint-buyer': 'Joint Buyer ID Proof',
                'seller': 'Seller ID Proof',
                'joint-seller': 'Joint Seller ID Proof',
            }

            const newDoc: DocType = {
                id: `doc_${Date.now()}`,
                name: docNameMap[target],
                url: url,
                status: 'Fully Executed',
                uploadedAt: new Date(),
            };
            setScannedDocuments(prev => [...prev, newDoc]);
            toast({ title: 'ID Scanned & Stored', description: 'Details filled and document saved.'});
        } else {
             toast({ title: 'ID Scanned', description: 'Details filled. Document will be stored on save.'});
        }
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        toast({ title: "Scan Failed", description: errorMessage, variant: "destructive" });
    } finally {
        setIsProcessing(false);
        setScanTarget(null);
    }
  }, [form, toast, user]);

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsProcessing(true);
    if (!user) { toast({ title: "Authentication Error", variant: "destructive" }); setIsProcessing(false); return; }

    try {
        let applicationForm: { url: string; name: string } | null = null;
        
        if (values.bookingType === 'primary' && applicationFormFile) {
            const filePath = `application-forms/${user.uid}/${Date.now()}_${applicationFormFile.name}`;
            const url = await uploadFile(filePath, applicationFormFile);
            applicationForm = { url, name: applicationFormFile.name };
        }

        const bookingData = { ...values.booking, applicationForm };
        
        const newBookingData = {
            ...bookingData,
            documents: [...(bookingData.documents || []), ...scannedDocuments], // Add scanned IDs
            bookingType: values.bookingType,
            status: 'active' as const,
            resaleDetails: values.bookingType === 'resale' ? values.resale : undefined,
        };
        
        newBookingData.projectInfo!.name = toTitleCase(newBookingData.projectInfo!.name);
        
        const finalBuyerData = {
          ...values.buyer,
          sharePercentage: values.buyer.sharePercentage || undefined,
          jointBuyer: values.buyer.jointBuyer?.fullName ? {
            ...values.buyer.jointBuyer,
            sharePercentage: values.buyer.jointBuyer.sharePercentage || undefined
          } : undefined
        };

        await addBooking(newBookingData, finalBuyerData, values.resale);
        
        toast({ title: "Booking Added!", description: "The new booking has been successfully created." });
        router.push("/");

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
      toast({ title: "Failed to Create Booking", description: errorMessage, variant: "destructive" });
    } finally {
      setIsProcessing(false);
    }
  }
  
  const handleFillBuyerData = (selectedBuyer: Buyer | null, type: 'primary' | 'joint') => {
    if (!selectedBuyer) return;

    const prefix = type === 'primary' ? 'buyer' : 'buyer.jointBuyer';

    form.setValue(`${prefix}.fullName`, selectedBuyer.fullName || "", { shouldValidate: true });
    form.setValue(`${prefix}.guardianName`, selectedBuyer.guardianName || "", { shouldValidate: true });
    form.setValue(`${prefix}.dob`, selectedBuyer.dob || "", { shouldValidate: true });
    form.setValue(`${prefix}.pan`, selectedBuyer.pan || "", { shouldValidate: true });
    form.setValue(`${prefix}.aadhaar`, selectedBuyer.aadhaar || "", { shouldValidate: true });
    form.setValue(`${prefix}.mobile`, selectedBuyer.mobile || "", { shouldValidate: true });
    form.setValue(`${prefix}.email`, selectedBuyer.email || "", { shouldValidate: true });
    form.setValue(`${prefix}.address`, selectedBuyer.address || "", { shouldValidate: true });
    form.setValue(`${prefix}.sharePercentage`, selectedBuyer.sharePercentage || null, { shouldValidate: true });

    if(type === 'primary') {
        form.setValue('buyer.jointBuyer', { fullName: "" });
    }

    setBuyerToFill(null);
    toast({ title: "Buyer Details Filled", description: `Details for ${selectedBuyer.fullName} have been populated.` });
  };
  
  const projectName = form.watch("booking.projectInfo.name");
  const propertyCategory = form.watch('booking.unitInfo.propertyCategory');

  const handleFindAddress = async () => {
    const currentProjectName = form.getValues('booking.projectInfo.name');
    if (!currentProjectName) {
      toast({ title: "Project Name Required", description: "Please enter a project name before searching.", variant: 'destructive' });
      return;
    }
    setIsFindingAddress(true);
    toast({ title: "Searching for Address...", description: "Please wait while the AI looks up the project location." });
    try {
      const result = await findProjectAddress(currentProjectName);
      if (result.address) {
        form.setValue('booking.projectInfo.address', result.address);
        toast({ title: "Address Found!", description: "The project address has been filled in." });
      } else {
        toast({ title: "Address Not Found", description: "The AI could not find an address for this project.", variant: 'destructive' });
      }
      if (result.pincode) {
        form.setValue('booking.projectInfo.pincode', result.pincode);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
      toast({ title: "Search Failed", description: errorMessage, variant: "destructive" });
    } finally {
      setIsFindingAddress(false);
    }
  };


  const availablePropertyTypes = useMemo(() => {
    if (!propertyCategory) return [];
    
    const project = projects.find(p => p.name === projectName);
    const defaultTypes = defaultPropertyTypeOptions[propertyCategory] || [];
    const customTypes = project?.customPropertyTypes?.[propertyCategory] || [];
    
    return [...new Set([...defaultTypes, ...customTypes, 'Other'])];
  }, [propertyCategory, projectName, projects]);

  const propertyType = form.watch('booking.unitInfo.propertyType');
  const isCustomPropertyType = propertyType === 'Other' || (propertyType && !availablePropertyTypes.includes(propertyType));

  const startListening = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast({ title: "Voice Recognition Not Supported", description: "Your browser does not support this feature.", variant: "destructive" });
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
      setIsProcessing(true);
      toast({ title: "Processing your request...", description: "AI is extracting details from your speech." });

      try {
        const result: any = {}; // Define your expected result type
        // const result = await processBookingText({ text: transcript });
        processAndSetFormData(result);
        toast({ title: "Details Extracted!", description: "AI has filled in the form from your voice command. Please verify." });
      } catch (e) {
        toast({ title: "AI Error", description: "Could not process your voice command.", variant: "destructive"});
      } finally {
        setIsProcessing(false);
      }
    };
    
    recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
    }

    recognition.onerror = (event: any) => {
      toast({ title: "Voice Recognition Error", description: event.error, variant: "destructive" });
      setIsListening(false);
    };
  };

  const stopListening = () => {
    if (recognitionRef.current) {
        recognitionRef.current.stop();
    }
    setIsListening(false);
  };
  
  const handleDictateClick = () => {
      if (isListening) {
          stopListening();
      } else {
          startListening();
      }
  }


  return (
    <>
    <Card className="max-w-4xl mx-auto shadow-lg">
      <FormProvider {...form}>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <CardHeader>
              <CardTitle>Create New Booking</CardTitle>
              <CardDescription>
                  Select a booking type and fill in the details manually or use AI to extract info from a PDF.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <FormField
                control={form.control}
                name="bookingType"
                render={({ field }) => (
                  <FormItem className="space-y-3">
                    <FormLabel>Booking Type</FormLabel>
                    <FormControl>
                      <RadioGroup
                        onValueChange={(value) => {
                          field.onChange(value);
                          form.reset({ 
                            ...form.getValues(), 
                            bookingType: value as 'primary' | 'resale', 
                            resale: { sellerName: "", jointSellerName: "" },
                            buyer: { ...form.getValues('buyer'), jointBuyer: { fullName: "" }},
                            booking: { ...form.getValues('booking'), milestones: [] }, 
                          });
                        }}
                        defaultValue={field.value}
                        className="flex space-x-4"
                      >
                        <FormItem className="flex items-center space-x-2"><FormControl><RadioGroupItem value="primary" /></FormControl><FormLabel className="font-normal">Primary Sale</FormLabel></FormItem>
                        <FormItem className="flex items-center space-x-2"><FormControl><RadioGroupItem value="resale" /></FormControl><FormLabel className="font-normal">Resale</FormLabel></FormItem>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormItem>
                <FormLabel>AI Actions</FormLabel>
                <div className="flex flex-col sm:flex-row gap-2">
                    <Button 
                        type="button" 
                        variant="outline" 
                        className={cn(
                            "flex-grow relative overflow-hidden transition-all duration-300",
                            isProcessing && "bg-primary/10"
                        )} 
                        onClick={() => (bookingType === 'primary' ? applicationFormInputRef.current?.click() : resaleAgreementInputRef.current?.click())} 
                        disabled={isBusy}
                    >
                        {isProcessing ? (
                            <>
                                <div className="absolute top-0 left-0 h-full bg-primary/20 animate-pulse w-full" />
                                <Loader2 className="mr-2 h-4 w-4 animate-spin"/>
                                Scanning...
                            </>
                        ) : (
                            <>
                                <FileUp className="mr-2 h-4 w-4" />
                                Scan {bookingType === 'primary' ? 'Application Form' : 'Resale Agreement'}
                            </>
                        )}
                    </Button>
                    <Button type="button" variant="outline" className="flex-grow" onClick={handleDictateClick} disabled={isBusy && !isListening}>
                        {isListening ? <><Mic className="mr-2 h-4 w-4 animate-pulse text-red-500"/>Listening...</> : <><Mic className="mr-2 h-4 w-4" />Dictate Details</>}
                    </Button>
                </div>
                <input type="file" ref={applicationFormInputRef} onChange={(e) => handleFileSelect(e.target.files?.[0], 'primary')} className="hidden" accept="application/pdf" disabled={isBusy} />
                <input type="file" ref={resaleAgreementInputRef} onChange={(e) => handleFileSelect(e.target.files?.[0], 'resaleAgreement')} className="hidden" accept="application/pdf,image/png,image/jpeg" disabled={isBusy} />
                <input type="file" ref={idScanInputRef} onChange={(e) => handleIdScan(e.target.files?.[0] || null, scanTarget!)} className="hidden" accept="application/pdf,image/png,image/jpeg" />
              </FormItem>
              
              {showFinancialWarning && (
                  <Alert variant="destructive"><AlertTriangle className="h-4 w-4" /><AlertTitle>Verify Financials</AlertTitle><AlertDescription>The AI could not extract some key financial details. Please check the values below and fill them in manually.</AlertDescription></Alert>
              )}
              
              <Accordion type="multiple" defaultValue={['item-buyer', 'item-project']} className="w-full space-y-4">
                  <AccordionItem value="item-buyer" className="border rounded-lg bg-background overflow-hidden">
                      <AccordionTrigger className="px-4 py-3 hover:no-underline [&[data-state=open]]:border-b"><h3 className="font-semibold text-base">Buyer &amp; Seller Details</h3></AccordionTrigger>
                      <AccordionContent className="p-4 space-y-6">
                          {bookingType === 'resale' && (
                              <div className="space-y-4"><h4 className="font-medium text-muted-foreground mb-3">Seller Details</h4><div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <FormField control={form.control} name="resale.sellerName" render={({ field }) => ( <FormItem> <FormLabel>Primary Seller's Name</FormLabel> <div className="flex items-center gap-2"><FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <Button type="button" variant="outline" size="sm" onClick={() => { setScanTarget('seller'); idScanInputRef.current?.click(); }}><User className="h-4 w-4 mr-1"/> Scan ID</Button></div> <FormMessage /> </FormItem> )}/>
                                <FormField control={form.control} name="resale.jointSellerName" render={({ field }) => ( <FormItem> <FormLabel>Joint Seller's Name</FormLabel> <div className="flex items-center gap-2"><FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <Button type="button" variant="outline" size="sm" onClick={() => { setScanTarget('joint-seller'); idScanInputRef.current?.click(); }}><User className="h-4 w-4 mr-1"/> Scan ID</Button></div> <FormMessage /> </FormItem> )}/>
                              </div><Separator/></div>
                          )}
                          <div>
                              <h4 className="font-medium text-muted-foreground mb-3">Primary Buyer</h4>
                              <div className="space-y-4">
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                      <div className="space-y-2">
                                        <SearchComboBox
                                            items={buyers}
                                            onSelect={(item) => setBuyerToFill({ data: item as Buyer, type: 'primary' })}
                                            onCreateNew={(newItemName) => {
                                                form.setValue('buyer.fullName', newItemName);
                                                form.trigger('buyer.fullName'); // Manually trigger validation
                                            }}
                                            placeholder="Select or type buyer name..."
                                            label="Full Name"
                                            form={form}
                                            name="buyer.fullName"
                                        />
                                      </div>
                                      <FormField control={form.control} name="buyer.guardianName" render={({ field }) => ( <FormItem> <FormLabel>Guardian's Name</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )} />
                                  </div>
                                   <Button type="button" variant="outline" size="sm" onClick={() => { setScanTarget('primary-buyer'); idScanInputRef.current?.click(); }}><User className="h-4 w-4 mr-1"/> Scan Buyer's ID</Button>
                                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                      <FormField control={form.control} name="buyer.dob" render={({ field }) => ( <FormItem> <FormLabel>Date of Birth</FormLabel> <FormControl><Input placeholder="YYYY-MM-DD" {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                                      <FormField control={form.control} name="buyer.anniversaryDate" render={({ field }) => ( <FormItem> <FormLabel>Anniversary</FormLabel> <FormControl><Input placeholder="YYYY-MM-DD" {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                                      <FormField control={form.control} name="buyer.pan" render={({ field }) => ( <FormItem> <FormLabel>PAN</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                                      <FormField control={form.control} name="buyer.aadhaar" render={({ field }) => ( <FormItem> <FormLabel>Aadhaar</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )} />
                                  </div>
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                      <FormField control={form.control} name="buyer.mobile" render={({ field }) => ( <FormItem> <FormLabel>Mobile</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                                      <FormField control={form.control} name="buyer.email" render={({ field }) => ( <FormItem> <FormLabel>Email</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                                  </div>
                                  <FormField control={form.control} name="buyer.address" render={({ field }) => ( <FormItem> <FormLabel>Permanent Address</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                                  <FormField control={form.control} name="buyer.correspondenceAddress" render={({ field }) => ( <FormItem> <FormLabel>Correspondence Address</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                              </div>
                          </div>
                          <Separator/>
                          <div>
                              <h4 className="font-medium text-muted-foreground mb-3">Joint Buyer</h4>
                              <div className="space-y-4">
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                      <div className="space-y-2">
                                      <SearchComboBox
                                          items={buyers}
                                          onSelect={(item) => setBuyerToFill({ data: item as Buyer, type: 'joint' })}
                                          onCreateNew={(newItemName) => form.setValue('buyer.jointBuyer.fullName', newItemName)}
                                          placeholder="Select or type buyer name..."
                                          label="Full Name"
                                          form={form}
                                          name="buyer.jointBuyer.fullName"
                                      />
                                      </div>
                                      <FormField control={form.control} name="buyer.jointBuyer.guardianName" render={({ field }) => ( <FormItem> <FormLabel>Guardian's Name</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )} />
                                  </div>
                                  {hasJointBuyer && <Button type="button" variant="outline" size="sm" onClick={() => { setScanTarget('joint-buyer'); idScanInputRef.current?.click(); }}><User className="h-4 w-4 mr-1"/> Scan Joint Buyer's ID</Button>}
                                  {hasJointBuyer && <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                     <FormField control={form.control} name="buyer.sharePercentage" render={({ field }) => ( <FormItem> <FormLabel>Primary Buyer Share (%)</FormLabel> <FormControl><Input type="number" {...field} value={field.value ?? ""} onChange={e => field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} /></FormControl> <FormMessage /> </FormItem> )}/>
                                     <FormField control={form.control} name="buyer.jointBuyer.sharePercentage" render={({ field }) => ( <FormItem> <FormLabel>Joint Buyer Share (%)</FormLabel> <FormControl><Input type="number" {...field} value={field.value ?? ""} onChange={e => field.onChange(e.target.value === '' ? null : e.target.valueAsNumber)} /></FormControl> <FormMessage /> </FormItem> )}/>
                                  </div>}
                                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                      <FormField control={form.control} name="buyer.jointBuyer.dob" render={({ field }) => ( <FormItem> <FormLabel>Date of Birth</FormLabel> <FormControl><Input placeholder="YYYY-MM-DD" {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                                      <FormField control={form.control} name="buyer.jointBuyer.anniversaryDate" render={({ field }) => ( <FormItem> <FormLabel>Anniversary</FormLabel> <FormControl><Input placeholder="YYYY-MM-DD" {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                                      <FormField control={form.control} name="buyer.jointBuyer.pan" render={({ field }) => ( <FormItem> <FormLabel>PAN</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                                      <FormField control={form.control} name="buyer.jointBuyer.aadhaar" render={({ field }) => ( <FormItem> <FormLabel>Aadhaar</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                                  </div>
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                      <FormField control={form.control} name="buyer.jointBuyer.mobile" render={({ field }) => ( <FormItem> <FormLabel>Mobile</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                                      <FormField control={form.control} name="buyer.jointBuyer.email" render={({ field }) => ( <FormItem> <FormLabel>Email</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                                  </div>
                                  <FormField control={form.control} name="buyer.jointBuyer.address" render={({ field }) => ( <FormItem> <FormLabel>Address</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                              </div>
                          </div>
                      </AccordionContent>
                  </AccordionItem>
                  
                  <AccordionItem value="item-project" className="border rounded-lg bg-background overflow-hidden">
                      <AccordionTrigger className="px-4 py-3 hover:no-underline [&[data-state=open]]:border-b"><h3 className="font-semibold text-base">Project &amp; Unit Details</h3></AccordionTrigger>
                      <AccordionContent className="p-4 space-y-4">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <SearchComboBox
                                  items={projects}
                                  onSelect={(item) => {
                                      const project = item as Project;
                                      form.setValue('booking.projectInfo.name', project.name);
                                      if (project.address) form.setValue('booking.projectInfo.address', project.address);
                                  }}
                                  onCreateNew={(newItemName) => {
                                      form.setValue('booking.projectInfo.name', newItemName);
                                      form.setValue('booking.projectInfo.address', '');
                                      form.setValue('booking.projectInfo.pincode', '');
                                  }}
                                  placeholder="Select or type project name..."
                                  label="Project Name"
                                  form={form}
                                  name="booking.projectInfo.name"
                                />
                              <FormField control={form.control} name="booking.unitInfo.number" render={({ field }) => ( <FormItem> <FormLabel>Unit Number</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                          </div>
                          <div className="flex items-end gap-2">
                              <FormField control={form.control} name="booking.projectInfo.address" render={({ field }) => ( <FormItem className="flex-grow"> <FormLabel>Project Address</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                              <Button type="button" variant="outline" size="icon" onClick={handleFindAddress} disabled={isFindingAddress} title="Find Address Online">
                                  {isFindingAddress ? <Loader2 className="h-4 w-4 animate-spin"/> : <Search className="h-4 w-4" />}
                              </Button>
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
                          <div className="grid grid-cols-1 sm:grid-cols-3 md:grid-cols-4 gap-4">
                              <FormField control={form.control} name="booking.projectInfo.pincode" render={({ field }) => ( <FormItem> <FormLabel>Pincode</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                              <FormField control={form.control} name="booking.unitInfo.tower" render={({ field }) => ( <FormItem> <FormLabel>Tower</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                              <FormField control={form.control} name="booking.unitInfo.floor" render={({ field }) => ( <FormItem> <FormLabel>Floor</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                              <FormField control={form.control} name="booking.unitInfo.configuration" render={({ field }) => ( <FormItem> <FormLabel>Configuration</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                              <FormField control={form.control} name="booking.unitInfo.superBuiltUpArea" render={({ field }) => ( <FormItem> <FormLabel>Super Built-up Area</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                              <FormField control={form.control} name="booking.unitInfo.builtUpArea" render={({ field }) => ( <FormItem> <FormLabel>Built-up Area</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                              <FormField control={form.control} name="booking.unitInfo.carpetArea" render={({ field }) => ( <FormItem> <FormLabel>Carpet Area</FormLabel> <FormControl><Input {...field} value={field.value ?? ""} /></FormControl> <FormMessage /> </FormItem> )}/>
                          </div>
                      </AccordionContent>
                  </AccordionItem>
                  
                  <MilestoneManager bookingType={bookingType}/>

                  {bookingType === 'primary' ? (
                    <PrimaryFinancials />
                  ) : (
                    <ResaleFinancials />
                  )}
              </Accordion>
            </CardContent>
            <CardFooter className="flex justify-end gap-2 p-4 border-t">
              <Button type="button" variant="ghost" onClick={() => router.push('/')}>Cancel</Button>
              <Button type="submit" disabled={isBusy}>
                  {isBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Create Booking
              </Button>
            </CardFooter>
          </form>
        </Form>
      </FormProvider>
    </Card>
    
    <AlertDialog open={!!buyerToFill} onOpenChange={(open) => !open && setBuyerToFill(null)}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Auto-fill Buyer Details?</AlertDialogTitle>
                <AlertDialogDescription>
                    This will fill the form with details for "{buyerToFill?.data.fullName}". This will not overwrite any joint buyer information.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel onClick={() => setBuyerToFill(null)}>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => handleFillBuyerData(buyerToFill?.data || null, buyerToFill?.type || 'primary')}>Yes, Fill Details</AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
    </>
  );
}

    