

"use client";

import { useMemo, useState } from "react";
import { useBookings } from "@/context/BookingContext";
import { useAuth } from "@/context/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { ArrowUpDown, ExternalLink } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import Link from "next/link";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { Separator } from "../ui/separator";
import type { AgentPerformanceData } from "@/lib/types";

const formatCurrency = (value: number) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const DesktopView = ({ sortedData, requestSort }: { sortedData: AgentPerformanceData[], requestSort: (key: keyof AgentPerformanceData | 'totalPotential' | 'totalSalesValue') => void }) => {
    const { user } = useAuth();
    const agentName = user?.displayName || 'agent';

    return (
        <div className="rounded-md border">
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead><Button variant="ghost" className="px-0" onClick={() => requestSort('name')}>Project <ArrowUpDown className="ml-2 h-4 w-4" /></Button></TableHead>
                        <TableHead><Button variant="ghost" className="px-0" onClick={() => requestSort('totalBookings')}>Units <ArrowUpDown className="ml-2 h-4 w-4" /></Button></TableHead>
                        <TableHead><Button variant="ghost" className="px-0" onClick={() => requestSort('totalPotential')}>Potential <ArrowUpDown className="ml-2 h-4 w-4" /></Button></TableHead>
                        <TableHead><Button variant="ghost" className="px-0" onClick={() => requestSort('earnedCommission')}>Released <ArrowUpDown className="ml-2 h-4 w-4" /></Button></TableHead>
                        <TableHead><Button variant="ghost" className="px-0" onClick={() => requestSort('pendingCommission')}>Pending <ArrowUpDown className="ml-2 h-4 w-4" /></Button></TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {sortedData.map(p => {
                        const totalPotential = p.earnedCommission + p.pendingCommission;
                        return (
                            <TableRow key={p.id}>
                                <TableCell className="font-medium">{p.name}</TableCell>
                                <TableCell>{p.totalBookings}</TableCell>
                                <TableCell>{formatCurrency(totalPotential)}</TableCell>
                                <TableCell className="text-green-600 font-semibold">{formatCurrency(p.earnedCommission)}</TableCell>
                                <TableCell className="text-amber-600 font-semibold">{formatCurrency(p.pendingCommission)}</TableCell>
                                <TableCell className="text-right">
                                    <Button asChild variant="outline" size="sm">
                                        <Link href={`/super-agent-dashboard/${encodeURIComponent(agentName)}/commission/${p.id}/units`}>
                                            <ExternalLink className="mr-2 h-3 w-3" /> View Units
                                        </Link>
                                    </Button>
                                </TableCell>
                            </TableRow>
                        )
                    })}
                </TableBody>
            </Table>
        </div>
    )
};

const MobileView = ({ sortedData }: { sortedData: AgentPerformanceData[] }) => {
     const { user } = useAuth();
     const agentName = user?.displayName || 'agent';
    return (
        <div className="space-y-4">
            {sortedData.map(p => {
                 const totalPotential = p.earnedCommission + p.pendingCommission;
                 const releasePercentage = totalPotential > 0 ? (p.earnedCommission / totalPotential) * 100 : 0;
                return (
                    <Card key={p.id}>
                        <CardHeader className="pb-4">
                            <CardTitle className="text-base">{p.name}</CardTitle>
                            <CardDescription>{p.totalBookings} units</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                             <div>
                                <div className="flex justify-between text-xs text-muted-foreground mb-1">
                                    <span>Release Progress</span>
                                    <span>{releasePercentage.toFixed(0)}%</span>
                                </div>
                                <Progress value={releasePercentage} className="h-2" />
                            </div>
                            <Separator/>
                            <div className="text-sm space-y-1">
                                 <div className="flex justify-between">
                                    <span className="text-muted-foreground">Released</span>
                                    <span className="font-semibold text-green-600">{formatCurrency(p.earnedCommission)}</span>
                                </div>
                                 <div className="flex justify-between">
                                    <span className="text-muted-foreground">Pending</span>
                                    <span className="font-semibold text-amber-600">{formatCurrency(p.pendingCommission)}</span>
                                </div>
                            </div>
                        </CardContent>
                        <CardFooter className="bg-muted/50 p-3">
                            <Button asChild variant="secondary" size="sm" className="w-full">
                                <Link href={`/super-agent-dashboard/${encodeURIComponent(agentName)}/commission/${p.id}/units`}>
                                    View Units <ExternalLink className="ml-2 h-3 w-3" />
                                </Link>
                            </Button>
                        </CardFooter>
                    </Card>
                )
            })}
        </div>
    )
}

export function SuperAgentCommissionDashboard() {
    const isMobile = useIsMobile();
    const { useAgentPerformanceData } = useBookings();
    const allPerformanceData = useAgentPerformanceData();
    const projectPerformanceData = allPerformanceData.filter(d => d.isProject);

    const [sortConfig, setSortConfig] = useState<{ key: keyof AgentPerformanceData | 'totalPotential' | 'totalSalesValue'; direction: 'asc' | 'desc' } | null>({ key: "totalPotential", direction: "desc" });

    const sortedData = useMemo(() => {
        return [...projectPerformanceData].sort((a, b) => {
            if (!sortConfig) return 0;
            const { key, direction } = sortConfig;
            
            const getSortableValue = (item: AgentPerformanceData) => {
                if (key === 'totalPotential') {
                    return item.earnedCommission + item.pendingCommission;
                }
                return item[key as keyof AgentPerformanceData] || 0;
            }
            const aVal = getSortableValue(a);
            const bVal = getSortableValue(b);

            if (aVal < bVal) return direction === 'asc' ? -1 : 1;
            if (aVal > bVal) return direction === 'asc' ? 1 : -1;
            return 0;
        });
    }, [projectPerformanceData, sortConfig]);

    const requestSort = (key: keyof AgentPerformanceData | 'totalPotential') => {
        let direction: 'asc' | 'desc' = 'asc';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
          direction = 'desc';
        }
        setSortConfig({ key, direction });
    };

    if (isMobile === undefined) {
        return null;
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>My Commission</CardTitle>
                <CardDescription>A project-wise breakdown of your potential and released commission.</CardDescription>
            </CardHeader>
            <CardContent className="p-0 sm:p-6">
                 {isMobile 
                    ? <MobileView sortedData={sortedData} />
                    : <DesktopView sortedData={sortedData} requestSort={requestSort} />
                }
            </CardContent>
        </Card>
    );
}
