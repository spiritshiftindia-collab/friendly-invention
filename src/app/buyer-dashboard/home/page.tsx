
'use client';

import { useBookings } from '@/context/BookingContext';
import { useAuth } from '@/context/AuthContext';
import { Loader2, Building2, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent, CardFooter, CardDescription } from '@/components/ui/card';
import Link from 'next/link';
import { formatDate } from '@/lib/utils';
import { useRouter } from 'next/navigation';

function BuyerHeader({ onLogout, userName }: { onLogout: () => void, userName?: string | null }) {
    return (
        <div className="bg-primary text-primary-foreground p-6 rounded-lg mb-8">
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
                <h1 className="text-3xl font-bold">My Properties</h1>
                <p className="text-lg text-primary-foreground/80">
                    Welcome, {userName || 'Valued Customer'}
                </p>
            </div>
        </div>
    )
}

function PropertyCard({ booking }: { booking: any }) {
    return (
        <Card className="hover:shadow-lg transition-shadow">
            <CardHeader>
                <CardTitle>{booking.projectInfo.name}</CardTitle>
                <CardDescription>Unit {booking.unitInfo.number}</CardDescription>
            </CardHeader>
            <CardContent>
                <p className="text-sm text-muted-foreground">Booking Date: {formatDate(booking.bookingDate)}</p>
            </CardContent>
            <CardFooter>
                <Button asChild className="w-full">
                    <Link href={`/buyer-dashboard/${booking.id}`}>View Details</Link>
                </Button>
            </CardFooter>
        </Card>
    );
}

export default function BuyerHomePage() {
    const { user, loading: authLoading, logout } = useAuth();
    const { bookings, isLoading: bookingsLoading } = useBookings();
    const router = useRouter();

    const handleLogout = async () => {
        await logout();
        router.push('/buyer-dashboard/login');
    }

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
    
    return (
         <div className="bg-muted/40 min-h-screen">
            <div className="max-w-5xl mx-auto py-8 px-4">
                <BuyerHeader onLogout={handleLogout} userName={user?.displayName} />
                 {bookings.length === 0 ? (
                    <Card>
                        <CardContent className="p-10 text-center text-muted-foreground">
                            <p>No properties found associated with this account.</p>
                            <p className="text-sm">Please contact your agent if you believe this is an error.</p>
                        </CardContent>
                    </Card>
                 ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {bookings.map(booking => (
                            <PropertyCard key={booking.id} booking={booking} />
                        ))}
                    </div>
                 )}
            </div>
        </div>
    );
}
