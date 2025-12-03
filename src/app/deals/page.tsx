
'use client';

import { useMemo, useState } from 'react';
import { useBookings } from '@/context/BookingContext';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Handshake, Loader2, Search, PlusCircle } from 'lucide-react';
import { DealCard } from '@/components/deals/DealCard';
import type { PropertyCategory } from '@/lib/types';
import { DealsFilters, type DealFiltersState } from '@/components/deals/DealsFilters';
import { AddDealSheet } from '@/components/deals/AddDealSheet';
import { Input } from '@/components/ui/input';

export default function DealsPage() {
    const { deals, isLoading } = useBookings();
    const [activeTab, setActiveTab] = useState<'buyers' | 'sellers'>('buyers');
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const [filters, setFilters] = useState<DealFiltersState>({
        searchTerm: '',
        budget: { min: undefined, max: undefined },
        size: { min: undefined, max: undefined },
        propertyCategory: 'all',
        bhk: [],
        location: '',
    });

    const filteredDeals = useMemo(() => {
        if (!deals) return [];
        
        const lowercasedSearch = filters.searchTerm.toLowerCase();
        const typeFilter = activeTab === 'buyers' ? 'buy' : 'sell';

        return deals.filter(deal => {
            if(deal.status !== 'active') return false;

            const matchesType = deal.dealType === typeFilter;
            if (!matchesType) return false;

            if (filters.propertyCategory !== 'all' && deal.propertyCategory !== filters.propertyCategory) {
                return false;
            }
            
            const lowercasedLocationFilter = filters.location.toLowerCase();
            if (filters.location && 
                !(deal.location?.toLowerCase().includes(lowercasedLocationFilter) ||
                  deal.city?.toLowerCase().includes(lowercasedLocationFilter) ||
                  deal.state?.toLowerCase().includes(lowercasedLocationFilter))) {
                return false;
            }

            if (filters.bhk.length > 0 && !filters.bhk.includes(deal.bhk || 0)) {
                return false;
            }

            if (filters.budget.min && (deal.budget?.max ?? deal.budget?.min ?? 0) < filters.budget.min) {
                return false;
            }
             if (filters.budget.max && (deal.budget?.min ?? deal.budget?.max ?? Infinity) > filters.budget.max) {
                return false;
            }
            
            if (filters.size.min && (deal.size?.max ?? deal.size?.min ?? 0) < filters.size.min) {
                return false;
            }
             if (filters.size.max && (deal.size?.min ?? deal.size?.max ?? Infinity) > filters.size.max) {
                return false;
            }

            if (!filters.searchTerm) return true;
            
            const matchesSearch =
              deal.contactName.toLowerCase().includes(lowercasedSearch) ||
              deal.note.toLowerCase().includes(lowercasedSearch) ||
              (deal.projectName && deal.projectName.toLowerCase().includes(lowercasedSearch)) ||
              (deal.propertyType && deal.propertyType.toLowerCase().includes(lowercasedSearch)) ||
              (deal.bhk && `${deal.bhk}bhk`.includes(lowercasedSearch));

            return matchesSearch;
        });
    }, [deals, filters, activeTab]);

    if (isLoading) {
        return <div className="flex justify-center items-center h-64"><Loader2 className="h-8 w-8 animate-spin" /></div>
    }

    return (
        <>
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold font-headline text-foreground flex items-center gap-2">
                        <Handshake className="h-6 w-6" />
                        Deals Hub
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Capture and manage all your pre-booking inquiries and inventory in one place.
                    </p>
                </div>
                <Button onClick={() => setIsSheetOpen(true)}>
                    <PlusCircle className="mr-2 h-4 w-4" /> Add New Deal
                </Button>
            </div>
            
            <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as any)}>
                <div className="flex flex-col sm:flex-row gap-4 justify-between items-center">
                    <TabsList>
                        <TabsTrigger value="buyers">Buyers ({deals?.filter(d => d.dealType === 'buy' && d.status === 'active').length || 0})</TabsTrigger>
                        <TabsTrigger value="sellers">Sellers ({deals?.filter(d => d.dealType === 'sell' && d.status === 'active').length || 0})</TabsTrigger>
                    </TabsList>
                    <div className="flex gap-2 w-full sm:w-auto">
                        <div className="relative flex-grow">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input 
                                placeholder={`Search ${activeTab}...`} 
                                className="pl-10" 
                                value={filters.searchTerm}
                                onChange={(e) => setFilters(prev => ({...prev, searchTerm: e.target.value}))}
                            />
                        </div>
                        <DealsFilters filters={filters} setFilters={setFilters} />
                    </div>
                </div>

                <TabsContent value="buyers" className="mt-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredDeals.map(deal => <DealCard key={deal.id} deal={deal} />)}
                    </div>
                     {filteredDeals.length === 0 && <p className="text-center text-muted-foreground py-10">No buy requirements found.</p>}
                </TabsContent>
                 <TabsContent value="sellers" className="mt-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredDeals.map(deal => <DealCard key={deal.id} deal={deal} />)}
                    </div>
                    {filteredDeals.length === 0 && <p className="text-center text-muted-foreground py-10">No sell requirements found.</p>}
                </TabsContent>
            </Tabs>
        </div>
        <AddDealSheet isOpen={isSheetOpen} onOpenChange={setIsSheetOpen} />
        </>
    )
}
