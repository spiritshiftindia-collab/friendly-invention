
"use client";

import { useMemo, useState, useEffect } from "react";
import Link from "next/link";
import { isBefore, startOfDay } from "date-fns";
import { AlertTriangle, TrendingUp, FileText, CheckCircle2, User, ExternalLink, Send, PlusCircle, ChevronDown, Repeat, Share2, MoreHorizontal, Copy } from "lucide-react";
import type { Booking, TaskType } from "@/lib/types";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { AddPaymentSheet } from "../booking/AddPaymentSheet";
import { cn, formatDate, parseArea } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { ShareUnitSheet } from "../booking/ShareUnitSheet";
import { useBookings } from "@/context/BookingContext";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";


interface BookingCardProps {
  booking: Booking;
}

const formatCurrencyShort = (value: number) => {
    if (typeof value !== 'number' || isNaN(value)) {
        return '₹0';
    }
    if (value >= 10000000) return `₹${(value / 10000000).toFixed(2)} Cr`;
    if (value >= 100000) return `₹${(value / 100000).toFixed(2)} L`;
    return `₹${value.toLocaleString('en-IN')}`;
}

export function BookingCard({ booking }: BookingCardProps) {
  const { toast } = useToast();
  const router = useRouter();
  const { prepareDuplicate } = useBookings();
  const [isPaymentSheetOpen, setIsPaymentSheetOpen] = useState(false);
  const [isShareSheetOpen, setIsShareSheetOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const displayDate = formatDate(booking.bookingDate);

  useEffect(() => {
    setIsMounted(true);
  }, []);
  
  const overdueTasks = useMemo(() => {
    if (!isMounted) return 0;
    const today = startOfDay(new Date());
    return booking.milestones.filter(m => !m.completed && m.date && isBefore(startOfDay(new Date(m.date)), today)).length
  }, [booking.milestones, isMounted]);

  const pricePerSqFt = useMemo(() => {
    const area = parseArea(booking.unitInfo.superBuiltUpArea);
    const totalCost = booking.financials.totalCostWithTax;
    if (area > 0 && totalCost && totalCost > 0) {
      return `₹${Math.round(totalCost / area).toLocaleString('en-IN')}/sq.ft`;
    }
    return null;
  }, [booking.unitInfo.superBuiltUpArea, booking.financials.totalCostWithTax]);


  const handleSendReminder = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    toast({
        title: "Reminder Sent!",
        description: `A reminder has been sent for ${booking.buyerName}.`
    });
  };
  
  const handleOpenPaymentSheet = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setIsPaymentSheetOpen(true);
  }
  
  const handleDuplicate = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    prepareDuplicate(booking.id);
    toast({ title: "Booking Duplicated", description: "A new draft has been created. Please review the details." });
    router.push("/add");
  };

  const handleShareUnit = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setIsShareSheetOpen(true);
  }
    
  const isResale = booking.bookingType === 'resale';

  return (
    <>
      <Link href={`/booking/${booking.id}`} className="block h-full">
        <Card className="shadow-md hover:shadow-xl transition-shadow flex flex-col h-full bg-card cursor-pointer">
            <CardHeader className="p-4">
                <div className="flex justify-between items-start gap-2">
                  <div className="flex-1">
                    <h3 className="font-bold text-primary leading-snug">
                        {booking.buyerName} - Unit {booking.unitInfo.number}
                    </h3>
                    <p className="text-sm text-muted-foreground mt-1">{booking.projectInfo.name}</p>
                  </div>
                  <div className="flex items-center" onClick={(e) => { e.stopPropagation(); e.preventDefault(); }}>
                      {overdueTasks > 0 ? (
                          <Badge variant="destructive" className="flex items-center gap-1.5 mr-1">
                              <AlertTriangle className="h-3 w-3" />
                              {overdueTasks} Overdue
                          </Badge>
                      ) : (
                        <Badge variant="outline" className="font-normal mr-1">{displayDate}</Badge>
                      )}
                      <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                              <DropdownMenuItem onSelect={() => router.push(`/booking/${booking.id}`)}><ExternalLink className="mr-2 h-4 w-4" /> View Details</DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onSelect={handleOpenPaymentSheet}><PlusCircle className="mr-2 h-4 w-4" /> Add Payment</DropdownMenuItem>
                              <DropdownMenuItem onSelect={handleShareUnit}><Share2 className="mr-2 h-4 w-4" /> Share Unit</DropdownMenuItem>
                              <DropdownMenuItem onSelect={handleSendReminder}><Send className="mr-2 h-4 w-4" /> Send Reminder</DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onSelect={handleDuplicate}><Copy className="mr-2 h-4 w-4" /> Duplicate</DropdownMenuItem>
                          </DropdownMenuContent>
                      </DropdownMenu>
                  </div>
                </div>
            </CardHeader>
            <CardContent className="p-4 pt-0 space-y-3 flex-grow">
                <div>
                  <div className="flex justify-between items-center text-xs text-muted-foreground mb-1">
                      <span>Payment Progress</span>
                      <span className="font-medium text-foreground">{formatCurrencyShort(booking.derivedTotalPaid)} / {formatCurrencyShort(booking.derivedTotalDue)}</span>
                  </div>
                  <Progress value={booking.derivedCompletionPercentage} className="h-2"/>
                </div>
                <div className="flex flex-wrap gap-2">
                    {isResale && (
                        <Badge variant="outline" className="border-accent text-accent">
                        <Repeat className="h-3 w-3 mr-1.5" /> Resale
                        </Badge>
                    )}
                    {booking.unitInfo.propertyType && (
                      <Badge variant="secondary">{booking.unitInfo.propertyType}</Badge>
                    )}
                    {booking.unitInfo.superBuiltUpArea && (
                      <Badge variant="outline">{booking.unitInfo.superBuiltUpArea}</Badge>
                    )}
                     {pricePerSqFt && (
                      <Badge variant="outline">{pricePerSqFt}</Badge>
                    )}
                </div>
            </CardContent>
        </Card>
      </Link>
      <AddPaymentSheet 
        booking={booking}
        isOpen={isPaymentSheetOpen}
        onOpenChange={setIsPaymentSheetOpen}
      />
      <ShareUnitSheet
        booking={booking}
        isOpen={isShareSheetOpen}
        onOpenChange={setIsShareSheetOpen}
      />
    </>
  );
}
