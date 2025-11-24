

"use client";

import { useMemo, useState } from "react";
import type { Booking, AgentShare } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Share2, PlusCircle, Globe, Link as LinkIcon, Lock, PowerOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useBookings } from "@/context/BookingContext";
import { useToast } from "@/hooks/use-toast";
import { ShareUnitSheet } from "../share/ShareUnitSheet";
import { formatDate, parseArea } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ShareCard } from "../network-feed/ShareCard";
import { useAuth } from "@/context/AuthContext";


const formatCurrency = (value: number) => `₹${value.toLocaleString('en-IN')}`;

const visibilityConfig = {
    private: { label: 'Private', icon: <Lock className="h-3 w-3" /> },
    network: { label: 'Network', icon: <Globe className="h-3 w-3" /> },
    link: { label: 'Link Only', icon: <LinkIcon className="h-3 w-3" /> }
}

function DetailItem({ label, value }: { label: string, value?: string | number | null }) {
    if (!value) return null;
    return (
        <div className="flex items-baseline justify-between text-xs">
            <p className="text-muted-foreground">{label}</p>
            <p className="font-semibold text-right">{value}</p>
        </div>
    )
}

export function ShareManager({ booking }: { booking: Booking }) {
    const { agentShares, updateAgentShareStatus } = useBookings();
    const { user } = useAuth();
    const { toast } = useToast();
    const [isSheetOpen, setIsSheetOpen] = useState(false);

    const sharesForThisBooking = useMemo(() => {
        return agentShares
            .filter(share => share.bookingId === booking.id)
            .sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }, [agentShares, booking.id]);
    
    const hasActiveShare = useMemo(() => {
        return sharesForThisBooking.some(s => s.status === 'active');
    }, [sharesForThisBooking]);
    
    const handleDeactivate = (shareId: string) => {
        updateAgentShareStatus(shareId, 'inactive');
        toast({ title: "Share Deactivated", description: "This share is no longer active."});
    }

    return (
        <>
        <Card className="shadow-lg">
            <CardHeader>
                <div className="flex justify-between items-center">
                    <CardTitle className="flex items-center gap-2">
                        <Share2 className="h-5 w-5 text-primary"/>
                        Manage Shares
                    </CardTitle>
                    <TooltipProvider>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                 <div className="inline-block">
                                    <Button onClick={() => setIsSheetOpen(true)} size="sm" disabled={hasActiveShare}>
                                        <PlusCircle className="mr-2 h-4 w-4" />
                                        Create New Share
                                    </Button>
                                </div>
                            </TooltipTrigger>
                            {hasActiveShare && (
                                <TooltipContent>
                                    <p>An active share already exists for this unit.</p>
                                </TooltipContent>
                            )}
                        </Tooltip>
                    </TooltipProvider>
                </div>
                 <CardDescription>
                    Create and manage shared listings for this unit to collaborate with other agents.
                </CardDescription>
            </CardHeader>
            <CardContent>
                {sharesForThisBooking.length === 0 ? (
                    <div className="text-center py-10 text-muted-foreground">
                        <p>No shares have been created for this unit yet.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {sharesForThisBooking.map(share => (
                           <ShareCard 
                                key={share.id}
                                share={share}
                                isOwner={share.ownerId === user?.uid}
                                onDeactivate={handleDeactivate}
                           />
                        ))}
                    </div>
                )}
            </CardContent>
        </Card>

        <ShareUnitSheet 
            isOpen={isSheetOpen}
            onOpenChange={setIsSheetOpen}
            booking={booking}
        />
        </>
    );
}
