
"use client";

import { BookingList, type BookingListHandles } from "@/components/dashboard/BookingList";
import { DashboardFilters } from "@/components/dashboard/DashboardFilters";
import { useState, useRef } from "react";
import type { BookingType, PropertyCategory } from "@/lib/types";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BookingStats } from "@/components/dashboard/BookingStats";
import { Button } from "@/components/ui/button";
import { getAvailableGeminiModels } from "@/ai/flows/listModels";
import { useToast } from "@/hooks/use-toast";

export interface DashboardFilterState {
  status: 'all' | 'pending' | 'overdue' | 'completed';
  project: string;
  bookingType: BookingType | 'all';
  propertyCategory: PropertyCategory | 'all';
  searchTerm: string;
}

export default function BookingsPage() {
  const [filters, setFilters] = useState<DashboardFilterState>({
    status: 'all',
    project: 'all',
    bookingType: 'all',
    propertyCategory: 'all',
    searchTerm: '',
  });
  const bookingListRef = useRef<BookingListHandles>(null);
  const { toast } = useToast();

  const handleExpandAll = () => bookingListRef.current?.expandAll();
  const handleCollapseAll = () => bookingListRef.current?.collapseAll();

  const handleListModelsClick = async () => {
    toast({
      title: "Checking AI Server...",
      description: "Pinging the Gemini API to verify the connection.",
    });
    try {
      const result = await getAvailableGeminiModels();
      toast({
        title: "AI Connection Successful!",
        description: `Server responded: ${result}`,
      });
      console.log('Server action result:', result);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
      toast({
        title: "AI Connection Failed",
        description: errorMessage,
        variant: "destructive",
      });
      console.error('Error calling server action:', error);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-headline text-foreground">
          Bookings Dashboard
        </h1>
        <p className="text-sm text-muted-foreground">
          An overview of all your property bookings and their status.
        </p>
      </div>
      
      <BookingStats filters={filters} />

      <Tabs value={filters.status} onValueChange={(value) => setFilters(prev => ({...prev, status: value as DashboardFilterState['status']}))}>
          <div className="flex flex-col sm:flex-row flex-wrap gap-4 items-center justify-between">
             <TabsList className="w-full sm:w-auto grid grid-cols-4 sm:inline-flex">
                <TabsTrigger value="all" className="flex-1">All Active</TabsTrigger>
                <TabsTrigger value="pending" className="flex-1">Pending</TabsTrigger>
                <TabsTrigger value="overdue" className="flex-1 text-destructive">Overdue</TabsTrigger>
                <TabsTrigger value="completed" className="flex-1">Completed</TabsTrigger>
            </TabsList>
             <div className="flex w-full sm:w-auto items-center gap-2">
                 <div className="relative flex-grow">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input 
                        placeholder="Search by buyer, unit, project..." 
                        className="pl-10"
                        value={filters.searchTerm}
                        onChange={(e) => setFilters(prev => ({...prev, searchTerm: e.target.value}))}
                    />
                </div>
                <DashboardFilters 
                    filters={filters} 
                    setFilters={setFilters}
                    onExpandAll={handleExpandAll}
                    onCollapseAll={handleCollapseAll}
                />
            </div>
          </div>
          <TabsContent value="all" className="mt-6">
             <BookingList filters={filters} ref={bookingListRef} />
          </TabsContent>
           <TabsContent value="pending" className="mt-6">
             <BookingList filters={filters} ref={bookingListRef} />
          </TabsContent>
           <TabsContent value="overdue" className="mt-6">
             <BookingList filters={filters} ref={bookingListRef} />
          </TabsContent>
           <TabsContent value="completed" className="mt-6">
             <BookingList filters={filters} ref={bookingListRef} />
          </TabsContent>
      </Tabs>
      <div className="pt-4 border-t">
        <Button onClick={handleListModelsClick} variant="secondary">
          List Gemini Models
        </Button>
      </div>
    </div>
  );
}
