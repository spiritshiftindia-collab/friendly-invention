

'use client';

import { useMemo, useState } from 'react';
import { useBookings } from '@/context/BookingContext';
import { createBuyerAuthAndProfile } from '@/lib/auth-utils';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ExternalLink, Search, Merge, UserPlus, Loader2, CheckCircle, Copy } from 'lucide-react';
import Link from 'next/link';
import type { Buyer, Booking } from '@/lib/types';
import { useIsMobile } from '@/hooks/use-is-mobile';
import { Badge } from '../ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { MergeBuyersSheet } from './MergeBuyersSheet';
import { useToast } from '@/hooks/use-toast';

interface GroupedBuyer {
  primaryBuyer: Buyer;
  allProfiles: Buyer[];
  firstBooking: Booking | undefined;
  bookingCount: number;
  mainIdentifier: string;
}

const normalizeGmail = (email: string): string => {
    if (!email) return email;
    const parts = email.split('@');
    if (parts.length === 2 && (parts[1] === 'gmail.com' || parts[1] === 'googlemail.com')) {
        return parts[0].replace(/\./g, '') + '@' + parts[1];
    }
    return email;
};

const normalizeName = (name: string): string => {
    if (!name) return name;
    // Remove common prefixes and extra whitespace
    return name.toLowerCase()
        .replace(/^(mr|mrs|ms|shri|smt)\.?\s*/, '')
        .trim();
};

const useGroupedBuyers = () => {
    const { bookings, buyers } = useBookings();
    
    return useMemo(() => {
        if (buyers.length === 0) return [];
        
        const bookingMap = new Map<string, Booking[]>();
        bookings.forEach(booking => {
            const addToMap = (id: string) => {
                if (!bookingMap.has(id)) bookingMap.set(id, []);
                bookingMap.get(id)!.push(booking);
            };
            if(booking.buyerId) addToMap(booking.buyerId);
            if (booking.jointBuyerId) {
                addToMap(booking.jointBuyerId);
            }
        });

        const buyerMap = new Map(buyers.map(b => [b.id, b]));
        const buyerToGroupKey = new Map<string, string>();
        const groups = new Map<string, Set<string>>();

        const groupers: {key: 'pan' | 'email' | 'mobile' | 'fullName', normalize?: (val: string) => string}[] = [
            { key: 'pan' },
            { key: 'email', normalize: normalizeGmail },
            { key: 'mobile' },
            { key: 'fullName', normalize: normalizeName },
        ];

        // Pass 1: Initial grouping
        groupers.forEach(({ key, normalize }) => {
            buyers.forEach(buyer => {
                let rawValue = buyer[key as keyof Buyer];
                if (rawValue) {
                    let value = String(rawValue).toLowerCase().trim();
                    if (normalize) value = normalize(value);
                    
                    if (value) {
                         const groupKey = `${key}-${value}`;
                         if (!groups.has(groupKey)) {
                            groups.set(groupKey, new Set());
                         }
                         groups.get(groupKey)!.add(buyer.id);
                    }
                }
            });
        });

        // Pass 2: Consolidate groups
        const finalGroups = new Map<string, Set<string>>();
        buyers.forEach(buyer => {
            let belongingGroupKey: string | undefined = buyerToGroupKey.get(buyer.id);

            if (!belongingGroupKey) {
                // Find all groups this buyer belongs to
                const potentialGroups: Set<string>[] = [];
                groups.forEach((idSet) => {
                    if (idSet.has(buyer.id)) {
                        potentialGroups.push(idSet);
                    }
                });

                if (potentialGroups.length > 0) {
                    // Merge all potential groups into one
                    const mergedIds = new Set<string>();
                    potentialGroups.forEach(groupSet => {
                        groupSet.forEach(id => mergedIds.add(id));
                    });
                    
                    // The new key will be the smallest buyer ID in the merged set
                    const newGroupKey = `group-${Array.from(mergedIds).sort()[0]}`;
                    
                    finalGroups.set(newGroupKey, mergedIds);
                    mergedIds.forEach(id => buyerToGroupKey.set(id, newGroupKey));
                } else {
                    // Singleton group
                    const singletonKey = `group-${buyer.id}`;
                    finalGroups.set(singletonKey, new Set([buyer.id]));
                    buyerToGroupKey.set(buyer.id, singletonKey);
                }
            }
        });

        const enrichedGroups: GroupedBuyer[] = [];
        finalGroups.forEach((idSet, key) => {
            const allProfiles = Array.from(idSet).map(id => buyerMap.get(id)!).filter(Boolean);
            if (allProfiles.length === 0) return;

            const primaryBuyer = [...allProfiles].sort((a,b) => Object.values(b).filter(v=>v).length - Object.values(a).filter(v=>v).length)[0];
            const allBookingsForGroup = Array.from(idSet).flatMap(id => bookingMap.get(id) || []);
            
            const uniqueBookings = Array.from(new Map(allBookingsForGroup.map(b => [b.id, b])).values())
                .sort((a,b) => (b.bookingDate && a.bookingDate) ? new Date(b.bookingDate).getTime() - new Date(a.bookingDate).getTime() : 0);

            enrichedGroups.push({
                primaryBuyer,
                allProfiles,
                firstBooking: uniqueBookings[0],
                bookingCount: uniqueBookings.length,
                mainIdentifier: key,
            });
        });
        
        return enrichedGroups.sort((a, b) => a.primaryBuyer.fullName.localeCompare(b.primaryBuyer.fullName));

      }, [bookings, buyers]);
}

