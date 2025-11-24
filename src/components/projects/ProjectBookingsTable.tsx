
"use client";

import { useMemo, useState } from "react";
import type { Booking } from "@/lib/types";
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
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowUpDown, ExternalLink, Search, Loader2 } from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";
import { getBookingStatus, parseArea } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { useBookings } from "@/context/BookingContext";
import { useAuth } from "@/context/AuthContext";

interface ProjectBookingsTableProps {
  bookings: Booking[];
}

const formatCurrency = (value: number) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const DesktopView = ({ sortedBookings, requestSort }: { sortedBookings: (Booking & { totalPaid: number; agentCommission: number })[], requestSort: (key: any) => void }) => (
    <div className="rounded-md border">
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead><Button variant="ghost" onClick={() => requestSort('unitInfo.number')} className="px-0">Unit <ArrowUpDown className="ml-2 h-4 w-4" /></Button></TableHead>
                    <TableHead><Button variant="ghost" onClick={() => requestSort('buyerName')} className="px-0">Buyer <ArrowUpDown className="ml-2 h-4 w-4" /></Button></TableHead>
                    <TableHead><Button variant="ghost" onClick={() => requestSort('bookingDate')} className="px-0">Date <ArrowUpDown className="ml-2 h-4 w-4" /></Button></TableHead>
                    <TableHead><Button variant="ghost" onClick={() => requestSort('totalPaid')} className="px-0">Paid <ArrowUpDown className="ml-2 h-4 w-4" /></Button></TableHead>
                    <TableHead><Button variant="ghost" onClick={() => requestSort('agentCommission')} className="px-0">Commission <ArrowUpDown className="ml-2 h-4 w-4" /></Button></TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {sortedBookings.length > 0 ? sortedBookings.map(b => (
                    <TableRow key={b.id}>
                        <TableCell className="font-medium">{b.unitInfo.number}</TableCell>
                        <TableCell>{b.buyerName}</TableCell>
                        <TableCell>{b.bookingDate ? format(new Date(b.bookingDate), 'dd MMM, yyyy') : '-'}</TableCell>
                        <TableCell>{formatCurrency(b.totalPaid)}</TableCell>
                        <TableCell>{formatCurrency(b.agentCommission)}</TableCell>
                        <TableCell><Badge variant={getBookingStatus(b, new Date()) === 'completed' ? 'default' : getBookingStatus(b, new Date()) === 'overdue' ? 'destructive' : 'secondary'} className={cn(getBookingStatus(b, new Date()) === 'completed' && 'bg-green-600')}>{getBookingStatus(b, new Date())}</Badge></TableCell>
                        <TableCell className="text-right">
                            <Button asChild variant="outline" size="sm">
                                <Link href={`/booking/${b.id}`}>
                                    <ExternalLink className="mr-2 h-3 w-3" /> View
                                </Link>
                            </Button>
                        </TableCell>
                    </TableRow>
                )) : (
                    <TableRow>
                        <TableCell colSpan={7} className="h-24 text-center">No bookings found for the selected filters.</TableCell>
                    </TableRow>
                )}
            </TableBody>
        </Table>
    </div>
);

const MobileView = ({ sortedBookings }: { sortedBookings: (Booking & { totalPaid: number; agentCommission: number })[] }) => (
    <div className="space-y-4">
        {sortedBookings.map(b => (
            <Card key={b.id}>
                <CardHeader className="pb-4">
                    <div className="flex justify-between items-start">
                        <CardTitle className="text-base">Unit {b.unitInfo.number}</CardTitle>
                        <Badge variant={getBookingStatus(b, new Date()) === 'completed' ? 'default' : getBookingStatus(b, new Date()) === 'overdue' ? 'destructive' : 'secondary'} className={cn(getBookingStatus(b, new Date()) === 'completed' && 'bg-green-600')}>
                            {getBookingStatus(b, new Date())}
                        </Badge>
                    </div>
                    <CardDescription>{b.buyerName} &bull; {b.bookingDate ? format(new Date(b.bookingDate), 'dd MMM, yyyy') : '-'}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                    <div className="flex justify-between">
                        <span className="text-muted-foreground">Amount Paid</span>
                        <span className="font-semibold">{formatCurrency(b.totalPaid)}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-muted-foreground">Commission</span>
                        <span className="font-semibold">{formatCurrency(b.agentCommission)}</span>
                    </div>
                </CardContent>
                <CardFooter className="p-2 bg-muted/50">
                    <Button asChild variant="secondary" size="sm" className="w-full">
                        <Link href={`/booking/${b.id}`}>
                            View Details <ExternalLink className="ml-2 h-3 w-3" />
                        </Link>
                    </Button>
                </CardFooter>
            </Card>
        ))}
    </div>
);


