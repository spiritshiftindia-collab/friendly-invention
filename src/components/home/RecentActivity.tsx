
"use client"

import Link from "next/link"
import { useMemo } from "react"
import { useBookings } from "@/context/BookingContext"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from "@/components/ui/card"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { formatDate } from "@/lib/utils"
import { Button } from "../ui/button"

export function RecentActivity() {
  const { bookings } = useBookings()

  const recentBookings = useMemo(() => {
    return [...bookings]
      .sort((a, b) => new Date(b.bookingDate!).getTime() - new Date(a.bookingDate!).getTime())
      .slice(0, 5)
  }, [bookings])

  return (
    <Card className="flex flex-col h-full">
      <CardHeader>
        <CardTitle>Recent Bookings</CardTitle>
        <CardDescription>The last 5 units that were booked.</CardDescription>
      </CardHeader>
      <CardContent className="flex-grow">
        {recentBookings.length > 0 ? (
          <div className="space-y-4">
            {recentBookings.map((booking) => (
              <div key={booking.id} className="flex items-center gap-4">
                <Avatar className="hidden h-9 w-9 sm:flex">
                    <AvatarFallback>{booking.buyerName.charAt(0)}</AvatarFallback>
                </Avatar>
                <div className="grid gap-1 flex-grow">
                  <p className="text-sm font-medium leading-none truncate">
                    {booking.buyerName}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    Booked Unit {booking.unitInfo.number} in {booking.projectInfo.name}
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                    <p className="text-sm font-medium">
                        {`₹${(booking.financials.totalCostWithTax ?? 0).toLocaleString('en-IN')}`}
                    </p>
                    <p className="text-xs text-muted-foreground">
                        {formatDate(booking.bookingDate)}
                    </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
             <div className="text-center py-6 text-muted-foreground">
                <p>No recent bookings to display.</p>
            </div>
        )}
      </CardContent>
       {recentBookings.length > 0 && (
        <CardFooter className="pt-4 border-t mt-auto">
          <Button asChild size="sm" className="w-full">
            <Link href="/">View All Bookings</Link>
          </Button>
        </CardFooter>
      )}
    </Card>
  )
}

    