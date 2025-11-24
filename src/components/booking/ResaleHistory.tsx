

"use client";

import type { Booking } from "@/lib/types";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Repeat, User } from "lucide-react";
import { formatDate } from "@/lib/utils";

const formatCurrency = (value: number | undefined) => {
    if (value === undefined) return "N/A";
    if (Math.abs(value) >= 10000000) return `₹${(value / 10000000).toFixed(2)} Cr`;
    if (Math.abs(value) >= 100000) return `₹${(value / 100000).toFixed(2)} L`;
    return `₹${value.toLocaleString('en-IN')}`;
}

export function ResaleHistory({ booking }: { booking: Booking }) {

  if (!booking.resaleHistory || booking.resaleHistory.length === 0) {
    return null;
  }
  
  return (
    <Card className="shadow-lg">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
            <Repeat className="h-5 w-5 text-primary"/>
            Ownership History
        </CardTitle>
        <CardDescription>Timeline of this unit's ownership and sale prices.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="relative pl-6">
            <div className="absolute left-6 top-0 h-full w-0.5 bg-border -translate-x-1/2" />
             <div className="space-y-8">
                {booking.resaleHistory.map((item, index) => (
                     <div key={index} className="relative flex items-center gap-4">
                        <div className="absolute -left-[29px] h-5 w-5 rounded-full bg-background border-2 border-primary flex items-center justify-center">
                            <User className="h-3 w-3 text-primary" />
                        </div>
                        <div>
                            <p className="font-semibold">{item.buyerName}</p>
                            <p className="text-xs text-muted-foreground">
                                Purchased for <span className="font-medium text-foreground">{formatCurrency(item.price)}</span>
                            </p>
                             <p className="text-xs text-muted-foreground">
                                Sold on {formatDate(item.soldOn)}
                            </p>
                        </div>
                    </div>
                ))}
                
                <div className="relative flex items-center gap-4">
                     <div className="absolute -left-[29px] h-5 w-5 rounded-full bg-primary border-2 border-primary flex items-center justify-center">
                        <User className="h-3 w-3 text-primary-foreground" />
                    </div>
                    <div>
                        <p className="font-semibold">{booking.buyerName} (Current Owner)</p>
                        {booking.resaleDetails && (
                           <p className="text-xs text-muted-foreground">
                                Purchased for <span className="font-medium text-foreground">{formatCurrency(booking.resaleDetails.resalePrice)}</span> on {formatDate(booking.resaleDetails.resaleDate)}
                            </p>
                        )}
                    </div>
                </div>

             </div>
        </div>
      </CardContent>
    </Card>
  );
}
