
"use client";

import { useMemo } from "react";
import type { Booking, Project } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Landmark, IndianRupee, TrendingUp, Building, AlertTriangle, CheckCircle, Clock } from "lucide-react";
import { isBefore, startOfDay } from "date-fns";
import { useBookings } from "@/context/BookingContext";
import { calculateBookingCommission } from "@/lib/commission-logic";

interface ProjectDashboardHeaderProps {
  project: Project;
  bookings: Booking[];
}

const formatCurrency = (value: number) => {
    if (value >= 10000000) return `₹${(value / 10000000).toFixed(2)} Cr`;
    if (value >= 100000) return `₹${(value / 100000).toFixed(2)} L`;
    return `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
};

export function ProjectDashboardHeader({ project, bookings }: ProjectDashboardHeaderProps) {
    const { agents, projects } = useBookings();

    const summary = useMemo(() => {
        let totalSalesValue = 0;
        let totalCollected = 0;
        let overdueTasks = 0;
        let netCommission = 0;
        const today = startOfDay(new Date());

        bookings.forEach(booking => {
            totalSalesValue += booking.derivedTotalDue;
            totalCollected += booking.derivedTotalPaid;
            
            booking.milestones.forEach(m => {
                if (!m.completed && m.date && isBefore(startOfDay(new Date(m.date)), today)) {
                    overdueTasks++;
                }
            });

            const commissionDetails = calculateBookingCommission(booking, [project], agents);
            if(commissionDetails) {
                netCommission += commissionDetails.netCommission || 0;
            }
        });
        
        const lockIn = project.lockInPeriodMonths ? `${project.lockInPeriodMonths} months` : 'Not Set';
        
        return {
            unitsBooked: bookings.length,
            totalSalesValue,
            totalCollected,
            overdueTasks,
            lockIn,
            netCommission,
        };
    }, [project, bookings, agents]);

    const summaryCards = [
        { title: "Units Booked", value: summary.unitsBooked, icon: Building },
        { title: "Total Sale Value", value: formatCurrency(summary.totalSalesValue), icon: Landmark },
        { title: "Total Collected", value: formatCurrency(summary.totalCollected), icon: IndianRupee },
        { title: "Net Commission", value: formatCurrency(summary.netCommission), icon: TrendingUp, color: "text-green-600" },
        { title: "Overdue Tasks", value: summary.overdueTasks, icon: AlertTriangle, color: summary.overdueTasks > 0 ? "text-destructive" : "" },
        { title: "Lock-in Period", value: summary.lockIn, icon: Clock },
    ];

    return (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {summaryCards.map(item => (
                <Card key={item.title}>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">{item.title}</CardTitle>
                        <item.icon className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className={`text-2xl font-bold ${item.color || ''}`}>{item.value}</div>
                    </CardContent>
                </Card>
            ))}
        </div>
    );
}
