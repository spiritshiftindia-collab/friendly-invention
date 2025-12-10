'use client';

import React, { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { BookingForm } from '@/components/booking/BookingForm';

// Lazy load the BookingForm component
const LazyBookingForm = React.lazy(() =>
  import('@/components/booking/BookingForm').then(module => ({ default: module.BookingForm }))
);


function BookingFormLoading() {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-64 w-full" />
      <Skeleton className="h-48 w-full" />
      <div className="flex justify-end gap-2">
        <Skeleton className="h-10 w-24" />
        <Skeleton className="h-10 w-32" />
      </div>
    </div>
  )
}

export default function AddBookingPage() {
  return (
    <>
      <div className="text-center mb-8 max-w-2xl mx-auto">
        <h1 className="text-2xl font-bold font-headline text-foreground">
          Add New Booking
        </h1>
        <p className="text-sm text-muted-foreground mt-2">
          Select a booking type and either fill in the details manually or use the AI scanner to extract information from documents.
        </p>
      </div>
      <Suspense fallback={<BookingFormLoading />}>
        <BookingForm />
      </Suspense>
    </>
  );
}
