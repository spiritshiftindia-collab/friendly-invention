
import { AuthProvider } from "@/context/AuthContext";
import { BookingProvider } from "@/context/BookingContext";
import { Toaster } from "@/components/ui/toaster";
import { ClientLayout } from "@/components/layout/ClientLayout";
import "./globals.css";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
          <title>PropTrack MVP</title>
          <meta name="description" content="A simple property booking tracker" />
      </head>
      <body className="font-body antialiased">
        <AuthProvider>
          <BookingProvider>
            <ClientLayout>{children}</ClientLayout>
          </BookingProvider>
        </AuthProvider>
        <Toaster />
      </body>
    </html>
  );
}
