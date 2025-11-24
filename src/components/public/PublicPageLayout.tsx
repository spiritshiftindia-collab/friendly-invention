
'use client';

import { AgentHeader } from "@/components/layout/AgentHeader";

export function PublicPageLayout({ children }: { children: React.ReactNode }) {
    return (
      <>
        <AgentHeader />
        <main className="p-4 sm:p-6 md:p-8 bg-muted/40 min-h-screen">
          <div className="mx-auto w-full max-w-4xl">
            {children}
          </div>
        </main>
      </>
    );
}
