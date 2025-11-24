

"use client";

import { useMemo } from "react";
import { Users, IndianRupee, TrendingUp, Circle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AgentPerformanceData } from "@/lib/types";

interface SubAgentsSummaryProps {
  data: AgentPerformanceData[];
}

const formatCurrency = (value: number) => {
    if (typeof value !== 'number' || isNaN(value)) return '₹0';
    if (value >= 10000000) return `₹${(value / 10000000).toFixed(2)} Cr`;
    if (value >= 100000) return `₹${(value / 100000).toFixed(2)} L`;
    return `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
};

export function SubAgentsSummary({ data }: SubAgentsSummaryProps) {
  const summary = useMemo(() => {
    let totalEarned = 0;
    let totalPending = 0;
    
    data.forEach(subAgent => {
        totalEarned += subAgent.earnedCommission || 0;
        totalPending += subAgent.pendingCommission || 0;
    });

    return {
      totalSubAgents: data.length,
      totalEarned,
      totalPending,
    };
  }, [data]);

  return (
    <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Sub-Agents</CardTitle>
          <Users className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{summary.totalSubAgents}</div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Commission Released</CardTitle>
          <IndianRupee className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-green-600">{formatCurrency(summary.totalEarned)}</div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Commission Pending</CardTitle>
          <TrendingUp className="h-4 w-4 text-amber-500" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-amber-600">{formatCurrency(summary.totalPending)}</div>
        </CardContent>
      </Card>
    </div>
  );
}