export function ProjectBookingsTable({ bookings }: ProjectBookingsTableProps) {
  const { user } = useAuth();
  const { projects } = useBookings();
  const isMobile = useIsMobile();
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>({ key: "bookingDate", direction: "desc" });

  const enrichedBookings = useMemo(() => {
    return bookings.map(b => {
      const totalPaid = (b.payments || []).reduce((acc, p) => acc + (p.grossAmount ?? p.amount), 0);
      
      const project = projects.find(p => p.name === b.projectInfo.name);
      const commissionRule = b.commission?.value ? b.commission : project?.defaultCommission;
      let agentCommission = 0;

      if (commissionRule && user) {
          const agentSplit = commissionRule.agents.find(a => a.userId === user.uid);
          if (agentSplit) {
              const unitValue = b.financials.netBasicCost ?? 0;
              let grossBookingCommission = 0;
              if (commissionRule.type === 'percentage') {
                  grossBookingCommission = (unitValue * commissionRule.value) / 100;
              } else if (commissionRule.type === 'fixed') {
                  grossBookingCommission = commissionRule.value;
              } else if (commissionRule.type === 'perSqFt' && commissionRule.perSqFtAreaType) {
                  const area = parseArea(b.unitInfo[commissionRule.perSqFtAreaType]);
                  if (area) grossBookingCommission = area * commissionRule.value;
              }
              agentCommission = (grossBookingCommission * agentSplit.sharePercentage) / 100;
          }
      }

      return { ...b, totalPaid, agentCommission };
    })
  }, [bookings, projects, user]);

  const filteredBookings = useMemo(() => {
    const now = new Date();
    return enrichedBookings.filter(b => {
      const statusMatch = statusFilter === 'all' || getBookingStatus(b, now) === statusFilter;
      const searchMatch = !searchTerm ||
        b.buyerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        b.unitInfo.number.toLowerCase().includes(searchTerm.toLowerCase());
      return statusMatch && searchMatch;
    });
  }, [enrichedBookings, statusFilter, searchTerm]);

  const sortedBookings = useMemo(() => {
    return [...filteredBookings].sort((a, b) => {
        if (!sortConfig) return 0;
        const { key, direction } = sortConfig;
        
        const getNestedValue = (obj: any, path: string) => path.split('.').reduce((o, i) => o?.[i], obj);

        let aVal = getNestedValue(a, key);
        let bVal = getNestedValue(b, key);

        if (key === 'bookingDate' && a.bookingDate && b.bookingDate) {
             aVal = new Date(a.bookingDate).getTime();
             bVal = new Date(b.bookingDate).getTime();
        }

        if (aVal === null || aVal === undefined) return 1;
        if (bVal === null || bVal === undefined) return -1;
        
        if (aVal < bVal) return direction === 'asc' ? -1 : 1;
        if (aVal > bVal) return direction === 'asc' ? 1 : -1;
        return 0;
    });
  }, [filteredBookings, sortConfig]);

  const requestSort = (key: any) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };
  
  if (isMobile === undefined) {
    return <div className="flex justify-center items-center p-10"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <Card>
        <CardHeader>
            <CardTitle>Bookings Breakdown</CardTitle>
            <CardDescription>Detailed list of all bookings within this project.</CardDescription>
        </CardHeader>
        <CardContent>
            <div className="flex flex-col sm:flex-row gap-4 mb-4">
                <div className="relative flex-grow">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Search buyer or unit..." className="pl-10" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                </div>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-full sm:w-[180px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All Statuses</SelectItem>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="overdue">Overdue</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                    </SelectContent>
                </Select>
            </div>
            {isMobile ? 
                <MobileView sortedBookings={sortedBookings} /> :
                <DesktopView sortedBookings={sortedBookings} requestSort={requestSort} />
            }
        </CardContent>
    </Card>
  );
}
