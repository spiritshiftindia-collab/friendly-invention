

'use client';

import { useParams } from "next/navigation";
import { useBookings } from "@/context/BookingContext";
import { useEffect, useMemo, useState } from "react";
import type { AgentShare, PossessionStatus, PropertyCategory } from "@/lib/types";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Building, Home, IndianRupee, MessageSquare, Send, Construction, Lock as LockIcon, Unlock } from "lucide-react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator }from "@/components/ui/separator";
import { cn, parseArea, formatDate } from "@/lib/utils";
import { isFuture, format } from 'date-fns';


const formatCurrency = (value: number | null | undefined) => {
    if (value === null || value === undefined) return 'N/A';
    if (value >= 10000000) return `₹${(value / 10000000).toFixed(2)}Cr`;
    if (value >= 100000) return `₹${(value / 100000).toFixed(2)}L`;
    return `₹${value.toLocaleString('en-IN')}`;
}

function DetailItem({ label, value, className }: { label: string; value?: string | number | null; className?: string; }) {
    if (!value) return null;
    return (
        <div className="flex items-baseline justify-between">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className={cn("text-base font-semibold text-right", className)}>{value}</p>
        </div>
    )
}

const possessionStatusConfig: Record<PossessionStatus, { label: string, icon: React.ReactNode }> = {
    'ready_to_move': { label: 'Ready to Move', icon: <Home className="h-4 w-4" /> },
    'under_construction': { label: 'Under Construction', icon: <Construction className="h-4 w-4" /> },
};


export default function SharedUnitPage() {
    const params = useParams();
    const { getShareById, sendConnectRequest } = useBookings();
    const { user } = useAuth();
    const { toast } = useToast();

    const [share, setShare] = useState<AgentShare | null>(null);
    const [loading, setLoading] = useState(true);
    
    const shareId = params.shareId as string;

    useEffect(() => {
        const fetchShare = async () => {
            setLoading(true);
            const fetchedShare = await getShareById(shareId);
            setShare(fetchedShare || null);
            setLoading(false);
        }
        if (shareId) {
            fetchShare();
        }
    }, [shareId, getShareById]);

    const handleConnect = () => {
        if (!user) {
            toast({ title: "Please Log In", description: "You must be logged in to connect with an agent.", variant: "destructive" });
            return;
        }
        if (share) {
            sendConnectRequest(share.id, share.ownerId, user.displayName || "An agent");
            toast({ title: 'Connection Request Sent', description: `A request has been sent to the owner of this share.` });
        }
    };
    
    const unitArea = useMemo(() => parseArea(share?.superArea), [share?.superArea]);
    const pricePerSqFt = useMemo(() => {
        if (share && share.landingPrice > 0 && unitArea > 0) {
            return (share.landingPrice / unitArea);
        }
        return 0;
    }, [share, unitArea]);

    if (loading) {
        return <div className="flex h-screen w-full items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
    }

    if (!share) {
        return (
            <div className="flex h-screen w-full items-center justify-center">
                <Card className="w-full max-w-md text-center">
                     <CardHeader>
                        <CardTitle>Share Not Found</CardTitle>
                        <CardDescription>This link may be expired or incorrect.</CardDescription>
                     </CardHeader>
                </Card>
            </div>
        )
    }
    
    const isLocked = share.lockInExpiryDate && isFuture(new Date(share.lockInExpiryDate));
    const possessionInfo = possessionStatusConfig[share.possessionStatus || 'under_construction'];
    const propertyCategoryDisplay = share.propertyCategory
    ? share.propertyCategory.charAt(0).toUpperCase() + share.propertyCategory.slice(1)
    : '';


    return (
        <div className="flex items-center justify-center min-h-screen bg-muted/40 p-4">
             <Card className="w-full max-w-2xl">
                <CardHeader>
                    <div className="flex justify-between items-start">
                        <div className="space-y-1.5">
                            <CardTitle className="text-2xl">{share.title}</CardTitle>
                            <CardDescription className="flex items-center gap-2"><Building className="h-4 w-4"/> {share.projectName}</CardDescription>
                        </div>
                         {share.status === 'inactive' && <Badge variant="destructive">Inactive</Badge>}
                    </div>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                         {share.propertyType && <Badge variant="outline">{share.propertyType}</Badge>}
                         {propertyCategoryDisplay && <Badge variant="secondary">{propertyCategoryDisplay}</Badge>}
                         <Badge variant={isLocked ? "destructive" : "secondary"} className={cn(!isLocked && "bg-green-100 text-green-800")}>
                            {isLocked ? <LockIcon className="mr-1.5 h-3 w-3"/> : <Unlock className="mr-1.5 h-3 w-3"/>}
                            {isLocked ? `Locked till ${format(new Date(share.lockInExpiryDate!), 'MMM yyyy')}` : 'Unlocked'}
                        </Badge>
                         <Badge variant="secondary" className="flex items-center gap-1.5">
                            {possessionInfo.icon}
                            {possessionInfo.label}
                        </Badge>
                    </div>

                    <div className="p-4 rounded-lg bg-primary/5 border border-primary/20">
                        <p className="text-sm text-primary font-semibold">Landing Price</p>
                        <p className="text-3xl font-bold text-primary">{formatCurrency(share.landingPrice)}</p>
                        {pricePerSqFt > 0 && (
                            <p className="text-sm text-primary/80 font-semibold">
                                (≈ ₹{pricePerSqFt.toLocaleString('en-IN', { maximumFractionDigits: 0 })} / sq.ft.)
                            </p>
                        )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2 rounded-lg border bg-background p-3">
                            <h4 className="font-semibold text-sm mb-2 text-muted-foreground">Unit Details</h4>
                            <DetailItem label="Unit Number" value={share.unitNumber} />
                            <DetailItem label="Floor" value={share.floor} />
                            <DetailItem label="Configuration" value={share.configuration} />
                            <DetailItem label="Super Area" value={share.superArea} />
                        </div>
                        <div className="space-y-2 rounded-lg border bg-background p-3">
                             <h4 className="font-semibold text-sm mb-2 text-muted-foreground">Deal Information</h4>
                             <DetailItem label="Minimum Booking" value={share.minBookingAmount ? formatCurrency(share.minBookingAmount) : 'N/A'} />
                        </div>
                    </div>
                    
                    {share.buyerIncentives && (
                        <div className="pt-2">
                             <h4 className="font-semibold text-sm mb-1 text-muted-foreground">Remarks & Incentives</h4>
                            <p className="text-sm text-foreground p-3 rounded-md bg-background border italic">"{share.buyerIncentives}"</p>
                        </div>
                    )}
                </CardContent>
                <CardFooter>
                    <Button className="w-full" onClick={handleConnect} disabled={!user}>
                        <Send className="mr-2 h-4 w-4" />
                        {user ? 'Connect with Agent' : 'Log in to Connect'}
                    </Button>
                </CardFooter>
            </Card>
        </div>
    )
}
