
"use client";

import { useAuth } from "@/context/AuthContext";
import { Loader2 } from "lucide-react";
import * as React from "react";

export function PublicPageLayout({ children, agentName }: { children: React.ReactNode, agentName?: string }) {
  const { loading, user } = useAuth();

  if (loading) {
    return (
      <div className="flex h-[80vh] w-full items-center justify-center bg-muted/20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return <>{children}</>;
}
