
"use client";

import { useMemo } from "react";
import { format } from "date-fns";
import { useBookings } from "@/context/BookingContext";
import type { Booking } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Building, Pin } from "lucide-react";

interface ProjectStatusBannerProps {
  booking: Booking;
}

export function ProjectStatusBanner({ booking }: ProjectStatusBannerProps) {
  const { projectUpdates } = useBookings();

  const latestUpdate = useMemo(() => {
    return projectUpdates
      .filter(update => update.projectName === booking.projectInfo.name)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      [0]; // Get the most recent one
  }, [projectUpdates, booking.projectInfo.name]);

  if (!latestUpdate) {
    return null;
  }

  const statusText = latestUpdate.selectedStageName || latestUpdate.updateTitle;

  return (
    <div className="mb-6">
      <div className="rounded-lg border bg-card text-card-foreground p-4 shadow-sm flex items-start gap-4">
        <div className="bg-primary/10 text-primary rounded-full p-2">
            <Building className="h-6 w-6" />
        </div>
        <div className="flex-grow">
            <h3 className="font-semibold text-foreground">
                Current Status: {statusText}
            </h3>
            <p className="text-sm text-muted-foreground">
                As per update on {format(latestUpdate.date, "PPP")}
            </p>
        </div>
        {latestUpdate.stageSelectionType === 'manual' && (
            <Badge variant="secondary" className="flex-shrink-0">
                <Pin className="mr-1.5 h-3 w-3 -rotate-45" />
                Updated Manually
            </Badge>
        )}
      </div>
    </div>
  );
}
