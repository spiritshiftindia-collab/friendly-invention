
'use client';

import { useParams, useRouter, notFound, useSearchParams } from 'next/navigation';
import { useEffect, useState, useMemo } from 'react';
import { useBookings } from '@/context/BookingContext';
import { Booking, Buyer } from '@/lib/types';
import { Loader2, Building2, User, FileText, IndianRupee, LogOut } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { TaskSummary } from '@/components/booking/TaskSummary';
import { PaymentsManager } from '@/components/booking/PaymentsManager';
import { DocumentManager } from '@/components/booking/DocumentManager';
import { Button } from '@/components/ui/button';
import { BookingSummary } from '@/components/booking/BookingSummary';
import { ProjectStatusBanner } from '@/components/booking/ProjectStatusBanner';
import { useAuth } from '@/context/AuthContext';

function BuyerHeader({ booking, buyer, onLogout }: { booking: Booking, buyer: Buyer | null, onLogout: () => void }) {
    return (
        <div className="bg-primary text-primary-foreground p-6 rounded-t-lg">
             <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-lg font-semibold">
                    <Building2 className="h-6 w-6" />
                    <span>PropTrack Buyer Dashboard</span>
                </div>
                <Button variant="ghost" size="sm" onClick={onLogout} className="text-primary-foreground hover:bg-primary/80 hover:text-primary-foreground">
                    <LogOut className="mr-2 h-4 w-4" />
                    Logout
                </Button>
             </div>
             <div className="mt-4">
                <h1 className="text-3xl font-bold">{booking.projectInfo.name} - Unit {booking.unitInfo.number}</h1>
                <p className="text-lg text-primary-foreground/80">
                    Welcome, {buyer?.fullName || 'Valued Customer'}
                </p>
            </div>
        </div>
    )
}

export default function BuyerDashboardPage() {
    const params = useParams();
    const { bookings, getBuyerById, isLoading: bookingsLoading } = useBookings();
    const { user, loading: authLoading, logout } = useAuth();
    
    const bookingId = params.bookingId as string;
    
    const booking = useMemo(() => {
        return bookings.find(b => b.id === bookingId);
    }, [bookings, bookingId]);
    
    const [buyer, setBuyer] = useState<Buyer | null>(null);

    useEffect(() => {
        if (booking?.buyerId) {
            getBuyerById(booking.buyerId).then(setBuyer);
        }
    }, [booking?.buyerId, getBuyerById]);


    if (authLoading || bookingsLoading) {
        return (
            <div className="flex h-screen items-center justify-center bg-muted/40">
                <div className="text-center">
                    <Loader2 className="mx-auto h-12 w-12 animate-spin text-primary" />
                    <p className="mt-4 text-muted-foreground">Loading your dashboard...</p>
                </div>
            </div>
        );
    }
    
    // This check is important. It verifies that the logged-in user is the correct buyer for this booking.
    if (!booking) {
        return notFound();
    }
    
    const isCorrectUser = user && (user.email === buyer?.email || (buyer?.jointBuyer?.email && user.email === buyer.jointBuyer.email));
    
    if (!isCorrectUser) {
        return notFound();
    }


    return (
        <div className="bg-muted/40 min-h-screen">
            <div className="max-w-5xl mx-auto py-8 px-4">
                 <Card className="shadow-2xl">
                    <BuyerHeader booking={booking} buyer={buyer} onLogout={logout} />
                     <CardContent className="p-6 space-y-8">
                        <BookingSummary booking={booking} />
                        <ProjectStatusBanner booking={booking} />
                        <TaskSummary booking={booking} />
                        <PaymentsManager booking={booking} buyer={buyer} onAddPayment={() => {}}/>
                        <DocumentManager booking={booking} />
                     </CardContent>
                 </Card>
            </div>
        </div>
    );
}