const DesktopView = ({ data, onMerge, onCreateLogin, onCopyLink, creatingLoginFor }: { data: GroupedBuyer[]; onMerge: (profiles: Buyer[]) => void; onCreateLogin: (buyer: Buyer) => void; onCopyLink: (buyer: Buyer) => void; creatingLoginFor: string | null; }) => (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Buyer Name</TableHead>
            <TableHead>Contact</TableHead>
            <TableHead>PAN</TableHead>
            <TableHead>Bookings</TableHead>
            <TableHead className="text-right">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.length > 0 ? data.map(({ primaryBuyer, allProfiles, bookingCount, firstBooking, mainIdentifier }) => (
            <TableRow key={mainIdentifier}>
              <TableCell className="font-medium">
                  {primaryBuyer.fullName}
                  {allProfiles.length > 1 && (
                      <TooltipProvider>
                          <Tooltip>
                              <TooltipTrigger asChild>
                                  <Badge variant="secondary" className="ml-2 cursor-help">+{allProfiles.length - 1} profiles</Badge>
                              </TooltipTrigger>
                              <TooltipContent>
                                  <p className="font-semibold">Also known as:</p>
                                  <ul className="list-disc pl-4 text-xs">
                                      {allProfiles.filter(p => p.id !== primaryBuyer.id).map(p => <li key={p.id}>{p.fullName} ({p.email || p.mobile || 'No contact'})</li>)}
                                  </ul>
                              </TooltipContent>
                          </Tooltip>
                      </TooltipProvider>
                  )}
              </TableCell>
              <TableCell>
                <div>{primaryBuyer.mobile || '-'}</div>
                <div className="text-xs text-muted-foreground">{primaryBuyer.email || '-'}</div>
              </TableCell>
              <TableCell className="font-mono text-xs">{primaryBuyer.pan || 'N/A'}</TableCell>
              <TableCell>{bookingCount}</TableCell>
              <TableCell className="text-right flex justify-end gap-2">
                {primaryBuyer.hasLogin ? (
                    <Button variant="outline" size="sm" onClick={() => onCopyLink(primaryBuyer)}>
                        <Copy className="mr-2 h-3 w-3" /> Copy Link
                    </Button>
                ) : (
                    <Button variant="outline" size="sm" onClick={() => onCreateLogin(primaryBuyer)} disabled={creatingLoginFor === primaryBuyer.id}>
                        {creatingLoginFor === primaryBuyer.id ? <Loader2 className="mr-2 h-3 w-3 animate-spin"/> : <UserPlus className="mr-2 h-3 w-3" />}
                        Create Login
                    </Button>
                )}
                {allProfiles.length > 1 && (
                    <Button variant="outline" size="sm" onClick={() => onMerge(allProfiles)}>
                        <Merge className="mr-2 h-3 w-3" /> Manage Duplicates
                    </Button>
                )}
              </TableCell>
            </TableRow>
          )) : (
            <TableRow>
                <TableCell colSpan={5} className="h-24 text-center">
                    No buyers found.
                </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
);

const MobileView = ({ data, onMerge, onCreateLogin, onCopyLink, creatingLoginFor }: { data: GroupedBuyer[], onMerge: (profiles: Buyer[]) => void; onCreateLogin: (buyer: Buyer) => void; onCopyLink: (buyer: Buyer) => void; creatingLoginFor: string | null; }) => (
    <div className="space-y-4">
        {data.map(({ primaryBuyer, allProfiles, bookingCount, firstBooking, mainIdentifier }) => (
            <Card key={mainIdentifier} className="relative">
                <CardHeader className="pb-4">
                    <CardTitle className="text-base">{primaryBuyer.fullName}</CardTitle>
                    <CardDescription>{primaryBuyer.email || primaryBuyer.mobile || 'No contact info'}</CardDescription>
                </CardHeader>
                 <CardContent className="text-sm">
                    <div className="flex justify-between">
                        <span className="text-muted-foreground">Bookings</span>
                        <span className="font-semibold">{bookingCount}</span>
                    </div>
                 </CardContent>
                <CardFooter className="bg-muted/50 p-3 flex flex-col gap-2">
                     {primaryBuyer.hasLogin ? (
                        <Button variant="outline" size="sm" className="w-full" onClick={() => onCopyLink(primaryBuyer)}><Copy className="mr-2 h-4 w-4" /> Copy Login Link</Button>
                     ) : (
                        <Button variant="outline" size="sm" className="w-full" onClick={() => onCreateLogin(primaryBuyer)} disabled={creatingLoginFor === primaryBuyer.id}>
                           {creatingLoginFor === primaryBuyer.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <UserPlus className="mr-2 h-4 w-4" />} Create Login
                        </Button>
                     )}
                     {allProfiles.length > 1 && (
                        <Button variant="outline" size="sm" className="w-full" onClick={() => onMerge(allProfiles)}>
                            <Merge className="mr-2 h-3 w-3" /> Manage Duplicates ({allProfiles.length})
                        </Button>
                    )}
                </CardFooter>
            </Card>
        ))}
    </div>
);


export function BuyersTab() {
  const isMobile = useIsMobile();
  const allGroupedBuyers = useGroupedBuyers();
  const [searchTerm, setSearchTerm] = useState('');
  const [mergeSheetState, setMergeSheetState] = useState<{ isOpen: boolean; profiles: Buyer[] }>({ isOpen: false, profiles: [] });
  const [creatingLoginFor, setCreatingLoginFor] = useState<string | null>(null);
  
  const { toast } = useToast();
  
  const filteredData = useMemo(() => {
    if (!searchTerm) return allGroupedBuyers;
    const lowercasedFilter = searchTerm.toLowerCase();
    return allGroupedBuyers.filter(({ primaryBuyer, allProfiles }) => {
        return allProfiles.some(p => 
            p.fullName.toLowerCase().includes(lowercasedFilter) ||
            (p.email && p.email.toLowerCase().includes(lowercasedFilter)) ||
            (p.mobile && p.mobile.includes(lowercasedFilter)) ||
            (p.pan && p.pan.toLowerCase().includes(lowercasedFilter))
        )
    });
  }, [allGroupedBuyers, searchTerm]);

  const handleOpenMergeSheet = (profiles: Buyer[]) => {
    setMergeSheetState({ isOpen: true, profiles });
  };
  
  const handleCreateLogin = async (buyer: Buyer) => {
    if (!buyer.email || !buyer.pan) {
      toast({
        title: 'Missing Information',
        description: `Cannot create login for ${buyer.fullName}. Both an email and a PAN number are required.`,
        variant: 'destructive',
      });
      return;
    }
    
    setCreatingLoginFor(buyer.id);
    try {
      const token = await createBuyerAuthAndProfile(buyer.email, buyer.pan, buyer.id);
      toast({
        title: 'Login Created!',
        description: `A buyer dashboard account has been created for ${buyer.fullName}.`,
      });
      const url = `${window.location.origin}/buyer-dashboard/login?token=${token}`;
      navigator.clipboard.writeText(url);
      toast({ title: 'Login Link Copied!', description: 'The secure login link has been copied to your clipboard.' });

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
      toast({
        title: 'Login Creation Failed',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setCreatingLoginFor(null);
    }
  };
  
  const handleCopyLink = (buyer: Buyer) => {
    if (!buyer.shareToken) {
        toast({ title: "No Link Available", description: "A shareable link could not be generated.", variant: "destructive" });
        return;
    }
    const url = `${window.location.origin}/buyer-dashboard/login?token=${buyer.shareToken}`;
    navigator.clipboard.writeText(url);
    toast({ title: "Login Link Copied", description: "The secure login link has been copied to your clipboard." });
  }
  
  if (isMobile === undefined) {
    return null;
  }
  
  return (
    <>
    <Card>
      <CardHeader>
        <CardTitle>All Buyers</CardTitle>
        <CardDescription>A complete list of all clients in your database, grouped by PAN or contact info to reduce duplicates.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="mb-4">
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input 
                    placeholder="Search by name, email, phone, or PAN..." 
                    className="pl-10"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
            </div>
        </div>
        {isMobile ? 
            <MobileView data={filteredData} onMerge={handleOpenMergeSheet} onCreateLogin={handleCreateLogin} onCopyLink={handleCopyLink} creatingLoginFor={creatingLoginFor} /> :
            <DesktopView data={filteredData} onMerge={handleOpenMergeSheet} onCreateLogin={handleCreateLogin} onCopyLink={handleCopyLink} creatingLoginFor={creatingLoginFor} />
        }
      </CardContent>
    </Card>
    <MergeBuyersSheet 
        isOpen={mergeSheetState.isOpen}
        onOpenChange={(open) => setMergeSheetState(prev => ({...prev, isOpen: open}))}
        profiles={mergeSheetState.profiles}
    />
    </>
  );
}
