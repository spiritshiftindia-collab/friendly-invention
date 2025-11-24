

"use client";

import { useMemo } from "react";
import { useBookings } from "@/context/BookingContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle, CalendarCheck, BookOpen } from "lucide-react";
import { getBookingStatus } from "@/lib/utils";
import { isWithinInterval, addMonths } from "date-fns";
import type { DashboardFilterState } from "@/app/page";

interface BookingStatsProps {
    filters: DashboardFilterState;
}

const StatCard = ({ title, value, icon }: { title: string; value: string | number; icon: React.ReactNode;}) => (
    <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3">
             <CardTitle className="text-sm font-medium">{title}</CardTitle>
             <div className="text-muted-foreground">{icon}</div>
        </CardHeader>
        <CardContent className="p-3 pt-0">
             <div className="text-2xl font-bold">{value}</div>
        </CardContent>
    </Card>
);


export function BookingStats({ filters }: BookingStatsProps) {
    const { bookings } = useBookings();

    const stats = useMemo(() => {
        const now = new Date();
        const possessionThreshold = addMonths(now, 3); // Units nearing possession in the next 3 months

        let totalActive = 0;
        let totalOverdue = 0;
        let nearingPossession = 0;

        bookings.forEach(booking => {
            if (booking.status === 'resold' || booking.status === 'cancelled') {
                return;
            }
            
            totalActive++;

            const status = getBookingStatus(booking, now);
            if (status === 'overdue') {
                totalOverdue++;
            }
            
            // Find possession milestone
            const possessionMilestone = booking.milestones.find(m => m.name.toLowerCase().includes('possession'));
            if (possessionMilestone?.date && isWithinInterval(new Date(possessionMilestone.date), { start: now, end: possessionThreshold })) {
                nearingPossession++;
            }
        });
        
        return { totalActive, totalOverdue, nearingPossession };
    }, [bookings]);

    return (
        <div className="grid gap-4 md:grid-cols-3">
           <StatCard title="Active Bookings" value={stats.totalActive} icon={<BookOpen className="h-5 w-5" />} />
           <StatCard title="Overdue Tasks" value={stats.totalOverdue} icon={<AlertTriangle className="h-5 w-5" />} />
           <StatCard title="Nearing Possession" value={stats.nearingPossession} icon={<CalendarCheck className="h-5 w-5" />} />
        </div>
    );
}
