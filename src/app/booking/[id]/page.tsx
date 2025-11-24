
"use client";

import { useParams, useRouter } from "next/navigation";
import { useBookings } from "@/context/BookingContext";
import { useEffect, useState, useMemo } from "react";
import { Loader2, ArrowLeft, FileText, PlusCircle, Building, Share2, ListTodo, Percent, IndianRupee, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MilestoneChecklist } from "@/components/booking/MilestoneChecklist";
import { BookingSummary } from "@/components/booking/BookingSummary";
import { CommissionLedger } from "@/components/booking/CommissionLedger";
import { PaymentsManager } from "@/components/booking/PaymentsManager";
import type { Booking, Buyer, ResaleHistoryItem } from "@/lib/types";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConstructionUpdateViewer } from "@/components/booking/ConstructionUpdateViewer";
import { ProjectStatusBanner } from "@/components/booking/ProjectStatusBanner";
import { DocumentManager } from "@/components/booking/DocumentManager";
import { ResaleSummary } from "@/components/booking/ResaleSummary";
import { ResaleHistory } from "@/components/booking/ResaleHistory";
import { BookingHeader } from "@/components/booking/BookingHeader";
import { ShareManager } from "@/components/booking/ShareManager";
import { AddPaymentSheet } from "@/components/booking/AddPaymentSheet";


