
"use client";

import { Loader2 } from "lucide-react";
import { useIsMobile } from "@/hooks/use-is-mobile";
import * as React from "react"

export default function BuyerHubLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const isMobile = useIsMobile();

    if (isMobile === undefined) {
         return (
             <div className="flex h-screen w-full items-center justify-center bg-background">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
         )
    }
    
    return (
        <div className="max-w-7xl mx-auto py-4 sm:py-6 md:py-8 px-2 sm:px-4 md:px-6">
            {children}
        </div>
    );
}

