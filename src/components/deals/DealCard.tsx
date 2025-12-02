
'use client';

import type { Deal } from '@/lib/types';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { MoreHorizontal, Edit, Trash2, Archive, DollarSign, Pin } from 'lucide-react';
import { useBookings } from '@/context/BookingContext';
import { useToast } from '@/hooks/use-toast';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { formatDate } from '@/lib/utils';
import { Badge } from '../ui/badge';

interface DealCardProps {
    deal: Deal;
}

export function DealCard({ deal }: DealCardProps) {
    const { updateDealStatus } = useBookings();
    const { toast } = useToast();

    const handleArchive = () => {
        updateDealStatus(deal.id, 'archived');
        toast({ title: 'Deal Archived' });
    }

    return (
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
                            <DropdownMenuItem className="text-destructive focus:text-destructive"><Trash2 className="mr-2 h-4 w-4"/> Delete Deal</DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
                 <CardDescription className="text-xs">
                    {formatDate(deal.createdAt)}
                </CardDescription>
            </CardHeader>
            <CardContent className="flex-grow">
                 <p className="text-sm italic text-muted-foreground p-3 bg-muted/50 border rounded-md">"{deal.note}"</p>
                 <div className="mt-4 space-y-2 text-sm">
                    {deal.budget?.min && (
                        <div className="flex items-center gap-2">
                            <DollarSign className="h-4 w-4 text-muted-foreground"/>
                            <span>{deal.budget.min} - {deal.budget.max}</span>
                        </div>
                    )}
                    {deal.locations && deal.locations.length > 0 && (
                         <div className="flex items-start gap-2">
                            <Pin className="h-4 w-4 text-muted-foreground mt-0.5"/>
                             <div className="flex flex-wrap gap-1">
                                {deal.locations.map(loc => <Badge key={loc} variant="secondary">{loc}</Badge>)}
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
    );
}

