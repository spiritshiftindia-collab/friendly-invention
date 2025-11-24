

'use client';

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { ArrowUpDown, ExternalLink } from "lucide-react";
import { AgentPerformanceData } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/context/AuthContext";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { Separator } from "@/components/ui/separator";
import { formatDate } from "@/lib/utils";

interface SubAgentTableProps {
  data: AgentPerformanceData[];
}

const formatCurrency = (value: number) => {
    if (typeof value !== 'number' || isNaN(value)) {
        return '₹0';
    }
    return `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
};

const DesktopView = ({ sortedData, requestSort }: { sortedData: AgentPerformanceData[], requestSort: (key: keyof AgentPerformanceData | 'totalCommission') => void }) => {
    const { user } = useAuth();
    const agentName = user?.displayName || 'agent';

    const headerConfig = [
        { key: "name", label: "Sub-Agent Name" },
        { key: "totalBookings", label: "Bookings" },
        { key: 'totalCommission', label: "Total Commission"},
        { key: "earnedCommission", label: "Released" },
        { key: "pendingCommission", label: "Pending" },
        { key: "lastBookingDate", label: "Last Booking" },
    ];
    return (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                {headerConfig.map(header => (
                    <TableHead key={header.key}>
                        <Button variant="ghost" onClick={() => requestSort(header.key as any)} className="px-0">
                            {header.label}
                            <ArrowUpDown className="ml-2 h-4 w-4" />
                        </Button>
                    </TableHead>
                ))}
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedData.length > 0 ? sortedData.map((item) => {
                const totalCommission = item.earnedCommission + item.pendingCommission;
                return (
                    <TableRow key={item.id + item.name}>
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell>{item.totalBookings}</TableCell>
                    <TableCell className="font-semibold">{formatCurrency(totalCommission)}</TableCell>
                    <TableCell><Badge variant="secondary" className="bg-green-100 text-green-800">{formatCurrency(item.earnedCommission)}</Badge></TableCell>
                    <TableCell><Badge variant="secondary" className="bg-amber-100 text-amber-800">{formatCurrency(item.pendingCommission)}</Badge></TableCell>
                    <TableCell>{formatDate(item.lastBookingDate)}</TableCell>
                    <TableCell className="text-right">
                        <Button asChild variant="outline" size="sm">
                           <Link href={`/sub-agents/dashboard/${item.id}`}>
                                View Details <ExternalLink className="ml-2 h-3 w-3"/>
                            </Link>
                        </Button>
                    </TableCell>
                    </TableRow>
                )
              }) : (
                <TableRow>
                    <TableCell colSpan={headerConfig.length + 1} className="h-24 text-center">
                        No sub-agent data available for the selected criteria.
                    </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
    )
}

const MobileView = ({ sortedData }: { sortedData: AgentPerformanceData[] }) => {
    return (
        <div className="space-y-4">
            {sortedData.map(item => (
                 <Card key={item.id}>
                    <CardHeader className="pb-4">
                        <CardTitle className="text-base">{item.name}</CardTitle>
                        <CardDescription>
                            {item.totalBookings} Bookings
                            {item.lastBookingDate ? ` | Last: ${formatDate(item.lastBookingDate)}` : ''}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        <Separator />
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-muted-foreground">Released</span>
                            <Badge variant="secondary" className="bg-green-100 text-green-800">{formatCurrency(item.earnedCommission)}</Badge>
                        </div>
                         <div className="flex justify-between items-center text-sm">
                            <span className="text-muted-foreground">Pending</span>
                            <Badge variant="secondary" className="bg-amber-100 text-amber-800">{formatCurrency(item.pendingCommission)}</Badge>
                        </div>
                    </CardContent>
                    <CardFooter className="bg-muted/50 p-3">
                         <Button asChild variant="secondary" size="sm" className="w-full">
                           <Link href={`/sub-agents/dashboard/${item.id}`}>
                                View Details <ExternalLink className="ml-2 h-3 w-3"/>
                            </Link>
                        </Button>
                    </CardFooter>
                 </Card>
            ))}
        </div>
    )
}


export function SubAgentsTable({ data }: SubAgentTableProps) {
  const isMobile = useIsMobile();
  const [sortConfig, setSortConfig] = useState<{ key: keyof AgentPerformanceData | 'totalCommission'; direction: 'asc' | 'desc' } | null>({ key: "earnedCommission", direction: "desc" });
  
  if (isMobile === undefined) {
    return null;
  }

  const sortedData = useMemo(() => {
    return [...data].sort((a, b) => {
        if (!sortConfig) return 0;
        const { key, direction } = sortConfig;
        
        let aVal, bVal;

        if (key === 'totalCommission') {
            aVal = a.earnedCommission + a.pendingCommission;
            bVal = b.earnedCommission + b.pendingCommission;
        } else {
            aVal = a[key as keyof AgentPerformanceData];
            bVal = b[key as keyof AgentPerformanceData];
        }

        if (aVal === null || aVal === undefined) return 1;
        if (bVal === null || bVal === undefined) return -1;
        
        if (typeof aVal === 'string' && typeof bVal === 'string') {
            return direction === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
        }
        
        if (Number(aVal) < Number(bVal)) return direction === 'asc' ? -1 : 1;
        if (Number(aVal) > Number(bVal)) return direction === 'asc' ? 1 : -1;
        return 0;
    });
  }, [data, sortConfig]);

  const requestSort = (key: keyof AgentPerformanceData | 'totalCommission') => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };


  return (
    <Card>
      <CardHeader>
        <CardTitle>Sub-Agent Performance</CardTitle>
        <CardDescription>Breakdown of commission for each sub-agent.</CardDescription>
      </CardHeader>
      <CardContent>
        {isMobile ? 
            <MobileView sortedData={sortedData} /> : 
            <DesktopView sortedData={sortedData} requestSort={requestSort} />
        }
      </CardContent>
    </Card>
  );
}

    