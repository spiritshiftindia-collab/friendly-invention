

'use client';

import type { AgentShare, PossessionStatus, PropertyCategory } from '@/lib/types';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Link as LinkIcon, Copy, Send, PowerOff, Home, Building, RefreshCw, Construction, Lock as LockIcon, Unlock } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/context/AuthContext';
import { useBookings } from '@/context/BookingContext';
import { Separator } from '../ui/separator';
import { cn, formatDate, parseArea } from '@/lib/utils';
import Link from 'next/link';
import { isFuture, format } from 'date-fns';

const formatCurrency = (value: number | null | undefined) => {
    if (value === null || value === undefined) return 'N/A';
    if (value >= 10000000) return `₹${(value / 10000000).toFixed(2)}Cr`;
    if (value >= 100000) return `₹${(value / 100000).toFixed(2)}L`;
    return `₹${value.toLocaleString('en-IN')}`;
}

function DetailItem({ label, value }: { label: string, value?: string | number | null }) {
    if (!value) return null;
    return (
        <div className="flex items-baseline justify-between">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-sm font-semibold text-right">{value}</p>
        </div>
    )
}

const possessionStatusConfig: Record<PossessionStatus, { label: string, icon: React.ReactNode }> = {
    'ready_to_move': { label: 'Ready to Move', icon: <Home className="h-3 w-3" /> },
    'under_construction': { label: 'Under Construction', icon: <Construction className="h-3 w-3" /> },
};


interface ShareCardProps {
    share: AgentShare;
    isOwner: boolean;
    onDeactivate: (shareId: string) => void;
}

export function ShareCard({ share, isOwner, onDeactivate }: ShareCardProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const { sendConnectRequest, syncShareDetails } = useBookings();

  const handleCopyLink = () => {
    const url = `${window.location.origin}/shared/${share.id}`;
    navigator.clipboard.writeText(url);
    toast({ title: 'Link Copied!', description: 'You can now share this link with anyone.' });
  };

  const handleConnect = () => {
    if(!user) return;
    sendConnectRequest(share.id, share.ownerId, user.displayName || "An agent");
    toast({ title: 'Connection Request Sent', description: `A request has been sent to the owner of this share.` });
  };
  
  const handleSync = async () => {
    toast({ title: 'Syncing...', description: 'Fetching latest details from the original booking.' });
    try {
        await syncShareDetails(share.id);
        toast({ title: 'Details Synced!', description: 'This card now shows the latest information.' });
    } catch (e: any) {
        toast({ title: 'Sync Failed', description: e.message, variant: 'destructive' });
    }
  }
  
  const unitArea = parseArea(share?.superArea);
  const pricePerSqFt = unitArea > 0 && share.landingPrice > 0 ? share.landingPrice / unitArea : 0;
  
  const possessionInfo = possessionStatusConfig[share.possessionStatus || 'under_construction'];
  const isLocked = share.lockInExpiryDate && isFuture(new Date(share.lockInExpiryDate));
  
  const propertyCategoryDisplay = share.propertyCategory
    ? share.propertyCategory.charAt(0).toUpperCase() + share.propertyCategory.slice(1)
    : '';

  return (
    <Card className="flex flex-col">
        <CardHeader>
          <div className="flex justify-between items-start">
              <CardTitle className="text-base font-bold">{share.title}</CardTitle>
              {share.status === 'inactive' && <Badge variant="destructive">Inactive</Badge>}
          </div>
          <CardDescription>
            <Link href={`/shared/${share.id}`} target="_blank" className="hover:underline">
                Unit {share.unitNumber} in {share.projectName}
            </Link>
          </CardDescription>
        </CardHeader>
        <CardContent className="flex-grow space-y-3">
            <div className="flex flex-wrap gap-2">
                 {share.propertyType && <Badge variant="outline">{share.propertyType}</Badge>}
                 {propertyCategoryDisplay && <Badge variant="secondary">{propertyCategoryDisplay}</Badge>}
                <Badge variant={isLocked ? 'destructive' : 'secondary'} className={cn(!isLocked && "bg-green-100 text-green-800")}>
                    {isLocked ? <LockIcon className="mr-1.5 h-3 w-3"/> : <Unlock className="mr-1.5 h-3 w-3"/>}
                    {isLocked ? `Locked till ${format(new Date(share.lockInExpiryDate!), 'MMM yyyy')}` : 'Unlocked'}
                </Badge>
                <Badge variant="secondary" className="flex items-center gap-1.5">
                    {possessionInfo.icon}
                    {possessionInfo.label}
                </Badge>
            </div>
          <div className="p-3 rounded-lg bg-muted border">
              <p className="text-xs text-muted-foreground">Landing Price</p>
              <p className="text-xl font-bold text-primary">{formatCurrency(share.landingPrice)}</p>
               {pricePerSqFt > 0 && (
                  <p className="text-xs text-muted-foreground font-semibold">
                      (≈ ₹{pricePerSqFt.toLocaleString('en-IN', { maximumFractionDigits: 0 })} / sq.ft.)
                  </p>
              )}
          </div>
          <div className="space-y-1.5 pt-2">
              <DetailItem label="Configuration" value={share.configuration} />
              <DetailItem label="Floor" value={share.floor} />
              <DetailItem label="Super Area" value={share.superArea} />
          </div>
          {share.buyerIncentives && (
              <div className="pt-2">
                  <p className="text-xs text-muted-foreground italic">"{share.buyerIncentives}"</p>
              </div>
          )}
        </CardContent>
      <CardFooter className="bg-muted/50 p-2 border-t flex gap-2">
        {isOwner ? (
             <>
                <Button variant="outline" size="sm" className="flex-1" onClick={handleSync}>
                    <RefreshCw className="mr-2 h-4 w-4" /> Sync
                </Button>
                <Button variant="destructive" size="sm" className="flex-1" onClick={() => onDeactivate(share.id)} disabled={share.status === 'inactive'}>
                    <PowerOff className="mr-2 h-4 w-4" /> Deactivate
                </Button>
             </>
        ) : (
            <>
                <Button variant="outline" size="sm" className="flex-1" onClick={handleCopyLink}>
                <Copy className="mr-2 h-4 w-4" /> Copy Link
                </Button>
                <Button size="sm" className="flex-1" onClick={handleConnect}>
                <Send className="mr-2 h-4 w-4" /> Connect
                </Button>
            </>
        )}
      </CardFooter>
    </Card>
  );
}
