
'use client';

import { ProjectsTab } from '@/components/admin/ProjectsTab';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Users, Building, Briefcase, UserSearch } from 'lucide-react';
import { AgentManagementTab } from '@/components/admin/AgentManagementTab';
import { BuyersTab } from '@/components/admin/BuyersTab';

export default function AdminPage() {
  return (
    <div className="space-y-6">
      <div className="mb-2">
        <h1 className="text-2xl font-bold font-headline text-foreground">Admin Panel</h1>
        <p className="text-sm text-muted-foreground">Manage all projects, agents, and buyers from this central hub.</p>
      </div>
      <Tabs defaultValue="projects" className="w-full">
        <TabsList className="grid w-full grid-cols-1 sm:grid-cols-3 h-auto">
          <TabsTrigger value="projects" className="py-2 sm:py-1.5 whitespace-normal">
            <Building className="mr-2 h-4 w-4 flex-shrink-0" /> Projects
          </TabsTrigger>
           <TabsTrigger value="buyers" className="py-2 sm:py-1.5 whitespace-normal">
            <UserSearch className="mr-2 h-4 w-4 flex-shrink-0" /> Buyers
          </TabsTrigger>
          <TabsTrigger value="agent-management" className="py-2 sm:py-1.5 whitespace-normal">
            <Users className="mr-2 h-4 w-4 flex-shrink-0" /> Agent Management
          </TabsTrigger>
        </TabsList>
        <TabsContent value="projects" className="mt-6">
          <ProjectsTab />
        </TabsContent>
         <TabsContent value="buyers" className="mt-6">
          <BuyersTab />
        </TabsContent>
        <TabsContent value="agent-management" className="mt-6">
            <AgentManagementTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
