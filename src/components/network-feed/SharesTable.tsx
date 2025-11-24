

'use client';

import type { AgentShare, PossessionStatus } from '@/lib/types';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Link as LinkIcon, Copy, Send, PowerOff, Home, Construction, Lock, Unlock, MoreHorizontal, ExternalLink } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/context/AuthContext';
import { useBookings } from '@/context/BookingContext';
import { cn, formatDate } from '@/lib/utils';
import Link from 'next/link';
import { isFuture, format } from 'date-fns';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../ui/dropdown-menu';

const formatCurrency = (value: number | null | undefined) => {
    if (value === null || value === undefined) return 'N/A';
    if (value >= 10000000) return `₹${(value / 10000000).toFixed(2)}Cr`;
    if (value >= 100000) return `₹${(value / 100000).toFixed(2)}L`;
    return `₹${value.toLocaleString('en-IN')}`;
};

const possessionStatusConfig: Record<PossessionStatus, { label: string, icon: React.ReactNode, color: string }> = {
    'ready_to_move': { label: 'Ready', icon: <Home className="h-3 w-3" />, color: "bg-green-100 text-green-800" },
    'under_construction': { label: 'Under Construction', icon: <Construction className="h-3 w-3" />, color: "bg-amber-100 text-amber-800" },
};

interface SharesTableProps {
    shares: AgentShare[];
    isOwnerView: boolean;
    onDeactivate: (shareId: string) => void;
}

export function SharesTable({ shares, isOwnerView, onDeactivate }: SharesTableProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const { sendConnectRequest } = useBookings();

  const handleCopyLink = (shareId: string) => {
    const url = `${window.location.origin}/shared/${shareId}`;
    navigator.clipboard.writeText(url);
    toast({ title: 'Link Copied!', description: 'You can now share this link with anyone.' });
  };

  const handleConnect = (share: AgentShare) => {
    if(!user) return;
    sendConnectRequest(share.id, share.ownerId, user.displayName || "An agent");
    toast({ title: 'Connection Request Sent', description: `A request has been sent to the owner of this share.` });
  };
  
  const getPendingToDeveloper = (share: AgentShare) => {
      if (share.bookingType === 'resale') {
          return share.developerLiabilityAssumed ?? 0;
      }
      // For primary sales
      const totalCost = share.totalCost ?? 0;
      const totalPaid = share.totalPaid ?? 0;
      return totalCost - totalPaid;
  }

  return (
    <Card>
      <CardContent className="p-0">
        <div className="rounded-md border">
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Unit Details</TableHead>
                        <TableHead>Landing Price</TableHead>
                        <TableHead>Pending to Developer</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {shares.length > 0 ? shares.map(share => {
                        const isLocked = share.lockInExpiryDate && isFuture(new Date(share.lockInExpiryDate));
                        const possessionInfo = possessionStatusConfig[share.possessionStatus || 'under_construction'];
                        const pendingToDeveloper = getPendingToDeveloper(share);
                        const propertyCategoryDisplay = share.propertyCategory
                            ? share.propertyCategory.charAt(0).toUpperCase() + share.propertyCategory.slice(1)
                            : '';

                        return (
                            <TableRow key={share.id}>
                                <TableCell className="font-medium">
                                    <p className="font-semibold">{share.projectName} - {share.unitNumber}</p>
                                    <div className="text-xs text-muted-foreground space-y-0.5 mt-1">
                                        {share.propertyType && <p>Type: {share.propertyType}</p>}
                                        {share.configuration && <p>Config: {share.configuration}</p>}
                                        {share.floor && <p>Floor: {share.floor}</p>}
                                        {share.superArea && <p>Area: {share.superArea}</p>}
                                    </div>
                                </TableCell>
                                <TableCell className="font-semibold">{formatCurrency(share.landingPrice)}</TableCell>
                                 <TableCell className="font-semibold">{formatCurrency(pendingToDeveloper)}</TableCell>
                                <TableCell>
                                    <div className="flex flex-col gap-2">
                                        <Badge variant="outline" className={cn("border-transparent", possessionInfo.color)}>
                                            <div className="flex items-center gap-1.5">{possessionInfo.icon} {possessionInfo.label}</div>
                                        </Badge>
                                        <Badge variant="outline" className={cn("border-transparent", isLocked ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800')}>
                                             {isLocked ? <Lock className="mr-1.5 h-3 w-3"/> : <Unlock className="mr-1.5 h-3 w-3"/>}
                                             {isLocked ? `Locked till ${format(new Date(share.lockInExpiryDate!), 'MMM yyyy')}` : 'Unlocked'}
                                        </Badge>
                                    </div>
                                </TableCell>
                                <TableCell className="text-right">
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button variant="ghost" size="icon"><MoreHorizontal /></Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end">
                                            <DropdownMenuItem asChild>
                                                <Link href={`/shared/${share.id}`} target="_blank"><ExternalLink className="mr-2 h-4 w-4" /> View Public Page</Link>
                                            </DropdownMenuItem>
                                             <DropdownMenuItem onClick={() => handleCopyLink(share.id)}>
                                                <Copy className="mr-2 h-4 w-4" /> Copy Link
                                            </DropdownMenuItem>
                                            {isOwnerView ? (
                                                <DropdownMenuItem onClick={() => onDeactivate(share.id)} disabled={share.status === 'inactive'}>
                                                    <PowerOff className="mr-2 h-4 w-4" /> Deactivate
                                                </DropdownMenuItem>
                                            ) : (
                                                <DropdownMenuItem onClick={() => handleConnect(share)}>
                                                    <Send className="mr-2 h-4 w-4" /> Connect with Agent
                                                </DropdownMenuItem>
                                            )}
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </TableCell>
                            </TableRow>
                        );
                    }) : (
                        <TableRow>
                            <TableCell colSpan={5} className="h-24 text-center">No shared units found.</TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        </div>
        </CardContent>
    </Card>
  );
}
