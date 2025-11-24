

'use client';

import { useMemo, useState } from "react";
import { useBookings } from "@/context/BookingContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { ArrowUpDown, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { Separator } from "../ui/separator";
import type { AgentPerformanceData } from "@/lib/types";

const formatCurrency = (value: number) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const DesktopView = ({ sortedData, requestSort }: { sortedData: AgentPerformanceData[], requestSort: (key: keyof AgentPerformanceData | 'totalPotential' | 'totalSalesValue') => void }) => (
    <div className="rounded-md border">
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead><Button variant="ghost" className="px-0" onClick={() => requestSort('name')}>Project Name <ArrowUpDown className="ml-2 h-4 w-4" /></Button></TableHead>
                    <TableHead><Button variant="ghost" className="px-0" onClick={() => requestSort('totalBookings')}>Units Sold <ArrowUpDown className="ml-2 h-4 w-4" /></Button></TableHead>
                    <TableHead><Button variant="ghost" className="px-0" onClick={() => requestSort('totalSalesValue')}>Sales Value <ArrowUpDown className="ml-2 h-4 w-4" /></Button></TableHead>
                    <TableHead><Button variant="ghost" className="px-0" onClick={() => requestSort('totalPotential')}>Total Net Commission <ArrowUpDown className="ml-2 h-4 w-4" /></Button></TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {sortedData.map(p => {
                    const totalPotential = p.netCommission;
                    return (
                        <TableRow key={p.id}>
                            <TableCell className="font-medium">{p.name}</TableCell>
                            <TableCell>{p.totalBookings}</TableCell>
                            <TableCell>{formatCurrency(p.totalSalesValue)}</TableCell>
                            <TableCell className="font-semibold">{formatCurrency(totalPotential)}</TableCell>
                            <TableCell className="text-right">
                                <Button asChild variant="outline" size="sm">
                                    <Link href={`/projects/${p.id}`}>
                                        <ExternalLink className="mr-2 h-3 w-3" /> View Project
                                    </Link>
                                </Button>
                            </TableCell>
                        </TableRow>
                    )
                })}
            </TableBody>
        </Table>
    </div>
);

const MobileView = ({ sortedData }: { sortedData: AgentPerformanceData[] }) => (
    <div className="space-y-4">
        {sortedData.map(p => (
            <Card key={p.id}>
                <CardHeader className="pb-4">
                    <CardTitle className="text-base">{p.name}</CardTitle>
                    <CardDescription>{p.totalBookings} units sold &bull; {formatCurrency(p.totalSalesValue)}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                    <Separator/>
                    <div className="text-sm space-y-1">
                         <div className="flex justify-between">
                            <span className="text-muted-foreground">Net Commission</span>
                            <span className="font-bold">{formatCurrency(p.netCommission)}</span>
                        </div>
                    </div>
                </CardContent>
                <CardFooter className="bg-muted/50 p-3">
                    <Button asChild variant="secondary" size="sm" className="w-full">
                        <Link href={`/projects/${p.id}`}>
                            View Project Dashboard <ExternalLink className="ml-2 h-3 w-3" />
                        </Link>
                    </Button>
                </CardFooter>
            </Card>
        ))}
    </div>
);

export function TopPerformingProjects() {
    const { useAgentPerformanceData } = useBookings();
    const allPerformanceData = useAgentPerformanceData();
    const projectPerformanceData = allPerformanceData.filter(d => d.isProject);

    const isMobile = useIsMobile();
    const [sortConfig, setSortConfig] = useState<{ key: keyof AgentPerformanceData | 'totalPotential' | 'totalSalesValue'; direction: 'asc' | 'desc' } | null>({ key: "totalSalesValue", direction: "desc" });

    const sortedData = [...projectPerformanceData].sort((a, b) => {
        if (!sortConfig) return 0;
        const { key, direction } = sortConfig;
        
        const getSortableValue = (item: AgentPerformanceData) => {
            if (key === 'totalPotential') {
                return item.netCommission;
            }
            return item[key as keyof AgentPerformanceData] || 0;
        }
        const aVal = getSortableValue(a);
        const bVal = getSortableValue(b);

        if (aVal < bVal) return direction === 'asc' ? -1 : 1;
        if (aVal > bVal) return direction === 'asc' ? 1 : -1;
        return 0;
    }).slice(0, 5); // Take top 5

    const requestSort = (key: keyof AgentPerformanceData | 'totalPotential' | 'totalSalesValue') => {
        let direction: 'asc' | 'desc' = 'asc';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
          direction = 'desc';
        }
        setSortConfig({ key, direction });
    };
    
    if (isMobile === undefined) {
      return null;
    }

    if (projectPerformanceData.length === 0) {
        return null;
    }

    return (
        <Card className="flex flex-col h-full">
            <CardHeader>
                <CardTitle>Top Performing Projects</CardTitle>
                <CardDescription>Your most successful projects based on sales and commissions.</CardDescription>
            </CardHeader>
            <CardContent className="p-0 sm:p-6 flex-grow">
                {isMobile 
                    ? <MobileView sortedData={sortedData} />
                    : <DesktopView sortedData={sortedData} requestSort={requestSort} />
                }
            </CardContent>
            <CardFooter className="pt-4 border-t mt-auto">
                <Button asChild size="sm" className="w-full" variant="secondary">
                    <Link href="/admin">View All Projects</Link>
                </Button>
            </CardFooter>
        </Card>
    );
}
