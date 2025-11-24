

"use client";

import { useBookings } from "@/context/BookingContext";
import { useMemo, useState, useEffect, forwardRef, useImperativeHandle } from "react";
import { BookingCard } from "./BookingCard";
import type { DashboardFilterState } from "@/app/page";
import { getBookingStatus } from "@/lib/utils";
import type { Booking } from "@/lib/types";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { UploadCloud, BookOpen, MoreVertical } from "lucide-react";
import { ProjectUpdateUploader } from "./ProjectUpdateUploader";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface GroupedBookings {
  [projectName: string]: Booking[];
}

interface BookingListProps {
  filters: DashboardFilterState;
}

export interface BookingListHandles {
    expandAll: () => void;
    collapseAll: () => void;
}

const SESSION_STORAGE_KEY = 'openProjects';

export const BookingList = forwardRef<BookingListHandles, BookingListProps>(({ filters }, ref) => {
  const { bookings } = useBookings();
  const [uploaderState, setUploaderState] = useState<{ isOpen: boolean; projectName: string | null }>({ isOpen: false, projectName: null });
  const [isMounted, setIsMounted] = useState(false);
  
  const [openProjects, setOpenProjects] = useState<string[]>([]);

  useEffect(() => {
    setIsMounted(true);
    try {
        const storedOpenProjects = sessionStorage.getItem(SESSION_STORAGE_KEY);
        if (storedOpenProjects) {
            setOpenProjects(JSON.parse(storedOpenProjects));
        }
    } catch (error) {
        console.error("Could not parse session storage for open projects:", error);
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
    }
  }, []);

  useEffect(() => {
    if (isMounted) {
        try {
            sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(openProjects));
        } catch (error) {
             console.error("Could not save open projects to session storage:", error);
        }
    }
  }, [openProjects, isMounted]);

  const filteredBookings = useMemo(() => {
    const now = new Date();
    const searchTerm = filters.searchTerm.toLowerCase();

    return bookings.filter(booking => {
      if (booking.status === 'resold' || booking.status === 'cancelled') {
        return false;
      }
      
      const matchesProject = filters.project === 'all' || booking.projectInfo.name.toLowerCase() === filters.project.toLowerCase();
      if (!matchesProject) return false;
      
      const matchesBookingType = filters.bookingType === 'all' || booking.bookingType === filters.bookingType;
      if(!matchesBookingType) return false;

      const matchesPropertyCategory = filters.propertyCategory === 'all' || booking.unitInfo.propertyCategory === filters.propertyCategory;
      if(!matchesPropertyCategory) return false;

      if (filters.status !== 'all' && isMounted) {
          const status = getBookingStatus(booking, now);
          if (status !== filters.status) return false;
      }

      if (searchTerm) {
          const buyerName = booking.buyerName || '';
          const unitNumber = booking.unitInfo.number || '';
          const projectName = booking.projectInfo.name || '';
          const matchesSearch = buyerName.toLowerCase().includes(searchTerm) ||
                                unitNumber.toLowerCase().includes(searchTerm) ||
                                projectName.toLowerCase().includes(searchTerm);
          if (!matchesSearch) return false;
      }

      return true;
    });
  }, [bookings, filters, isMounted]);

  const { groupedBookings, sortedProjectNames } = useMemo(() => {
    const canonicalNameMap = new Map<string, string>();

    const grouped = filteredBookings.reduce((acc, booking) => {
      const originalName = booking.projectInfo?.name || "Uncategorized";
      const lowerCaseName = originalName.toLowerCase();

      if (!canonicalNameMap.has(lowerCaseName)) {
        canonicalNameMap.set(lowerCaseName, originalName);
      }
      
      const displayName = canonicalNameMap.get(lowerCaseName)!;

      if (!acc[displayName]) {
        acc[displayName] = [];
      }
      acc[displayName].push(booking);
      return acc;
    }, {} as GroupedBookings);
    
    const sortedNames = Object.keys(grouped).sort((a, b) => a.localeCompare(b));
    return { groupedBookings: grouped, sortedProjectNames: sortedNames };
  }, [filteredBookings]);

  
  useImperativeHandle(ref, () => ({
    expandAll: () => {
      setOpenProjects(sortedProjectNames);
    },
    collapseAll: () => {
      setOpenProjects([]);
    },
  }));

  const handleUploadClick = (e: React.MouseEvent, projectName: string) => {
    e.stopPropagation(); // Prevent accordion from toggling
    setUploaderState({ isOpen: true, projectName });
  };


  if (bookings.length === 0 && isMounted) {
    return (
        <div className="text-center p-10 text-muted-foreground border rounded-lg bg-card">
            <p className="text-lg font-semibold">No bookings found.</p>
            <p>Click "New Booking" to get started.</p>
        </div>
    );
  }
  
  if (filteredBookings.length === 0 && isMounted) {
    return (
         <div className="text-center p-10 text-muted-foreground border rounded-lg bg-card">
            <p className="text-lg font-semibold">No bookings match your filters.</p>
            <p>Try adjusting your filter criteria.</p>
        </div>
    );
  }

  return (
    <>
      <div className="space-y-4">
          <Accordion
              type="multiple"
              value={openProjects}
              onValueChange={setOpenProjects}
              className="w-full space-y-4"
          >
          {sortedProjectNames.map((projectName) => {
              const projectBookings = groupedBookings[projectName];
              
              if (projectBookings.length === 0) {
                  return null;
              }

              return (
                  <AccordionItem key={projectName} value={projectName} className="border rounded-lg bg-card overflow-hidden shadow-sm">
                      <div className="flex items-center w-full">
                        <AccordionTrigger className="flex-grow px-4 py-3 hover:no-underline [&[data-state=open]]:border-b">
                            <div className="flex justify-between items-center w-full gap-2">
                                <div className="flex-grow min-w-0 text-left">
                                    <span className="text-base md:text-lg font-bold text-foreground">{projectName}</span>
                                </div>
                                <div className="flex-shrink-0 flex items-center gap-1 md:gap-2">
                                    <Badge variant="outline" className="h-7 sm:h-8 px-2 sm:px-2.5 py-1">
                                        <BookOpen className="h-3.5 w-3.5" />
                                        <span className="ml-1.5 text-xs sm:text-sm">{projectBookings.length} Booking{projectBookings.length > 1 ? 's' : ''}</span>
                                    </Badge>
                                </div>
                            </div>
                        </AccordionTrigger>
                         <div className="flex-shrink-0 px-2 py-3 border-l [&[data-state=open]]:border-b" onClick={(e) => e.stopPropagation()}>
                           <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-8 w-8">
                                        <MoreVertical className="h-4 w-4" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuItem onClick={(e) => handleUploadClick(e, projectName)}>
                                        <UploadCloud className="mr-2 h-4 w-4" />
                                        Upload Update
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>
                      </div>
                      <AccordionContent className="p-4 md:p-6 bg-muted/20">
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                              {projectBookings.map((booking) => (
                                  <BookingCard key={booking.id} booking={booking} />
                              ))}
                          </div>
                      </AccordionContent>
                  </AccordionItem>
              );
          })}
        </Accordion>
      </div>
      <ProjectUpdateUploader 
        isOpen={uploaderState.isOpen}
        onOpenChange={(isOpen) => setUploaderState({ isOpen, projectName: isOpen ? uploaderState.projectName : null })}
        projectName={uploaderState.projectName}
      />
    </>
  );
});

BookingList.displayName = 'BookingList';
