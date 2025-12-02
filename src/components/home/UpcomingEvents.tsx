
"use client";

import { useMemo } from "react";
import { useBookings } from "@/context/BookingContext";
import { Card, CardHeader, CardTitle, CardContent, CardFooter, CardDescription } from "../ui/card";
import { Avatar, AvatarFallback } from "../ui/avatar";
import { differenceInDays, format, getYear, setYear, parse, isValid } from "date-fns";
import { Cake, Gift, Calendar } from "lucide-react";
import Link from "next/link";
import { Button } from "../ui/button";

interface Event {
    name: string;
    type: 'Birthday' | 'Anniversary';
    date: Date;
    daysUntil: number;
    bookingId: string;
}

export function UpcomingEvents() {
  const { buyers, getBookingsByBuyerId } = useBookings();

  const upcomingEvents = useMemo(() => {
    const today = new Date();
    const currentYear = getYear(today);
    const events: Event[] = [];

    buyers.forEach(buyer => {
        const bookings = getBookingsByBuyerId(buyer.id);
        const latestBookingId = bookings.sort((a,b) => new Date(b.bookingDate!).getTime() - new Date(a.bookingDate!).getTime())[0]?.id;

        const processDate = (dateStr: string | undefined, type: 'Birthday' | 'Anniversary', name: string) => {
            if (!dateStr) return;
            // Try parsing with a few common formats
            const parsedDate = parse(dateStr, 'yyyy-MM-dd', new Date());
            if (!isValid(parsedDate)) return;

            let eventDateThisYear = setYear(parsedDate, currentYear);
            // If the event has already passed this year, check for next year's event
            if (differenceInDays(eventDateThisYear, today) < -1) {
                eventDateThisYear = setYear(eventDateThisYear, currentYear + 1);
            }
            const daysUntil = differenceInDays(eventDateThisYear, today);
            
            if (daysUntil >= 0 && daysUntil <= 30) {
                 events.push({ name, type, date: eventDateThisYear, daysUntil, bookingId: latestBookingId });
            }
        };

        processDate(buyer.dob, 'Birthday', buyer.fullName);
        processDate(buyer.anniversaryDate, 'Anniversary', buyer.fullName);
        if (buyer.jointBuyer) {
            processDate(buyer.jointBuyer.dob, 'Birthday', buyer.jointBuyer.fullName || 'Joint Buyer');
            processDate(buyer.jointBuyer.anniversaryDate, 'Anniversary', buyer.jointBuyer.fullName || 'Joint Buyer');
        }
    });

    return events.sort((a, b) => a.daysUntil - b.daysUntil);
  }, [buyers, getBookingsByBuyerId]);

  return (
    <Card className="flex flex-col h-full">
      <CardHeader>
        <CardTitle>Upcoming Events</CardTitle>
        <CardDescription>Birthdays & anniversaries in the next 30 days.</CardDescription>
      </CardHeader>
      <CardContent className="flex-grow">
        {upcomingEvents.length > 0 ? (
          <div className="space-y-4">
            {upcomingEvents.map((event, index) => (
              <div key={index} className="flex items-center gap-4">
                <Avatar className="hidden h-9 w-9 sm:flex bg-muted">
                    <AvatarFallback>
                        {event.type === 'Birthday' ? <Cake className="h-4 w-4" /> : <Gift className="h-4 w-4" />}
                    </AvatarFallback>
                </Avatar>
                <div className="grid gap-1 flex-grow">
                  <p className="text-sm font-medium leading-none truncate">
                    {event.name}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {event.type} on {format(event.date, "dd MMM")}
                  </p>
                </div>
                 <Link href={`/booking/${event.bookingId}`} passHref>
                    <Button variant="outline" size="sm">
                        {event.daysUntil === 0 ? 'Today!' : `in ${event.daysUntil}d`}
                    </Button>
                 </Link>
              </div>
            ))}
          </div>
        ) : (
            <div className="text-center py-6 text-muted-foreground">
                <Calendar className="mx-auto h-8 w-8 mb-2"/>
                <p>No upcoming events in the next 30 days.</p>
            </div>
        )}
      </CardContent>
    </Card>
  );
}
