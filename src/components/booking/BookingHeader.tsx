
"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format, isFuture } from "date-fns";
import { useBookings } from "@/context/BookingContext";
import { useToast } from "@/hooks/use-toast";
import type { Booking, Buyer } from "@/lib/types";

import {
  ArrowLeft, FileText, Edit, Copy, Trash2, MoreHorizontal, PlusCircle,
  Building, Loader2, Share2, ListTodo, Percent, IndianRupee, Lock, Unlock,
  Repeat, ShieldCheck, Ban, User
} from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger
} from "@/components/ui/tooltip";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { cn, formatDate } from "@/lib/utils";

import { EditBookingModal } from "./EditBookingModal";
import { AddPaymentSheet } from "./AddPaymentSheet";
import { ResaleSheet } from "./ResaleSheet";

function DetailItem({ label, value, currency = false }: { label: string, value: string | number | null | undefined, currency?: boolean }) {
    if (value === null || value === undefined || value === "") return null;
    const displayValue = currency ? `₹${Number(value).toLocaleString()}` : value;
    return (
        <div>
            <p className="font-semibold text-muted-foreground">{label}</p>
            <div className="text-base md:text-lg">{displayValue}</div>
        </div>
    );
}

interface BookingHeaderProps {
  booking: Booking;
  buyer: Buyer;
}

