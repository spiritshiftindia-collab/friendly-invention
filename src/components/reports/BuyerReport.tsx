
'use client';

import { useMemo, useState } from 'react';
import { useBookings } from '@/context/BookingContext';
import type { Booking, Buyer } from '@/lib/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '../ui/card';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '../ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { Button } from '../ui/button';
import { Check, ChevronsUpDown, ExternalLink, Columns, Search, FileDown, X, Loader2 } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { cn, formatDate } from '@/lib/utils';
import Link from 'next/link';
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '../ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '../ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useIsMobile } from '@/hooks/use-is-mobile';
import { Separator } from '../ui/separator';

const formatCurrency = (value: number | null | undefined) => {
  if (value === null || value === undefined) return 'N/A';
  return `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
};

const initialColumns = {
    unit: true,
    project: true,
    buyer: true,
    bookingDate: false,
    propertyType: false,
    superArea: false,
    totalCost: true,
    totalPaid: true,
    balanceDue: true,
};

type ColumnVisibility = typeof initialColumns;

const DesktopView = ({ bookings, columnVisibility, getJointBuyerName }: { bookings: Booking[], columnVisibility: ColumnVisibility, getJointBuyerName: (booking: Booking) => string | null }) => (
    <div className="rounded-md border">
        <Table>
            <TableHeader>
                <TableRow>
                    {columnVisibility.unit && <TableHead>Unit</TableHead>}
                    {columnVisibility.project && <TableHead>Project</TableHead>}
                    {columnVisibility.buyer && <TableHead>Buyer</TableHead>}
                    {columnVisibility.bookingDate && <TableHead>Booking Date</TableHead>}
                    {columnVisibility.propertyType && <TableHead>Type</TableHead>}
                    {columnVisibility.superArea && <TableHead>Area</TableHead>}
                    {columnVisibility.totalCost && <TableHead className="text-right">Total Cost</TableHead>}
                    {columnVisibility.totalPaid && <TableHead className="text-right">Total Paid</TableHead>}
                    {columnVisibility.balanceDue && <TableHead className="text-right">Balance</TableHead>}
                    <TableHead className="w-12 text-right"></TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {bookings.map(b => {
                    const jointBuyerName = getJointBuyerName(b);
                    return (
                    <TableRow key={b.id}>
                        {columnVisibility.unit && <TableCell className="font-medium">{b.unitInfo.number}</TableCell>}
                        {columnVisibility.project && <TableCell>{b.projectInfo.name}</TableCell>}
                        {columnVisibility.buyer && <TableCell>
                            <div>
                                <span className="font-medium">{b.buyerName}</span>
                                {jointBuyerName && (
                                    <p className="text-xs text-muted-foreground">& {jointBuyerName}</p>
                                )}
                            </div>
                        </TableCell>}
                        {columnVisibility.bookingDate && <TableCell>{formatDate(b.bookingDate)}</TableCell>}
                        {columnVisibility.propertyType && <TableCell>{b.unitInfo.propertyType}</TableCell>}
                        {columnVisibility.superArea && <TableCell>{b.unitInfo.superBuiltUpArea}</TableCell>}
                        {columnVisibility.totalCost && <TableCell className="text-right">{formatCurrency(b.derivedTotalDue)}</TableCell>}
                        {columnVisibility.totalPaid && <TableCell className="text-right text-green-600">{formatCurrency(b.derivedTotalPaid)}</TableCell>}
                        {columnVisibility.balanceDue && <TableCell className="text-right text-destructive">{formatCurrency(b.derivedBalance)}</TableCell>}
                        <TableCell className="text-right">
                            <Button asChild variant="ghost" size="icon">
                                <Link href={`/booking/${b.id}`}><ExternalLink className="h-4 w-4" /></Link>
                            </Button>
                        </TableCell>
                    </TableRow>
                )})}
            </TableBody>
        </Table>
    </div>
);

const MobileView = ({ bookings, getJointBuyerName }: { bookings: Booking[], getJointBuyerName: (booking: Booking) => string | null }) => (
    <div className="space-y-4">
        {bookings.map(b => {
            const jointBuyerName = getJointBuyerName(b);
            return (
                <Card key={b.id}>
                    <CardHeader className="pb-4">
                        <CardTitle className="text-base">{b.projectInfo.name} - Unit {b.unitInfo.number}</CardTitle>
                        <CardDescription>
                            Buyer: {b.buyerName}
                            {jointBuyerName && ` & ${jointBuyerName}`}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                         <Separator />
                         <div className="text-sm space-y-1">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Total Cost</span>
                                <span className="font-semibold">{formatCurrency(b.derivedTotalDue)}</span>
                            </div>
                             <div className="flex justify-between">
                                <span className="text-muted-foreground">Total Paid</span>
                                <span className="font-semibold text-green-600">{formatCurrency(b.derivedTotalPaid)}</span>
                            </div>
                             <div className="flex justify-between">
                                <span className="text-muted-foreground">Balance Due</span>
                                <span className="font-semibold text-destructive">{formatCurrency(b.derivedBalance)}</span>
                            </div>
                         </div>
                    </CardContent>
                    <CardFooter className="bg-muted/50 p-3">
                         <Button asChild variant="secondary" size="sm" className="w-full">
                            <Link href={`/booking/${b.id}`}>
                                View Details <ExternalLink className="ml-2 h-3 w-3"/>
                            </Link>
                        </Button>
                    </CardFooter>
                </Card>
            )
        })}
    </div>
);


export function BuyerReport() {
  const { bookings, buyers } = useBookings();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const [selectedBuyerIds, setSelectedBuyerIds] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [columnVisibility, setColumnVisibility] = useState<ColumnVisibility>(initialColumns);

  const selectedBuyers = useMemo(() => {
    return buyers.filter(b => selectedBuyerIds.includes(b.id));
  }, [selectedBuyerIds, buyers]);

  const buyerBookings = useMemo(() => {
    if (selectedBuyerIds.length === 0) return [];
    
    const buyerIdSet = new Set(selectedBuyerIds);

    return bookings
        .filter(b => buyerIdSet.has(b.buyerId) || (b.jointBuyerId && buyerIdSet.has(b.jointBuyerId)))
        .sort((a,b) => new Date(b.bookingDate!).getTime() - new Date(a.bookingDate!).getTime());
  }, [selectedBuyerIds, bookings]);
  
  const summary = useMemo(() => {
    return buyerBookings.reduce((acc, booking) => {
        acc.totalCost += booking.derivedTotalDue;
        acc.totalPaid += booking.derivedTotalPaid;
        acc.balanceDue += booking.derivedBalance;
        return acc;
    }, { totalCost: 0, totalPaid: 0, balanceDue: 0});
  }, [buyerBookings]);
  
  const handleExport = () => {
    toast({ title: 'Exporting...', description: 'CSV export functionality is coming soon.' });
  }
  
  const handleSelectBuyer = (buyerId: string) => {
      setSelectedBuyerIds(prev => 
        prev.includes(buyerId) 
            ? prev.filter(id => id !== buyerId)
            : [...prev, buyerId]
      );
  }

  const getJointBuyerName = (booking: Booking): string | null => {
      if (!booking.jointBuyerId) return null;
      const jointBuyer = buyers.find(b => b.id === booking.jointBuyerId);
      return jointBuyer?.fullName || null;
  }
  
  if (isMobile === undefined) {
    return (
        <div className="flex justify-center items-center h-64">
            <Loader2 className="h-8 w-8 animate-spin" />
        </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row gap-4 justify-between">
            <div>
                 <CardTitle>Buyer Portfolio Report</CardTitle>
                 <CardDescription>Select one or more buyers to view a summary of their properties.</CardDescription>
            </div>
            <div className="flex gap-2">
                 <Popover open={open} onOpenChange={setOpen}>
                    <PopoverTrigger asChild>
                        <Button
                            variant="outline"
                            role="combobox"
                            aria-expanded={open}
                            className="w-full sm:w-[300px] justify-between"
                        >
                            <span className="truncate">
                                {selectedBuyers.length === 0 && "Select buyer(s)..."}
                                {selectedBuyers.length === 1 && selectedBuyers[0].fullName}
                                {selectedBuyers.length > 1 && `${selectedBuyers.length} buyers selected`}
                            </span>
                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[300px] p-0">
                        <Command>
                            <CommandInput placeholder="Search buyer..." />
                            <CommandList>
                                <CommandEmpty>No buyer found.</CommandEmpty>
                                <CommandGroup>
                                {buyers.map((buyer) => (
                                    <CommandItem
                                        key={buyer.id}
                                        value={buyer.fullName}
                                        onSelect={() => handleSelectBuyer(buyer.id)}
                                    >
                                        <Check className={cn("mr-2 h-4 w-4", selectedBuyerIds.includes(buyer.id) ? "opacity-100" : "opacity-0")} />
                                        {buyer.fullName}
                                    </CommandItem>
                                ))}
                                </CommandGroup>
                            </CommandList>
                        </Command>
                    </PopoverContent>
                </Popover>
                 <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="outline"><Columns className="mr-2 h-4 w-4" /> View</Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                        <DropdownMenuLabel>Toggle Columns</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        {Object.keys(initialColumns).map((key) => (
                            <DropdownMenuCheckboxItem
                                key={key}
                                checked={columnVisibility[key as keyof ColumnVisibility]}
                                onCheckedChange={(checked) => setColumnVisibility(prev => ({...prev, [key]: checked}))}
                                disabled={isMobile}
                            >
                                {key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}
                            </DropdownMenuCheckboxItem>
                        ))}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        </div>
        {selectedBuyers.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-4">
                {selectedBuyers.map(buyer => (
                    <Badge key={buyer.id} variant="secondary">
                        {buyer.fullName}
                        <button onClick={() => handleSelectBuyer(buyer.id)} className="ml-1 rounded-full p-0.5 hover:bg-muted-foreground/20">
                            <X className="h-3 w-3" />
                        </button>
                    </Badge>
                ))}
            </div>
        )}
      </CardHeader>
      <CardContent>
        {selectedBuyerIds.length > 0 ? (
            buyerBookings.length > 0 ? (
                 isMobile ? (
                    <MobileView bookings={buyerBookings} getJointBuyerName={getJointBuyerName} />
                 ) : (
                    <DesktopView bookings={buyerBookings} columnVisibility={columnVisibility} getJointBuyerName={getJointBuyerName} />
                 )
            ) : (
                <div className="text-center py-10 text-muted-foreground">
                    <p>No bookings found for the selected buyer(s).</p>
                </div>
            )
        ) : (
             <div className="text-center py-10 text-muted-foreground">
                <Search className="h-10 w-10 mx-auto mb-2 opacity-50" />
                <p>Please select a buyer to generate their report.</p>
            </div>
        )}
      </CardContent>
       {selectedBuyerIds.length > 0 && buyerBookings.length > 0 && (
            <CardFooter className="bg-muted/50 p-4 border-t flex-col items-start gap-4 sm:flex-row sm:justify-between">
                <div className="w-full sm:w-auto max-w-sm space-y-2 font-medium">
                    <div className="flex justify-between"><span>Total Portfolio Value</span><span>{formatCurrency(summary.totalCost)}</span></div>
                    <div className="flex justify-between text-green-600"><span>Total Paid Across Portfolio</span><span>{formatCurrency(summary.totalPaid)}</span></div>
                    <div className="flex justify-between text-destructive"><span>Total Balance Due</span><span>{formatCurrency(summary.balanceDue)}</span></div>
                </div>
                <Button variant="outline" size="sm" onClick={handleExport}>
                    <FileDown className="mr-2 h-4 w-4"/>
                    Export Report
                </Button>
            </CardFooter>
       )}
    </Card>
  );
}
