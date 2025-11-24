
"use client"

import { useMemo } from "react"
import { useBookings } from "@/context/BookingContext"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

const formatCurrency = (value: number) => {
    if (value === 0) return '₹0';
    if (value >= 10000000) return `₹${(value / 10000000).toFixed(2)}Cr`;
    if (value >= 100000) return `₹${(value / 100000).toFixed(2)}L`;
    if (value >= 1000) return `₹${Math.round(value/1000)}k`;
    return `₹${value}`;
}

const formatFullCurrency = (value: number) => {
    return `₹${value.toLocaleString('en-IN')}`;
}

function MonthTile({ month, total, maxSale }: { month: string, total: number, maxSale: number }) {
    const barHeightPercentage = maxSale > 0 ? (total / maxSale) * 100 : 0;
    
    return (
        <TooltipProvider>
            <Tooltip>
                <TooltipTrigger asChild>
                    <div className="flex flex-col items-center gap-2 p-2 rounded-lg hover:bg-muted transition-colors">
                        <div className="w-full h-16 flex items-end justify-center">
                           <div 
                             className="w-4 bg-primary rounded-t-sm"
                             style={{ height: `${barHeightPercentage}%` }}
                           />
                        </div>
                        <div className="text-xs font-semibold">{month}</div>
                        <div className="text-xs font-semibold text-muted-foreground">{formatCurrency(total)}</div>
                    </div>
                </TooltipTrigger>
                <TooltipContent>
                    <p>{month}: {formatFullCurrency(total)}</p>
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
}

export function SalesChart() {
  const { bookings } = useBookings();

  const { monthlyData, maxSale } = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const data: { month: string; total: number }[] = Array.from({ length: 12 }, (_, i) => {
      const month = new Date(currentYear, i, 1).toLocaleString('default', { month: 'short' });
      return { month, total: 0 };
    });

    let maxSaleValue = 0;

    bookings.forEach(booking => {
        const bookingDate = new Date(booking.bookingDate);
        if (bookingDate.getFullYear() === currentYear) {
            const monthIndex = bookingDate.getMonth();
            const saleValue = booking.financials.totalCostWithTax ?? 0;
            if (saleValue > 0) {
                data[monthIndex].total += saleValue;
                if (data[monthIndex].total > maxSaleValue) {
                    maxSaleValue = data[monthIndex].total;
                }
            }
        }
    });

    return { monthlyData: data, maxSale: maxSaleValue };
  }, [bookings]);
  

  return (
    <Card>
        <CardHeader>
            <CardTitle>Monthly Sales Overview</CardTitle>
            <CardDescription>Total value of units booked each month this year.</CardDescription>
        </CardHeader>
        <CardContent>
             <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-x-1 gap-y-4">
                {monthlyData.map(data => (
                    <MonthTile key={data.month} month={data.month} total={data.total} maxSale={maxSale} />
                ))}
            </div>
        </CardContent>
    </Card>
  )
}
