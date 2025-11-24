

'use client';

import { useBookings } from '@/context/BookingContext';
import { useState, useMemo } from 'react';
import { Input } from '@/components/ui/input';
import { Search, LayoutGrid, List } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { SharesTable } from '@/components/network-feed/SharesTable';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { ShareCard } from '@/components/network-feed/ShareCard';

export default function NetworkFeedPage() {
  const { agentShares, updateAgentShareStatus } = useBookings();
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [viewMode, setViewMode] = useState('grid');

  const activeShares = useMemo(() => {
    // Sort by creation date descending to prioritize the newest shares
    const sortedShares = agentShares
        .filter(s => s.status === 'active')
        .sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    // Use a Map to ensure only one (the newest) share per bookingId is shown
    const uniqueSharesMap = new Map<string, typeof sortedShares[0]>();
    sortedShares.forEach(share => {
        if (!uniqueSharesMap.has(share.bookingId)) {
            uniqueSharesMap.set(share.bookingId, share);
        }
    });

    return Array.from(uniqueSharesMap.values());
  }, [agentShares]);

  const projectNames = [...new Set(activeShares.map(s => s.projectName))].sort();

  const filteredShares = activeShares.filter(share => {
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch =
      share.title.toLowerCase().includes(searchLower) ||
      share.projectName.toLowerCase().includes(searchLower) ||
      share.unitNumber.toLowerCase().includes(searchLower) ||
      (share.buyerIncentives && share.buyerIncentives.toLowerCase().includes(searchLower));

    const matchesProject = projectFilter === 'all' || share.projectName === projectFilter;

    return matchesSearch && matchesProject;
  });
  
  const handleDeactivate = (shareId: string) => {
      updateAgentShareStatus(shareId, 'inactive');
      toast({title: "Share Deactivated", description: "This unit is no longer visible in the network feed."});
  }

  return (
    <div className="space-y-6">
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
        <Select value={projectFilter} onValueChange={setProjectFilter}>
            <SelectTrigger className="w-full sm:w-[250px]">
                <SelectValue placeholder="Filter by project" />
            </SelectTrigger>
            <SelectContent>
                <SelectItem value="all">All Projects</SelectItem>
                {projectNames.map(name => (
                    <SelectItem key={name} value={name}>{name}</SelectItem>
                ))}
            </SelectContent>
        </Select>
         <ToggleGroup type="single" value={viewMode} onValueChange={(value) => value && setViewMode(value)} aria-label="View mode">
            <ToggleGroupItem value="grid" aria-label="Grid view"><LayoutGrid className="h-4 w-4" /></ToggleGroupItem>
            <ToggleGroupItem value="table" aria-label="Table view"><List className="h-4 w-4" /></ToggleGroupItem>
        </ToggleGroup>
      </div>

       {viewMode === 'table' ? (
           <SharesTable 
                shares={filteredShares} 
                isOwnerView={false}
                onDeactivate={handleDeactivate} 
            />
       ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {filteredShares.map(share => (
                    <ShareCard 
                        key={share.id}
                        share={share}
                        isOwner={share.ownerId === user?.uid}
                        onDeactivate={handleDeactivate}
                    />
                ))}
            </div>
       )}
    </div>
  );
}
