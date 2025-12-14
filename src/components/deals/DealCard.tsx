
'use client';

import { useMemo, useState } from 'react';
import type { Deal } from '@/lib/types';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { MoreHorizontal, Edit, Trash2, Archive, DollarSign, Pin, Building, Loader2, Home, Ruler, Compass, ArrowUp, ArrowDown, Construction, FileText as FileTextIcon } from 'lucide-react';
import { useBookings } from '@/context/BookingContext';
import { useToast } from '@/hooks/use-toast';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { formatDate, formatDealForWhatsApp } from '@/lib/utils';
import { Badge } from '../ui/badge';
import { EditDealSheet } from './EditDealSheet';

interface DealCardProps {
    deal: Deal;
}

const WhatsAppIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg viewBox="0 0 32 32" className="h-4 w-4" {...props}><path d=" M19.11 17.205c-.372 0-1.088 1.39-1.088 1.39s-.213.575-.327.575c-.114 0-.575-.213-.575-.213s-1.523-1.45-1.523-1.45c-.114 0-.228.114-.342.114-.114 0-.228-.114-.228-.114s-1.14-1.254-1.14-1.254c-.114 0-.228.114-.342.114-.114 0-.228-.114-.228-.114s-.687-.687-.687-.687c-.114 0-.228.114-.342.114-.114 0-.228-.114-.228-.114s-.455-.455-.455-.455c-.114 0-.228.114-.342.114s-.228-.114-.228-.114s-.228-.228-.228-.228c0-.114.114-.228.114-.228s.228-.228.228-.228c.114 0 .228-.114.342-.114s.228.114.228.114s.455.455.455.455c.114 0 .228-.114.342-.114s.228.114.228.114s.687.687.687.687c.114 0 .228-.114.342-.114s.228.114.228.114s1.14 1.254 1.14 1.254c.114 0 .228-.114.342-.114s.228.114.228.114s1.523 1.45 1.523 1.45c.114 0 .228-.114.327-.114s.213-.575.213-.575s1.088-1.39 1.088-1.39c.114 0 .228.114.342.114s.228-.114.228-.114s.228-.228.228-.228c0-.114-.114-.228-.114-.228s-.228-.228-.228-.228c-.114 0-.228.114-.342.114s-.228.114-.228.114z M16 4.438c-6.39 0-11.563 5.173-11.563 11.563 0 2.438.762 4.706 2.138 6.643l-1.45 4.35 4.463-1.45c1.85.913 3.913 1.425 6.075 1.425 6.39 0 11.563-5.173 11.563-11.563s-5.173-11.563-11.563-11.563z M16 26.125c-2.025 0-3.925-.563-5.55-1.563l-.425-.25-4.125 1.35 1.375-4-.275-.45c-1.125-1.763-1.788-3.838-1.788-6.025 0-5.463 4.438-9.9 9.9-9.9s9.9 4.438 9.9 9.9-4.438 9.9-9.9 9.9z" fill="currentColor"></path></svg>
);


