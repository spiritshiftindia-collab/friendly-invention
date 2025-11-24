
import { InvoiceForm } from "@/components/invoices/InvoiceForm";

export default function CreateInvoicePage() {
    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold font-headline">Create New Invoice</h1>
                <p className="text-sm text-muted-foreground">
                    Select eligible bookings to generate a new commission invoice.
                </p>
            </div>
            <InvoiceForm />
        </div>
    );
}
