
"use client";

import { useMemo } from "react";
import { useBookings } from "@/context/BookingContext";
import { useAuth } from "@/context/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { IndianRupee, Landmark, Users, Building, Banknote } from "lucide-react";
import { calculateBookingCommission, getAgentCommissionStatusForBooking } from "@/lib/commission-logic";

const formatCurrency = (value: number) => {
    if (value >= 10000000) {
        return `₹${(value / 10000000).toFixed(2)} Cr`;
    }
    if (value >= 100000) {
        return `₹${(value / 100000).toFixed(2)} L`;
    }
    return `₹${value.toLocaleString('en-IN')}`;
}

export function StatsCards() {
  const { bookings, agents, projects, commissionInvoices } = useBookings();
  const { user } = useAuth();

  const summary = useMemo(() => {
    const activeBookings = bookings.filter(b => b.status === 'active');
    
    const totalSalesValue = activeBookings.reduce((sum, b) => sum + (b.derivedTotalDue || 0), 0);
        
    const totalCollected = activeBookings.reduce((sum, b) => sum + (b.derivedTotalPaid || 0), 0);

    const totalUnitsSold = activeBookings.length;

    const totalSubAgents = agents.filter(d => !projects.some(p => p.id === d.id) && d.userId !== user?.uid).length;
    
    let totalNetCommission = 0;
    
    if (user?.uid) {
        activeBookings.forEach(booking => {
            const commissionDetails = calculateBookingCommission(booking, projects, agents);
            const userAgentSplit = commissionDetails?.agents.find(a => a.userId === user.uid);
            if(userAgentSplit) {
                totalNetCommission += userAgentSplit.netPayable;
            }
        });
    }
    
    const totalCommissionReceived = commissionInvoices
        .filter(inv => inv.status === 'paid' || inv.paymentStatus === 'full' || inv.paymentStatus === 'partial')
        .flatMap(inv => inv.payments || [])
        .reduce((sum, payment) => sum + (payment.grossAmount ?? payment.amount), 0);


    return {
      totalSalesValue,
      totalCollected,
      unitsSold: totalUnitsSold,
      totalSubAgents,
      totalNetCommission,
      totalCommissionReceived,
    };
  }, [bookings, agents, projects, commissionInvoices, user]);

  return (
    <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Sales Value</CardTitle>
          <Landmark className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{formatCurrency(summary.totalSalesValue)}</div>
          <p className="text-xs text-muted-foreground">Value of all active bookings</p>
        </CardContent>
      </Card>
       <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Net Commission Earned</CardTitle>
          <IndianRupee className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-amber-600">{formatCurrency(summary.totalNetCommission)}</div>
          <p className="text-xs text-muted-foreground">Your total net earned commission</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Commission Received</CardTitle>
          <Banknote className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-green-600">{formatCurrency(summary.totalCommissionReceived)}</div>
          <p className="text-xs text-muted-foreground">Gross amount received from developers</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Collected (from Buyers)</CardTitle>
          <IndianRupee className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{formatCurrency(summary.totalCollected)}</div>
          <p className="text-xs text-muted-foreground">Gross amount received from buyers</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Units Sold</CardTitle>
          <Building className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{summary.unitsSold}</div>
          <p className="text-xs text-muted-foreground">Total active bookings</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Sub-Agents</CardTitle>
          <Users className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{summary.totalSubAgents}</div>
          <p className="text-xs text-muted-foreground">Agents in your network</p>
        </CardContent>
      </Card>
    </div>
  );
}
