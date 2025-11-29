

"use client";

import { useMemo, useState } from "react";
import type { Booking } from "@/lib/types";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { IndianRupee, Repeat, Info, Edit, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EditResaleSheet } from "./EditResaleSheet";
import { cn, formatDate } from "@/lib/utils";

interface ResaleSummaryProps {
  booking: Booking;
}

const formatCurrency = (value: number | undefined) => {
    if (value === undefined) return "N/A";
    if (Math.abs(value) >= 10000000) return `₹${(value / 10000000).toFixed(2)} Cr`;
    if (Math.abs(value) >= 100000) return `₹${(value / 100000).toFixed(2)} L`;
    return `₹${value.toLocaleString('en-IN')}`;
}

const DetailItem = ({ label, value, className }: { label: string; value: React.ReactNode, className?: string }) => (
    <div className="flex justify-between items-center text-sm">
        <p className="text-muted-foreground">{label}</p>
        <p className={cn("font-semibold text-right", className)}>{value}</p>
    </div>
);

export function ResaleSummary({ booking }: { booking: Booking }) {
  const [isEditSheetOpen, setIsEditSheetOpen] = useState(false);

  const profitData = useMemo(() => {
    if (!booking.resaleDetails || booking.resaleDetails.previousOwnerPurchasePrice === undefined || booking.resaleDetails.previousOwnerPurchasePrice === null) {
      return { profit: null, percentage: null };
    }
    const profit = booking.resaleDetails.resalePrice - booking.resaleDetails.previousOwnerPurchasePrice;
    const percentage = booking.resaleDetails.previousOwnerPurchasePrice > 0 
        ? (profit / booking.resaleDetails.previousOwnerPurchasePrice) * 100 
        : null;
    return { profit, percentage };
  }, [booking.resaleDetails]);

  if (booking.bookingType !== 'resale' || !booking.resaleDetails) {
    return null;
  }

  const { resaleDetails } = booking;
  const sellerDisplayName = resaleDetails.previousOwnerJointName
    ? `${resaleDetails.previousOwnerName} & ${resaleDetails.previousOwnerJointName}`
    : resaleDetails.previousOwnerName;


  return (
    <>
    <Card className="shadow-lg mb-6 bg-muted/30">
      <CardHeader className="flex flex-row justify-between items-start">
        <div>
            <CardTitle className="flex items-center gap-2">
                <Repeat className="h-5 w-5 text-primary" />
                Resale Transaction Summary
            </CardTitle>
            <CardDescription>Details of the sale from {sellerDisplayName} on {formatDate(resaleDetails.resaleDate)}.</CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={() => setIsEditSheetOpen(true)}>
            <Edit className="mr-2 h-4 w-4" /> Edit
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2 rounded-lg border bg-background p-3">
                <DetailItem label="Premium to Seller" value={formatCurrency(resaleDetails.amountPaidToSeller)} />
                <DetailItem label="Developer Liability" value={formatCurrency(resaleDetails.developerLiabilityAssumed)} />
                 {resaleDetails.takeoverMilestoneName && (
                    <DetailItem label="Liability From" value={resaleDetails.takeoverMilestoneName} />
                )}
                <Separator/>
                <DetailItem label="Total Resale Price" value={formatCurrency(resaleDetails.totalConsideration)} className="text-lg font-bold" />
            </div>

            {resaleDetails.previousOwnerPurchasePrice && profitData.profit !== null ? (
                 <div className="space-y-2 rounded-lg border bg-background p-3">
                    <DetailItem label="Prev. Owner Cost" value={formatCurrency(resaleDetails.previousOwnerPurchasePrice)} />
                    <DetailItem 
                        label="Profit Earned"
                        value={
                            <span className={profitData.profit >= 0 ? 'text-green-600' : 'text-destructive'}>
                                {formatCurrency(profitData.profit)}
                            </span>
                        }
                    />
                     <DetailItem 
                        label="Profit Margin"
                        value={
                            <span className={cn("font-bold", profitData.profit >= 0 ? 'text-green-600' : 'text-destructive')}>
                                {profitData.percentage?.toFixed(2)}%
                            </span>
                        }
                    />
                </div>
            ) : (
                <div className="flex items-center text-center text-sm text-muted-foreground rounded-lg border bg-background p-3">
                    <Info className="h-4 w-4 mr-2 flex-shrink-0" />
                    <p>Enter the previous owner's purchase price in the 'Edit' menu to calculate profit margins.</p>
                </div>
            )}
        </div>
      </CardContent>
    </Card>
    
    <EditResaleSheet 
        isOpen={isEditSheetOpen}
        onOpenChange={setIsEditSheetOpen}
        booking={booking}
    />
    </>
  );
}