export default function BookingDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { getBookingById, getBuyerById, isLoading: isContextLoading, bookings } = useBookings();
  
  const [isPaymentSheetOpen, setIsPaymentSheetOpen] = useState(false);
  const [currentBuyer, setCurrentBuyer] = useState<Buyer | null>(null);
  const [resaleHistoryState, setResaleHistoryState] = useState<ResaleHistoryItem[] | undefined>(undefined);
  const [isDataLoading, setIsDataLoading] = useState(true);

  const bookingId = params.id as string;

  const { booking, prevBookingId, nextBookingId } = useMemo(() => {
    const currentBooking = getBookingById(bookingId);
    if (!currentBooking) {
      return { booking: null, prevBookingId: null, nextBookingId: null };
    }

    const sortedBookings = [...bookings].sort((a, b) => {
        const dateA = a.bookingDate ? new Date(a.bookingDate).getTime() : 0;
        const dateB = b.bookingDate ? new Date(b.bookingDate).getTime() : 0;
        if (!dateA) return 1; // Put bookings without a date at the end
        if (!dateB) return -1;
        return dateA - dateB;
    });
    const currentIndex = sortedBookings.findIndex(b => b.id === bookingId);
    
    const prevId = currentIndex > 0 ? sortedBookings[currentIndex - 1].id : null;
    const nextId = currentIndex < sortedBookings.length - 1 ? sortedBookings[currentIndex + 1].id : null;

    return { 
      booking: currentBooking, 
      prevBookingId: prevId, 
      nextBookingId: nextId 
    };
  }, [bookingId, getBookingById, bookings]);

  useEffect(() => {
    const loadData = async () => {
        if (!booking) {
            setIsDataLoading(false);
            return;
        }

        setIsDataLoading(true);
        
        try {
            if (booking.buyerId) {
                const fetchedBuyer = await getBuyerById(booking.buyerId);
                setCurrentBuyer(fetchedBuyer || null);
            } else {
                setCurrentBuyer(null);
            }

            let history: ResaleHistoryItem[] = [];
            if (booking.bookingType === 'resale' && booking.resaleDetails?.originalBookingId) {
                let current = booking;
                while(current && current.resaleDetails?.originalBookingId) {
                     const prevBooking = getBookingById(current.resaleDetails.originalBookingId);
                     if (!prevBooking) break;
                     
                     const prevBuyer = await getBuyerById(prevBooking.buyerId);
                     if(!prevBuyer) break;
                     
                     history.unshift({
                        buyerName: prevBuyer.fullName,
                        price: prevBooking.financials.totalCostWithTax || 0,
                        soldOn: current.resaleDetails.resaleDate,
                     });
                     current = prevBooking;
                }
            } else {
                history = booking.resaleHistory || [];
            }
            setResaleHistoryState(history);

        } catch (error) {
            console.error("Failed to load booking dependencies:", error);
            setCurrentBuyer(null); // Reset on error
        } finally {
            setIsDataLoading(false);
        }
    };

    if (!isContextLoading) {
        loadData();
    }
  }, [booking, isContextLoading, getBuyerById, getBookingById]);
  

  if (isContextLoading || isDataLoading) {
    return (
      <div className="container mx-auto p-8 flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="ml-4">Loading booking details...</p>
      </div>
    );
  }

  if (!booking || !currentBuyer) {
    return (
      <div className="container mx-auto p-8 text-center">
        <h2 className="text-xl font-semibold">Booking Not Found</h2>
        <p className="text-muted-foreground mt-2">The requested booking could not be found. It may have been deleted.</p>
        <Button onClick={() => router.push('/')} className="mt-4">
          <ArrowLeft className="mr-2 h-4 w-4"/>
          Back to Dashboard
        </Button>
      </div>
    );
  }

  return (
    <>
    <div className="space-y-6">
       <div className="flex justify-between items-center">
          <Button variant="ghost" onClick={() => router.push("/")} className="mb-4">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Dashboard
          </Button>
          <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" onClick={() => router.push(`/booking/${prevBookingId}`)} disabled={!prevBookingId}>
                  <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="icon" onClick={() => router.push(`/booking/${nextBookingId}`)} disabled={!nextBookingId}>
                  <ChevronRight className="h-4 w-4" />
              </Button>
          </div>
      </div>
      <BookingHeader booking={booking} buyer={currentBuyer} />
      
      {booking.bookingType === 'resale' ? <ResaleSummary booking={booking} /> : <BookingSummary booking={booking} />}
      
      <ProjectStatusBanner booking={booking} />
      
      {resaleHistoryState && resaleHistoryState.length > 0 && (
          <ResaleHistory booking={{ ...booking, resaleHistory: resaleHistoryState }} />
      )}
      
      <Tabs defaultValue="tasks" className="w-full">
          <TabsList className="h-auto flex-wrap">
              <TabsTrigger value="tasks" className="py-2 sm:py-1.5 flex-1 whitespace-nowrap">
                  <ListTodo className="mr-2 h-4 w-4 flex-shrink-0" />
                  Tasks
              </TabsTrigger>
              <TabsTrigger value="documents" className="py-2 sm:py-1.5 flex-1 whitespace-nowrap">
                  <FileText className="mr-2 h-4 w-4 flex-shrink-0" />
                  Documents
              </TabsTrigger>
              <TabsTrigger value="share" className="py-2 sm:py-1.5 flex-1 whitespace-nowrap">
                  <Share2 className="mr-2 h-4 w-4 flex-shrink-0" />
                  Share
              </TabsTrigger>
              <TabsTrigger value="construction" className="py-2 sm:py-1.5 flex-1 whitespace-nowrap">
                  <Building className="mr-2 h-4 w-4 flex-shrink-0" />
                  Updates
              </TabsTrigger>
              <TabsTrigger value="ledger" className="py-2 sm:py-1.5 flex-1 whitespace-nowrap">
                  <IndianRupee className="mr-2 h-4 w-4 flex-shrink-0" />
                  Ledger
              </TabsTrigger>
              <TabsTrigger value="commission" className="py-2 sm:py-1.5 flex-1 whitespace-nowrap">
                  <Percent className="mr-2 h-4 w-4 flex-shrink-0" />
                  Commission
              </TabsTrigger>
          </TabsList>
          <TabsContent value="tasks" className="mt-4">
              <MilestoneChecklist booking={booking} />
          </TabsContent>
          <TabsContent value="documents" className="mt-4">
              <DocumentManager booking={booking} />
          </TabsContent>
           <TabsContent value="share" className="mt-4">
              <ShareManager booking={booking} />
          </TabsContent>
          <TabsContent value="construction" className="mt-4">
              <ConstructionUpdateViewer booking={booking} />
          </TabsContent>
          <TabsContent value="ledger" className="mt-4">
              <PaymentsManager 
                  booking={booking} 
                  buyer={currentBuyer}
                  onAddPayment={() => setIsPaymentSheetOpen(true)}
              />
          </TabsContent>
          <TabsContent value="commission" className="mt-4">
              <CommissionLedger booking={booking} />
          </TabsContent>
      </Tabs>
    </div>
    <AddPaymentSheet 
        booking={booking} 
        isOpen={isPaymentSheetOpen} 
        onOpenChange={setIsPaymentSheetOpen}
    />
    </>
  );
}
