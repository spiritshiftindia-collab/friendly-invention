
'use client';

import * as React from "react"
import { SubAgentsSummary } from "@/components/agent/SubAgentsSummary";
import { SubAgentsTable } from "@/components/agent/SubAgentsTable";
import { SubAgentsFilters, type SubAgentFilterState } from "@/components/agent/SubAgentsFilters";
import type { AgentPerformanceData } from "@/lib/types";
import { useBookings } from "@/context/BookingContext";
import { useAuth } from "@/context/AuthContext";
import { useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { isWithinInterval } from "date-fns";

export default function SubAgentsOverviewPage() {
  const { user, loading: authLoading } = useAuth();
  const { isLoading: bookingsLoading, useAgentPerformanceData, agents } = useBookings();
  const allPerformanceData = useAgentPerformanceData();
  
  const [filters, setFilters] = useState<SubAgentFilterState>({
    project: 'all',
    status: 'all',
    dateRange: { from: undefined, to: undefined },
  });

  const subAgentData = useMemo(() => {
    // We get the full agent profiles and filter them down to just sub-agents
    return allPerformanceData.filter(d => !d.isSuperAgent && !d.isProject);
  }, [allPerformanceData]);


  const filteredData = useMemo(() => {
    let data = subAgentData;

    if (filters.project !== 'all') {
        data = data.filter(d => d.projects.has(filters.project));
    }
    
    if (filters.status !== 'all') {
        data = data.filter(a => {
            if (filters.status === 'Released') return a.earnedCommission > 0;
            if (filters.status === 'Pending') return a.pendingCommission > 0;
            return true;
        });
    }

    if (filters.dateRange.from && filters.dateRange.to) {
        data = data.filter(d => d.lastBookingDate && isWithinInterval(new Date(d.lastBookingDate), { start: filters.dateRange.from!, end: filters.dateRange.to! }));
    }

    return data;
  }, [subAgentData, filters]);


  if (authLoading || bookingsLoading) {
    return (
      <div className="flex-grow flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
        <SubAgentsSummary data={filteredData} />
        
        <SubAgentsTable data={filteredData} agents={agents} />
    </div>
  );
}
