
"use client";

import { useMemo } from "react";
import { useParams, notFound } from "next/navigation";
import { useBookings } from "@/context/BookingContext";
import type { Booking, Buyer } from "@/lib/types";
import { Loader2 } from "lucide-react";
import { UnitDetailsCard } from "@/components/buyer-dashboard/UnitDetailsCard";
import { PaymentLedger } from "@/components/buyer-dashboard/PaymentLedger";
import { ConstructionUpdates } from "@/components/buyer-dashboard/ConstructionUpdates";
import { DocumentList } from "@/components/buyer-dashboard/DocumentList";
import { BookingJourney } from "@/components/buyer-dashboard/BookingJourney";
import { ResaleInfoCard } from "@/components/buyer-dashboard/ResaleInfoCard";
import { ResaleHistoryTimeline } from "@/components/buyer-dashboard/ResaleHistoryTimeline";
import { ExitSummaryCard } from "@/components/buyer-dashboard/ExitSummaryCard";
import { ExitTimeline } from "@/components/buyer-dashboard/ExitTimeline";


export default function BuyerBookingDetailPage() {
  const params = useParams();
  const { getBookingById, getBuyerById, isLoading } = useBookings();
  
  const bookingId = params.bookingId as string;
  
  const booking = useMemo(() => {
    if (isLoading) return null;
    return getBookingById(bookingId);
  }, [bookingId, getBookingById, isLoading]);

  const buyer = useMemo(() => {
    if (!booking || isLoading) return null;
    return getBuyerById(booking.buyerId);
  }, [booking, getBuyerById, isLoading]);

  if (isLoading) {
    return (
      <div className="flex h-[80vh] w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!booking || !buyer) {
    notFound();
    return null;
  }
  
  const isArchived = booking.status === 'resold';

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {isArchived ? (
        <>
            <ExitSummaryCard booking={booking} buyer={buyer} />
            <div className="grid md:grid-cols-2 gap-8">
                <ExitTimeline booking={booking}/>
                <DocumentList booking={booking} isArchived={true} />
            </div>
            <PaymentLedger booking={booking} isArchived={true} />
        </>
      ) : (
        <>
          <BookingJourney booking={booking} />
          {booking.bookingType === 'resale' && <ResaleInfoCard booking={booking} />}
          <div className="grid md:grid-cols-2 gap-8">
            <UnitDetailsCard booking={booking} />
            <ConstructionUpdates booking={booking} />
          </div>
          <PaymentLedger booking={booking} />
          <DocumentList booking={booking} />
          {booking.bookingType === 'resale' && <ResaleHistoryTimeline booking={booking}/>}
        </>
      )}
    </div>
  );
}
