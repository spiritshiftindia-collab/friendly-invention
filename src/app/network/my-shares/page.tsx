

'use client';

import { useBookings } from '@/context/BookingContext';
import { ShareCard } from '@/components/network-feed/ShareCard';
import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Search, LayoutGrid, List } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SharesTable } from '@/components/network-feed/SharesTable';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

export default function MySharesPage() {
  const { agentShares, updateAgentShareStatus } = useBookings();
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('active');
  const [viewMode, setViewMode] = useState('grid');

  const myShares = agentShares.filter(s => s.ownerId === user?.uid);

  const filteredShares = myShares.filter(share => {
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch =
      share.title.toLowerCase().includes(searchLower) ||
      share.projectName.toLowerCase().includes(searchLower) ||
      share.unitNumber.toLowerCase().includes(searchLower);

    const matchesStatus = share.status === activeTab;

    return matchesSearch && matchesStatus;
  });
  
  const handleDeactivate = (shareId: string) => {
      updateAgentShareStatus(shareId, 'inactive');
      toast({title: "Share Deactivated", description: "This unit is no longer visible in the network feed."});
  }
  
  const renderContent = () => {
    if (filteredShares.length === 0) {
        return <p className="text-center text-muted-foreground pt-10">No shares found for the current filter.</p>
    }
    if (viewMode === 'table') {
        return (
            <SharesTable 
              shares={filteredShares} 
              isOwnerView={true} 
              onDeactivate={handleDeactivate} 
            />
        );
    }
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredShares.map(share => (
                 <ShareCard 
                    key={share.id}
                    share={share}
                    isOwner={true}
                    onDeactivate={handleDeactivate}
                />
            ))}
        </div>
    )
  }

  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-grow">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by project, unit, title..."
                className="pl-10"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
                <TabsList className="grid w-full grid-cols-2 flex-grow">
                    <TabsTrigger value="active">Active</TabsTrigger>
                    <TabsTrigger value="inactive">Inactive</TabsTrigger>
                </TabsList>
                <ToggleGroup type="single" value={viewMode} onValueChange={(value) => value && setViewMode(value)} aria-label="View mode">
                    <ToggleGroupItem value="grid" aria-label="Grid view"><LayoutGrid className="h-4 w-4" /></ToggleGroupItem>
                    <ToggleGroupItem value="table" aria-label="Table view"><List className="h-4 w-4" /></ToggleGroupItem>
                </ToggleGroup>
            </div>
        </div>
        <TabsContent value="active" className="mt-6">
            {renderContent()}
        </TabsContent>
        <TabsContent value="inactive" className="mt-6">
             {renderContent()}
        </TabsContent>
      </Tabs>
    </div>
  );
}
