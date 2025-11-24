

"use client";

import { useMemo, useState, useEffect } from "react";
import { Booking, Milestone, TaskType } from "@/lib/types";
import { Card, CardContent, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { format, isBefore, startOfDay, differenceInDays, isValid } from "date-fns";
import { CheckCircle2, FileText, TrendingUp, User, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";


interface TaskSummaryProps {
  booking: Booking;
}

const taskTypeConfig: Record<TaskType, { icon: React.ReactNode; name: string }> = {
  Payment: { icon: <TrendingUp className="h-5 w-5" />, name: "Payment" },
  Document: { icon: <FileText className="h-5 w-5" />, name: "Document" },
  Approval: { icon: <CheckCircle2 className="h-5 w-5" />, name: "Approval" },
  "Follow-up": { icon: <User className="h-5 w-5" />, name: "Follow-up" },
};

export function TaskSummary({ booking }: TaskSummaryProps) {
  const [isMounted, setIsMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(true);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const sortedMilestones = useMemo(() => {
    try {
        const bookingDateValue = booking.bookingDate ? new Date(booking.bookingDate) : null;

        if (!bookingDateValue || !isValid(bookingDateValue)) {
            console.error("Invalid booking date provided to TaskSummary:", booking.bookingDate);
            return [];
        }

        const bookingNode: Milestone = {
            id: 'booking-date-node',
            name: 'Booking Initiated',
            date: bookingDateValue,
            documentId: undefined,
            completed: true,
            percentage: null, amountDue: null, amountReceived: 0,
            reminderEnabled: false, reminderDays: null,
            taskType: 'Approval',
            assignedTo: 'Agent',
            comment: `Booking was made on ${format(bookingDateValue, "PPP")}`,
            sequenceIndex: -1,
            completionDate: bookingDateValue,
        };

        const allNodes = [bookingNode, ...booking.milestones];

        return allNodes.sort((a, b) => {
            const dateA = a.date ? new Date(a.date) : null;
            const dateB = b.date ? new Date(b.date) : null;
            const isAValid = dateA && isValid(dateA);
            const isBValid = dateB && isValid(dateB);

            if (isAValid && isBValid) {
                return dateA.getTime() - dateB.getTime();
            }
            if (isAValid) return -1; // a has date, b does not. a comes first.
            if (isBValid) return 1;  // b has date, a does not. b comes first.

            // Neither has a valid date, sort by sequence index.
            return a.sequenceIndex - b.sequenceIndex;
        });
    } catch (error) {
        console.error("Error creating sorted milestones in TaskSummary:", error);
        return [];
    }
  }, [booking.bookingDate, booking.milestones]);

  if (sortedMilestones.length <= 1) {
    return null;
  }

  return (
      <Card className="shadow-lg mb-6">
        <Collapsible
          open={isOpen}
          onOpenChange={setIsOpen}
          className="w-full"
        >
          <div className="flex items-start justify-between p-4 md:p-6">
            <div className="flex-grow pr-4">
              <CardTitle className="text-xl md:text-2xl">Booking Journey</CardTitle>
              <CardDescription className="text-xs sm:text-sm">A visual timeline of all tasks for this booking. Click a node to jump to its details.</CardDescription>
            </div>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 flex-shrink-0">
                <ChevronDown className="h-4 w-4 transition-transform duration-200 data-[state=open]:rotate-180" />
                <span className="sr-only">Toggle Journey</span>
              </Button>
            </CollapsibleTrigger>
          </div>
          
          <CollapsibleContent>
            <CardContent className="relative px-6 pb-8 pt-2 sm:px-12">
                <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-border -translate-y-6" />
                <Carousel opts={{ align: "start", dragFree: true }} className="w-full">
                    <CarouselContent className="-ml-4 pt-5">
                    {sortedMilestones.map((milestone) => {
                        const milestoneDate = milestone.date ? new Date(milestone.date) : null;
                        const isDateValid = milestoneDate && isValid(milestoneDate);

                        const isCompleted = milestone.completed;
                        
                        // Only calculate these on the client to prevent hydration mismatch
                        const today = startOfDay(new Date());
                        const isOverdue = isMounted && isDateValid && isBefore(startOfDay(milestoneDate), today) && !milestone.completed;
                        const isUpcoming = isMounted && isDateValid && !milestone.completed && !isOverdue && differenceInDays(startOfDay(milestoneDate), today) <= 7 && differenceInDays(startOfDay(milestoneDate), today) >= 0;

                        const nodeBgColor = cn({
                        "bg-green-500 hover:bg-green-600": isCompleted,
                        "bg-red-500 hover:bg-red-600": isOverdue,
                        "bg-yellow-400 hover:bg-yellow-500": isUpcoming,
                        "bg-slate-400 hover:bg-slate-500": !isCompleted && !isOverdue && !isUpcoming,
                        });
                        
                        const nodeRingColor = cn({
                            "ring-green-500/30": isCompleted,
                            "ring-red-500/30": isOverdue,
                            "ring-yellow-400/30": isUpcoming,
                            "ring-slate-400/30": !isCompleted && !isOverdue && !isUpcoming,
                        });

                        return (
                        <CarouselItem key={milestone.id} className="basis-1/3 sm:basis-1/4 md:basis-1/5 lg:basis-1/6 pl-4">
                            <div className="flex flex-col items-center space-y-2">
                                <TooltipProvider>
                                    <Tooltip>
                                    <TooltipTrigger asChild>
                                        <a
                                        href={milestone.id === 'booking-date-node' ? '#' : `#task-${milestone.id}`}
                                        className={cn(
                                            "relative z-10 flex h-10 w-10 items-center justify-center rounded-full text-white ring-4 transition-all -mt-5",
                                            nodeBgColor,
                                            nodeRingColor,
                                            milestone.id === 'booking-date-node' ? 'cursor-default' : 'cursor-pointer'
                                        )}
                                        >
                                        {taskTypeConfig[milestone.taskType]?.icon || <CheckCircle2 className="h-5 w-5" />}
                                        </a>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p className="font-semibold">{milestone.name}</p>
                                        {isDateValid && <p className="text-sm text-muted-foreground">Due: {format(milestoneDate, "PPP")}</p>}
                                    </TooltipContent>
                                    </Tooltip>
                                </TooltipProvider>
                                <div className="text-center h-12 overflow-hidden flex flex-col justify-start items-center">
                                    <p className="text-xs font-semibold w-20 break-words">{milestone.name}</p>
                                    {isDateValid && <p className="text-xs text-muted-foreground">{format(milestoneDate, "dd-MMM-yy")}</p>}
                                </div>
                            </div>
                        </CarouselItem>
                        );
                    })}
                    </CarouselContent>
                    <CarouselPrevious className="hidden sm:flex" />
                    <CarouselNext className="hidden sm:flex" />
                </Carousel>
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>
  );
}