export function BookingHeader({ booking, buyer }: BookingHeaderProps) {
  const router = useRouter();
  const { prepareDuplicate, deleteBooking, generateShareTokenForBooking: generateToken } = useBookings();
  const { toast } = useToast();
  
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
  const [isPaymentSheetOpen, setIsPaymentSheetOpen] = useState(false);
  const [isResaleSheetOpen, setIsResaleSheetOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  const lockInStatus = useMemo(() => {
    if (!booking?.lockInExpiryDate) {
      return { isLocked: false, text: "Not Applicable", icon: <Unlock className="h-4 w-4" /> };
    }
    const isLocked = isFuture(new Date(booking.lockInExpiryDate));
    return {
      isLocked,
      text: isLocked ? `Under Lock-in until ${formatDate(booking.lockInExpiryDate)}` : "Unlocked",
      icon: isLocked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />,
    };
  }, [booking?.lockInExpiryDate]);

  const handleViewPdf = () => {
    if (booking?.applicationForm?.url) {
        window.open(booking.applicationForm.url, '_blank');
    }
  };

  const handleDuplicate = () => {
    prepareDuplicate(booking.id);
    toast({ title: "Booking Duplicated", description: "A new draft has been created. Please review the details." });
    router.push("/add");
  };

  const handleCancelBooking = async () => {
    setIsCancelling(true);
    try {
      await deleteBooking(booking.id);
      toast({ title: "Booking Cancelled", description: "The booking has been marked as cancelled and archived." });
      router.push("/");
    } catch (error) {
      console.error("Failed to cancel booking:", error);
      toast({ title: "Cancellation Failed", description: "Could not cancel the booking. Please try again.", variant: "destructive" });
    } finally {
      setIsCancelling(false);
      setIsCancelDialogOpen(false);
    }
  };
  
  const handleShareWithBuyer = async () => {
    let token = booking.shareToken;
    if (!token || token.startsWith('placeholder_')) {
      toast({ title: 'Generating secure link...', description: 'Please wait a moment.' });
      token = await generateToken(booking.id);
    }
    const url = `${window.location.origin}/buyer-dashboard/home?token=${token}`;
    navigator.clipboard.writeText(url);
    toast({ title: "Secure Link Copied!", description: `A shareable link for ${buyer.fullName} has been copied to your clipboard.` });
  };
  
  const propertyCategoryDisplay = booking.unitInfo.propertyCategory
    ? booking.unitInfo.propertyCategory.charAt(0).toUpperCase() + booking.unitInfo.propertyCategory.slice(1)
    : '';

  return (
    <>
      <Card className="shadow-lg">
        <CardHeader>
          <div className="flex justify-between items-start gap-4">
            <div>
              <CardTitle className="text-xl md:text-2xl font-bold font-headline leading-snug flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>{booking.projectInfo.name} - Unit {booking.unitInfo.number}</span>
                 {booking.unitInfo.propertyType && <Badge variant="secondary">{booking.unitInfo.propertyType}</Badge>}
              </CardTitle>
              <CardDescription className="flex items-center gap-2 mt-1">
                <span>Buyer: {buyer.fullName}{buyer.jointBuyer?.fullName && ` & ${buyer.jointBuyer.fullName}`}</span>
                <Separator orientation="vertical" className="h-4" />
                <span>Booking: {formatDate(booking.bookingDate)}</span>
              </CardDescription>

              {booking.bookingType === 'resale' && booking.resaleDetails?.previousOwnerName && (
                <CardDescription className="flex items-center gap-2 mt-1 text-primary font-medium">
                  <User className="h-4 w-4"/>
                  <span>Seller: {booking.resaleDetails.previousOwnerName}{booking.resaleDetails.previousOwnerJointName && ` & ${booking.resaleDetails.previousOwnerJointName}`}</span>
                </CardDescription>
              )}

              <Badge variant={lockInStatus.isLocked ? "destructive" : "secondary"} className={cn("mt-2", !lockInStatus.isLocked && "bg-green-100 text-green-800")}>
                {lockInStatus.icon}
                <span className="ml-1.5">{lockInStatus.text}</span>
              </Badge>
            </div>
            <div className="flex-shrink-0 flex items-center gap-2">
               <Button onClick={() => setIsPaymentSheetOpen(true)} size="sm">
                  <PlusCircle className="mr-2 h-4 w-4" />
                  Add Payment
                </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8">
                    <MoreHorizontal className="h-4 w-4" />
                    <span className="sr-only">More actions</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={handleShareWithBuyer}><ShieldCheck className="mr-2 h-4 w-4" /><span>Share with Buyer</span></DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setIsEditModalOpen(true)}><Edit className="mr-2 h-4 w-4" /><span>Edit Details</span></DropdownMenuItem>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div className={cn(!lockInStatus.isLocked ? "cursor-pointer" : "cursor-not-allowed")}>
                          <DropdownMenuItem onClick={() => setIsResaleSheetOpen(true)} disabled={lockInStatus.isLocked} className="w-full">
                            <Repeat className="mr-2 h-4 w-4" /><span>Resell Unit</span>
                          </DropdownMenuItem>
                        </div>
                      </TooltipTrigger>
                      {lockInStatus.isLocked && <TooltipContent><p>Unit is under lock-in period and cannot be resold.</p></TooltipContent>}
                    </Tooltip>
                  </TooltipProvider>
                  <DropdownMenuItem onClick={handleDuplicate} disabled={lockInStatus.isLocked}><Copy className="mr-2 h-4 w-4" /><span>Duplicate</span></DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setIsCancelDialogOpen(true)} className="text-destructive focus:text-destructive">
                    <Ban className="mr-2 h-4 w-4" /><span>Cancel Booking</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Accordion type="multiple" defaultValue={[]} className="w-full">
            <AccordionItem value="item-buyer">
              <AccordionTrigger className="text-base md:text-lg">Buyer Information</AccordionTrigger>
              <AccordionContent>
                <h4 className="font-semibold text-md mt-4 mb-2">Primary Buyer</h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-x-8 gap-y-4 text-sm">
                  <DetailItem label="Full Name" value={buyer.fullName} />
                  <DetailItem label="Guardian's Name" value={buyer.guardianName} />
                  <DetailItem label="Date of Birth" value={buyer.dob} />
                  <DetailItem label="PAN" value={buyer.pan} />
                  <DetailItem label="Aadhaar" value={buyer.aadhaar} />
                  <DetailItem label="Mobile" value={buyer.mobile} />
                  <DetailItem label="Email" value={buyer.email} />
                  <DetailItem label="Address" value={buyer.address} />
                </div>
                {buyer.jointBuyer?.fullName && (
                  <>
                    <Separator className="my-6"/>
                    <h4 className="font-semibold text-md mb-2">Joint Buyer</h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-x-8 gap-y-4 text-sm">
                      <DetailItem label="Full Name" value={buyer.jointBuyer.fullName} />
                      <DetailItem label="Guardian's Name" value={buyer.jointBuyer.guardianName} />
                      <DetailItem label="Date of Birth" value={buyer.jointBuyer.dob} />
                      <DetailItem label="PAN" value={buyer.jointBuyer.pan} />
                      <DetailItem label="Aadhaar" value={buyer.jointBuyer.aadhaar} />
                      <DetailItem label="Mobile" value={buyer.jointBuyer.mobile} />
                      <DetailItem label="Email" value={buyer.jointBuyer.email} />
                      <DetailItem label="Address" value={buyer.jointBuyer.address} />
                    </div>
                  </>
                )}
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-1">
              <AccordionTrigger className="text-base md:text-lg">Project & Unit Details</AccordionTrigger>
              <AccordionContent className="pt-4 grid grid-cols-2 md:grid-cols-4 gap-x-8 gap-y-4 text-sm">
                <DetailItem label="Project Name" value={booking.projectInfo.name} />
                <DetailItem label="Unit Number" value={booking.unitInfo.number} />
                <DetailItem label="Property Category" value={propertyCategoryDisplay} />
                <DetailItem label="Property Type" value={booking.unitInfo.propertyType} />
                <DetailItem label="Tower" value={booking.unitInfo.tower} />
                <DetailItem label="Floor" value={booking.unitInfo.floor} />
                <DetailItem label="Configuration" value={booking.unitInfo.configuration} />
                <DetailItem label="Phase" value={booking.unitInfo.phase} />
                <DetailItem label="Super Built-up Area" value={booking.unitInfo.superBuiltUpArea} />
                <DetailItem label="Built-up Area" value={booking.unitInfo.builtUpArea} />
                <DetailItem label="Carpet Area" value={booking.unitInfo.carpetArea} />
                <DetailItem label="Project Address" value={booking.projectInfo.address} />
                <DetailItem label="Pincode" value={booking.projectInfo.pincode} />
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-2">
              <AccordionTrigger className="text-base md:text-lg">Financial Details</AccordionTrigger>
              <AccordionContent className="pt-4 space-y-6">
                  <div>
                      <h4 className="font-semibold text-md mb-2">Cost Breakdown</h4>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-x-8 gap-y-4 text-sm">
                        <DetailItem label="Basic Sales Price" value={booking.financials.netBasicCost} currency />
                        <DetailItem label="PLC Charges" value={booking.financials.plcCharges as any} currency />
                        <DetailItem label="Power Backup" value={booking.financials.powerBackupCharges as any} currency />
                        <DetailItem label="Car Parking" value={booking.financials.carParkingCharges as any} currency />
                        <DetailItem label="Other Charges" value={booking.financials.otherCharges as any} currency />
                        <DetailItem label="Total (w/o Tax)" value={booking.financials.totalCostWithoutTax} currency />
                        <DetailItem label="Total Price (w/ Tax)" value={booking.financials.totalCostWithTax} currency />
                      </div>
                  </div>
                  <Separator />
                  <div>
                      <h4 className="font-semibold text-md mb-2">Payment & Booking Info</h4>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-x-8 gap-y-4 text-sm">
                          <DetailItem label="Booking Number" value={booking.financials.bookingNumber} />
                          <DetailItem label="GST Number" value={booking.financials.gstNumber} />
                          <DetailItem label="Agreement Date" value={formatDate(booking.financials.agreementDate)} />
                          <DetailItem label="Registration Date" value={formatDate(booking.financials.registrationDate)} />
                          <DetailItem label="Total Demand" value={booking.financials.totalDemand} currency />
                          <DetailItem label="Total Received" value={booking.financials.totalReceived} currency />
                          <DetailItem label="Balance Due" value={booking.financials.balanceDue} currency />
                          <DetailItem label="Late Payment Fee" value={booking.financials.latePaymentFeeOutstanding} currency />
                      </div>
                  </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
           {booking.applicationForm?.url && (
            <div className="pt-6">
                <Button onClick={handleViewPdf}>
                    <FileText className="mr-2 h-4 w-4" />
                    View Application Form
                </Button>
            </div>
          )}
        </CardContent>
      </Card>
      
      <EditBookingModal booking={booking} buyer={buyer} isOpen={isEditModalOpen} onOpenChange={setIsEditModalOpen} />
      <AddPaymentSheet booking={booking} buyer={buyer} isOpen={isPaymentSheetOpen} onOpenChange={setIsPaymentSheetOpen} />
      <ResaleSheet booking={booking} isOpen={isResaleSheetOpen} onOpenChange={setIsResaleSheetOpen} />

      <AlertDialog open={isCancelDialogOpen} onOpenChange={setIsCancelDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>This will cancel the booking and remove it from active lists. The data will be archived. This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep Active</AlertDialogCancel>
            <AlertDialogAction className={buttonVariants({ variant: "destructive" })} onClick={handleCancelBooking} disabled={isCancelling}>
              {isCancelling && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Yes, cancel booking
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
