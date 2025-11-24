
"use client";

import { useParams, notFound, useRouter } from "next/navigation";
import { useBookings } from "@/context/BookingContext";
import { useEffect, useMemo, useState } from "react";
import type { Booking, Project } from "@/lib/types";
import { Loader2, ArrowLeft } from "lucide-react";

import { ProjectDashboardHeader } from "@/components/projects/ProjectDashboardHeader";
import { ProjectBookingsTable } from "@/components/projects/ProjectBookingsTable";
import { ProjectQuickActions } from "@/components/projects/ProjectQuickActions";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

export default function ProjectDashboardPage() {
  const params = useParams();
  const router = useRouter();
  const { projects, getBookingsByProjectName, isLoading } = useBookings();
  
  const projectId = params.projectId as string;
  
  const project = useMemo(() => {
    return projects.find(p => p.id === projectId);
  }, [projectId, projects]);

  const projectBookings = useMemo(() => {
      if (!project) return [];
      return getBookingsByProjectName(project.name);
  }, [project, getBookingsByProjectName]);

  if (isLoading) {
    return (
      <div className="flex-grow flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!project && !isLoading) {
    notFound();
    return null;
  }
  
  if (!project) return null;

  return (
    <div className="space-y-6">
        <Button variant="ghost" onClick={() => router.push('/admin')} className="mb-2">
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>
      
        <div className="flex flex-col md:flex-row justify-between gap-4">
          <h1 className="text-2xl font-bold font-headline text-foreground">
            {project.name} Dashboard
          </h1>
          <ProjectQuickActions project={project} />
        </div>

        <ProjectDashboardHeader project={project} bookings={projectBookings} />
        
        <Separator />

        <ProjectBookingsTable bookings={projectBookings} />
    </div>
  );
}

    