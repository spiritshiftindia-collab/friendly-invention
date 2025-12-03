
'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { Sidebar as SidebarPrimitive, SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { useEffect } from 'react';
import { LoadingIndicator } from '@/components/layout/LoadingIndicator';
import { useBookings } from '@/context/BookingContext';
import { AuthProvider } from "@/context/AuthContext";
import { BookingProvider } from "@/context/BookingContext";
import { Toaster } from "@/components/ui/toaster";
import "./globals.css";

function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { isLoading: bookingsLoading } = useBookings();

  const isLoginPage = pathname.startsWith('/login');
  const isBuyerLoginPage = pathname.startsWith('/buyer-dashboard/login');
  const isBuyerDashboard = pathname.startsWith('/buyer-dashboard');
  
  const isLoading = authLoading || (bookingsLoading && !isLoginPage && !isBuyerLoginPage);

  useEffect(() => {
    if (!authLoading && !user) {
      if (isBuyerDashboard && !isBuyerLoginPage) {
        router.push(`/buyer-dashboard/login?redirect=${pathname}`);
      } else if (!isLoginPage && !pathname.startsWith('/shared') && !isBuyerDashboard) {
        router.push('/login');
      }
    }
  }, [authLoading, user, pathname, router, isBuyerDashboard, isBuyerLoginPage, isLoginPage]);
  

  if (isLoading && !isBuyerLoginPage && !isLoginPage) {
      return <LoadingIndicator />;
  }
  
  if (isLoginPage || isBuyerDashboard) {
    return <main>{children}</main>;
  }

  if (!user) {
    return <LoadingIndicator />;
  }

  return (
    <SidebarProvider>
      <SidebarPrimitive>
        <Sidebar />
      </SidebarPrimitive>
      <SidebarInset className="bg-muted/40">
        <Header />
        <main className="flex-grow p-4 sm:p-6 md:p-8">
          <div className="mx-auto w-full max-w-7xl animate-in fade-in-50 duration-500">
            {children}
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}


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
