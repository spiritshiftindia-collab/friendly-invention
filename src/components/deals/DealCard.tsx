

'use client';

import { useMemo, useState } from 'react';
import type { Deal } from '@/lib/types';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { MoreHorizontal, Edit, Trash2, Archive, DollarSign, Pin, Building, Loader2 } from 'lucide-react';
import { useBookings } from '@/context/BookingContext';
import { useToast } from '@/hooks/use-toast';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { formatDate } from '@/lib/utils';
import { Badge } from '../ui/badge';

interface DealCardProps {
    deal: Deal;
}

const formatCurrencyShort = (value: number) => {
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(1)}Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(0)}L`;
  return `₹${(value / 1000).toFixed(0)}k`;
};

export function DealCard({ deal }: DealCardProps) {
    const { updateDealStatus, deleteDeal } = useBookings();
    const { toast } = useToast();
    const [isAlertOpen, setIsAlertOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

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
            toast({ title: 'Error Deleting Deal', description: 'Could not delete the deal. Please try again.', variant: 'destructive' });
        } finally {
            setIsDeleting(false);
            setIsAlertOpen(false);
        }
    }

    const budgetString = useMemo(() => {
        if (!deal.budget) return null;
        if (deal.budget.min && deal.budget.max) {
            return `${formatCurrencyShort(deal.budget.min)} - ${formatCurrencyShort(deal.budget.max)}`;
        }
        if (deal.budget.max) return `up to ${formatCurrencyShort(deal.budget.max)}`;
        if (deal.budget.min) return `from ${formatCurrencyShort(deal.budget.min)}`;
        return null;
    }, [deal.budget]);

    return (
        <>
        <Card className="flex flex-col">
            <CardHeader>
                <div className="flex justify-between items-start">
                    <CardTitle className="text-base font-bold">{deal.contactName}</CardTitle>
                     <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 -mr-2 -mt-2"><MoreHorizontal className="h-4 w-4" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem><Edit className="mr-2 h-4 w-4"/> Edit Details</DropdownMenuItem>
                            <DropdownMenuItem onClick={handleArchive}><Archive className="mr-2 h-4 w-4"/> Archive Deal</DropdownMenuItem>
                            <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setIsAlertOpen(true)}>
                                <Trash2 className="mr-2 h-4 w-4"/> Delete Deal
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
                 <CardDescription className="text-xs">
                    {formatDate(deal.createdAt)}
                </CardDescription>
            </CardHeader>
            <CardContent className="flex-grow">
                 <p className="text-sm italic text-muted-foreground p-3 bg-muted/50 border rounded-md">"{deal.note}"</p>
                 <div className="mt-4 space-y-3 text-sm">
                    {budgetString && (
                        <div className="flex items-center gap-2">
                            <DollarSign className="h-4 w-4 text-muted-foreground flex-shrink-0"/>
                            <span className="font-semibold">{budgetString}</span>
                        </div>
                    )}
                    {deal.locations && deal.locations.length > 0 && (
                         <div className="flex items-start gap-2">
                            <Pin className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0"/>
                             <div className="flex flex-wrap gap-1">
                                {deal.locations.map(loc => <Badge key={loc} variant="secondary">{loc}</Badge>)}
                            </div>
                        </div>
                    )}
                    {deal.configuration && deal.configuration.length > 0 && (
                         <div className="flex items-start gap-2">
                            <Building className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0"/>
                             <div className="flex flex-wrap gap-1">
                                {deal.configuration.map(config => <Badge key={config} variant="outline">{config}</Badge>)}
                            </div>
                        </div>
                    )}
                 </div>
            </CardContent>
            <CardFooter className="bg-muted/50 p-2 border-t">
                 <Button variant="secondary" size="sm" className="w-full">
                    Add/View Details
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
        </>
    );
}
