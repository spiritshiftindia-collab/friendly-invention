

"use client";

import { useMemo, useState, useEffect } from "react";
import type { Booking, Milestone, Payment } from "@/lib/types";
import { format, isBefore, startOfDay, isValid } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { IndianRupee, Calendar, AlertTriangle, FileWarning, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

// A small component for each summary item
function SummaryItem({ icon, label, value, valueClassName }: { icon: React.ReactNode, label: string, value: React.ReactNode, valueClassName?: string }) {
    return (
        <div className="flex items-start gap-4 p-4 rounded-lg bg-background/50">
            <div className="text-primary">{icon}</div>
            <div>
                <p className="text-sm text-muted-foreground">{label}</p>
                <div className={cn("text-lg font-bold", valueClassName)}>{value}</div>
            </div>
        </div>
    );
}

const formatCurrency = (value: number | null | undefined) => {
    if (value === null || value === undefined) return "N/A";
    return `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
};

export function BookingSummary({ booking }: { booking: Booking }) {
    const [isMounted, setIsMounted] = useState(false);
    useEffect(() => { setIsMounted(true); }, []);

    const summary = useMemo(() => {
        const today = startOfDay(new Date());

        const paymentsForCurrentOwner = (booking.payments || []);

        const totalTDSDeducted = paymentsForCurrentOwner.reduce((acc, p) => acc + (p.tdsAmount || 0), 0);

        const pendingMilestones = booking.milestones.filter(m => !m.completed && m.date && isValid(new Date(m.date)));
        
        let nextDue: Milestone | null = null;
        let overdueTask: Milestone | null = null;

        if (isMounted) {
            const upcoming = pendingMilestones
                .filter(m => !isBefore(startOfDay(m.date!), today))
                .sort((a, b) => new Date(a.date!).getTime() - new Date(b.date!).getTime());
            
            const overdue = pendingMilestones
                .filter(m => isBefore(startOfDay(m.date!), today))
                .sort((a, b) => new Date(a.date!).getTime() - new Date(b.date!).getTime());
                
            nextDue = upcoming[0] || null;
            overdueTask = overdue[0] || null;
        }

        const documentsPending = booking.milestones.filter(m => m.taskType === 'Document' && !m.completed).length;

        return { totalTDSDeducted, nextDue, overdueTask, documentsPending };

    }, [booking, isMounted]);
    
    const priorityTask = summary.overdueTask || summary.nextDue;

    return (
        <Card className="shadow-lg mb-6 bg-muted/30">
            <CardHeader>
                <CardTitle>Booking Summary</CardTitle>
                <CardDescription>An at-a-glance overview of this booking's status.</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                     <div>
                        <div className="mb-1 flex justify-between text-sm">
                            <span className="font-medium text-muted-foreground">Payment Progress</span>
                            <span className="font-bold">{booking.derivedCompletionPercentage.toFixed(0)}%</span>
                        </div>
                        <Progress value={booking.derivedCompletionPercentage} />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        <SummaryItem
                            icon={<IndianRupee size={24} />}
                            label="Total Paid (Gross)"
                            value={formatCurrency(booking.derivedTotalPaid)}
                            valueClassName="text-green-600"
                        />
                         <SummaryItem
                            icon={<IndianRupee size={24} />}
                            label="Total TDS Deposited"
                            value={formatCurrency(summary.totalTDSDeducted)}
                        />
                         <SummaryItem
                            icon={<IndianRupee size={24} />}
                            label="Remaining Balance"
                            value={formatCurrency(booking.derivedBalance)}
                            valueClassName="text-destructive"
                        />
                         <SummaryItem
                            icon={<FileWarning size={24} />}
                            label="Pending Documents"
                            value={summary.documentsPending > 0 ? `${summary.documentsPending} item(s)` : "All clear"}
                             valueClassName={summary.documentsPending > 0 ? "text-amber-600" : "text-foreground"}
                        />
                        {priorityTask ? (
                            <SummaryItem
                                icon={summary.overdueTask ? <AlertTriangle size={24} /> : <Calendar size={24} />}
                                label={summary.overdueTask ? "Next Overdue Task" : "Next Due Task"}
                                value={
                                    <div>
                                        <div className="text-lg font-bold">{priorityTask.name}</div>
                                        <div className="text-xs font-normal text-muted-foreground">
                                            on {format(new Date(priorityTask.date!), "PPP")}
                                            {priorityTask.amountDue && ` for ${formatCurrency(priorityTask.amountDue)}`}
                                        </div>
                                    </div>
                                }
                                valueClassName={summary.overdueTask ? "text-destructive" : "text-amber-600"}
                            />
                        ) : (
                             <SummaryItem
                                icon={<CheckCircle2 size={24} />}
                                label="Upcoming Tasks"
                                value={"All tasks cleared"}
                                valueClassName="text-foreground"
                            />
                        )}
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