const formatCurrencyShort = (value: number) => {
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(1)}Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(0)}L`;
  return `₹${(value / 1000).toFixed(0)}k`;
};

const DetailItem = ({ icon, value, label }: { icon: React.ReactNode, value: React.ReactNode, label: string }) => {
    if (!value && typeof value !== 'number') return null;
    return (
        <div className="flex items-start gap-2">
            <div className="text-muted-foreground mt-0.5">{icon}</div>
            <div className="flex flex-col">
                <span className="text-xs text-muted-foreground">{label}</span>
                <span className="text-sm font-semibold">{value}</span>
            </div>
        </div>
    )
}

export function DealCard({ deal }: DealCardProps) {
    const { updateDealStatus, deleteDeal } = useBookings();
    const { toast } = useToast();
    const [isAlertOpen, setIsAlertOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isEditSheetOpen, setIsEditSheetOpen] = useState(false);

    const handleArchive = () => {
        updateDealStatus(deal.id, 'archived');
        toast({ title: 'Deal Archived' });
    }

    const handleDeleteConfirm = async () => {
        setIsDeleting(true);
        try {
            await deleteDeal(deal.id);
            toast({ title: 'Deal Deleted', description: `The deal for ${deal.contactName} has been permanently removed.` });
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Could not delete the deal. Please try again.';
            toast({ title: 'Error Deleting Deal', description: errorMessage, variant: 'destructive' });
        } finally {
            setIsDeleting(false);
            setIsAlertOpen(false);
        }
    }

    const handleWhatsAppShare = () => {
        const message = formatDealForWhatsApp(deal);
        const encodedMessage = encodeURIComponent(message);
        const whatsappUrl = `https://wa.me/?text=${encodedMessage}`;
        window.open(whatsappUrl, '_blank');
    }

    const cardTitle = useMemo(() => {
        if (deal.projectName) return deal.projectName;
        if (deal.propertyType === 'Plot') {
            const size = deal.size?.min || deal.size?.max;
            const location = deal.location || deal.city;
            if (size && location) {
                 const gaj = Math.round(size / 9);
                 return `${gaj} Gaj Plot in ${location}`;
            }
            if (size) return `${size} sq.ft. Plot`;
            if (location) return `Plot in ${location}`;
        }
        if (deal.propertyType) return `${deal.bhk || ''} ${deal.bhk ? 'BHK' : ''} ${deal.propertyType}`;
        // Fallback if no other info is available, which is unlikely for a deal.
        return deal.dealType === 'buy' ? 'Property Requirement' : 'Property for Sale';
    }, [deal]);
    
    const cardDescription = useMemo(() => {
        const parts = [deal.contactName, formatDate(deal.createdAt)];
        return parts.join(' • ');
    }, [deal.contactName, deal.createdAt]);

    const budgetString = useMemo(() => {
        if (!deal.budget) return null;
        if (deal.budget.min && deal.budget.max) {
            if (deal.budget.min === deal.budget.max) return formatCurrencyShort(deal.budget.min);
            return `${formatCurrencyShort(deal.budget.min)} - ${formatCurrencyShort(deal.budget.max)}`;
        }
        if (deal.budget.max) return `up to ${formatCurrencyShort(deal.budget.max)}`;
        if (deal.budget.min) return `from ${formatCurrencyShort(deal.budget.min)}`;
        return null;
    }, [deal.budget]);

    const sizeString = useMemo(() => {
        if (!deal.size) return null;
        let mainStr = '';
        let altStr = '';

        if (deal.size.min && deal.size.max) {
            if (deal.size.min === deal.size.max) mainStr = `${deal.size.min} sqft`;
            else mainStr = `${deal.size.min} - ${deal.size.max} sqft`;
        } else if (deal.size.max) {
            mainStr = `<= ${deal.size.max} sqft`;
        } else if (deal.size.min) {
            mainStr = `>= ${deal.size.min} sqft`;
        } else {
            return null;
        }

        const avgSize = (deal.size.min || deal.size.max || 0);
        if (deal.propertyType === 'Plot') {
            if (avgSize >= 43560) {
                altStr = `(${(avgSize / 43560).toFixed(2)} acres)`;
            } else if (avgSize > 0) {
                altStr = `(${(avgSize / 9).toFixed(0)} gaj)`;
            }
        }
        
        return `${mainStr} ${altStr}`;
    }, [deal.size, deal.propertyType]);

    const floorString = useMemo(() => {
        if (!deal.floorPreference) return null;
        if (deal.floorPreference.min && deal.floorPreference.max) {
            if (deal.floorPreference.min === deal.floorPreference.max) return `Floor ${deal.floorPreference.min}`;
            return `Floors ${deal.floorPreference.min} - ${deal.floorPreference.max}`;
        }
        if (deal.floorPreference.max === 0) return 'Ground Floor';
        if (deal.floorPreference.max) return `Up to ${deal.floorPreference.max}`;
        if (deal.floorPreference.min) return `Above ${deal.floorPreference.min}`;
        return null;
    }, [deal.floorPreference]);

    const possessionStatus = useMemo(() => {
        if (!deal.possessionStatus) return null;
        if (deal.possessionStatus === 'ready_to_move') return { label: 'Ready to Move', icon: <Home size={16}/> };
        if (deal.possessionStatus === 'under_construction') return { label: 'Under Construction', icon: <Construction size={16}/> };
        return null;
    }, [deal.possessionStatus]);

    return (
        <>
        <Card className="flex flex-col">
            <CardHeader>
                <div className="flex justify-between items-start">
                    <CardTitle className="text-base font-bold">{cardTitle}</CardTitle>
                     <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 -mr-2 -mt-2"><MoreHorizontal className="h-4 w-4" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => setIsEditSheetOpen(true)}><Edit className="mr-2 h-4 w-4"/> Edit Details</DropdownMenuItem>
                            <DropdownMenuItem onClick={handleArchive}><Archive className="mr-2 h-4 w-4"/> Archive Deal</DropdownMenuItem>
                            <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setIsAlertOpen(true)}>
                                <Trash2 className="mr-2 h-4 w-4"/> Delete Deal
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
                 <CardDescription className="text-xs">
                    {cardDescription}
                </CardDescription>
            </CardHeader>
            <CardContent className="flex-grow space-y-4">
                 <p className="text-sm italic text-muted-foreground p-3 bg-muted/50 border rounded-md">"{deal.note}"</p>
                 <div className="grid grid-cols-2 gap-y-3 gap-x-2">
                    <DetailItem icon={<DollarSign size={16}/>} label="Budget" value={budgetString} />
                    <DetailItem icon={<Ruler size={16}/>} label="Size" value={sizeString} />
                    <DetailItem icon={<Building size={16}/>} label="Floor" value={floorString} />
                    <DetailItem icon={<Home size={16}/>} label="Property" value={deal.bhk ? `${deal.bhk} BHK ${deal.propertyType || ''}` : deal.propertyType} />
                    {possessionStatus && <DetailItem icon={possessionStatus.icon} label="Status" value={possessionStatus.label} />}
                    <DetailItem icon={<Compass size={16}/>} label="Facing" value={deal.facing} />
                    {deal.propertyType === 'Plot' && deal.landUse && (
                        <DetailItem icon={<FileTextIcon size={16}/>} label="Land Use" value={deal.landUse} />
                    )}
                 </div>
                 {(deal.projectName || deal.location || deal.city || deal.state) ? (
                     <div className="flex items-start gap-2">
                        <Pin className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0"/>
                         <div className="flex flex-wrap gap-1">
                            {deal.location && <Badge variant="secondary">{deal.location}</Badge>}
                            {deal.city && <Badge variant="outline">{deal.city}</Badge>}
                            {deal.state && <Badge variant="outline">{deal.state}</Badge>}
                        </div>
                    </div>
                ) : null}
            </CardContent>
            <CardFooter className="bg-muted/50 p-2 border-t flex gap-2">
                 <Button variant="secondary" size="sm" className="w-full" onClick={() => setIsEditSheetOpen(true)}>
                    Add/View Details
                </Button>
                <Button variant="outline" size="sm" className="w-full gap-2" onClick={handleWhatsAppShare}>
                    <WhatsAppIcon /> Share
                </Button>
            </CardFooter>
        </Card>
         <AlertDialog open={isAlertOpen} onOpenChange={setIsAlertOpen}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                    <AlertDialogDescription>
                        This will permanently delete the deal for <span className="font-semibold">{deal.contactName}</span>. This action cannot be undone.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDeleteConfirm} disabled={isDeleting} className="bg-destructive hover:bg-destructive/90 text-destructive-foreground">
                        {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Yes, delete deal
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
        <EditDealSheet 
            deal={deal}
            isOpen={isEditSheetOpen}
            onOpenChange={setIsEditSheetOpen}
        />
        </>
    );
}
