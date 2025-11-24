import { BookingForm } from "@/components/booking/BookingForm";

export default function AddBookingPage() {
  return (
    <>
      <div className="text-center mb-8 max-w-2xl mx-auto">
        <h1 className="text-2xl font-bold font-headline text-foreground">
          Add New Booking
        </h1>
        <p className="text-sm text-muted-foreground mt-2">
          Upload a PDF application form to get started, or fill in the details
          manually.
        </p>
      </div>
      <BookingForm />
    </>
  );
}
