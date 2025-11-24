

'use client';

import React, { useMemo, useState } from 'react';
import { useBookings } from '@/context/BookingContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { MoreHorizontal, Edit, Trash2, Loader2, UserX, PlusCircle, ExternalLink } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useToast } from '@/hooks/use-toast';
import { AddAgentSheet } from './AddAgentSheet';
import type { Agent, AgentPerformanceData } from "@/lib/types";
import { useIsMobile } from '@/hooks/use-is-mobile';
import Link from 'next/link';

const DesktopView = ({ data, onEdit, onDelete }: { data: AgentPerformanceData[], onEdit: (agent: Agent) => void, onDelete: (agent: AgentPerformanceData) => void }) => {
  return (
    <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Agent Name</TableHead>
              <TableHead>Total Bookings</TableHead>
              <TableHead>Agent ID</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.length > 0 ? data.map((agent) => (
              <TableRow key={agent.id}>
                <TableCell className="font-medium">{agent.name}</TableCell>
                <TableCell>{agent.totalBookings}</TableCell>
                <TableCell className="font-mono text-xs">{agent.id}</TableCell>
                <TableCell className="text-right flex items-center justify-end gap-1">
                   <Button asChild variant="outline" size="sm">
                       <Link href={`/sub-agents/dashboard/${agent.id}`}>
                            View Dashboard
                        </Link>
                    </Button>
                   <DropdownMenu>
                     <DropdownMenuTrigger asChild>
                       <Button variant="ghost" size="icon" className="h-8 w-8">
                         <MoreHorizontal className="h-4 w-4" />
                       </Button>
                     </DropdownMenuTrigger>
                     <DropdownMenuContent>
                       <DropdownMenuItem onClick={() => onEdit(agent as Agent)}>
                         <Edit className="mr-2 h-4 w-4" /> Edit
                       </DropdownMenuItem>
                       <DropdownMenuItem onClick={() => onDelete(agent)} className="text-destructive focus:text-destructive">
                         <Trash2 className="mr-2 h-4 w-4" /> Delete Agent
                       </DropdownMenuItem>
                     </DropdownMenuContent>
                   </DropdownMenu>
                </TableCell>
              </TableRow>
            )) : (
              <TableRow>
                <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                   <UserX className="mx-auto h-8 w-8 mb-2"/>
                   No sub-agents found. Add them via the 'Add Agent' button.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
  )
}

const MobileView = ({ data, onEdit, onDelete }: { data: AgentPerformanceData[], onEdit: (agent: Agent) => void, onDelete: (agent: AgentPerformanceData) => void }) => {
    return (
        <div className="space-y-4">
            {data.length > 0 ? data.map(item => (
                <Card key={item.id}>
                    <CardHeader className="pb-4">
                        <CardTitle className="text-base">{item.name}</CardTitle>
                        <CardDescription>{item.totalBookings} Booking(s)</CardDescription>
                    </CardHeader>
                    <CardFooter className="flex flex-col gap-2 p-2 bg-muted/50">
                        <Button asChild variant="secondary" size="sm" className="w-full">
                            <Link href={`/sub-agents/dashboard/${item.id}`}>
                                Dashboard <ExternalLink className="ml-2 h-3 w-3"/>
                            </Link>
                        </Button>
                        <div className="flex gap-2 w-full">
                            <Button variant="outline" size="sm" className="flex-1" onClick={() => onEdit(item as Agent)}>
                                <Edit className="mr-2 h-4 w-4"/> Edit
                            </Button>
                            <Button variant="destructive" size="sm" className="flex-1" onClick={() => onDelete(item)}>
                                <Trash2 className="mr-2 h-4 w-4"/> Delete
                            </Button>
                        </div>
                    </CardFooter>
                </Card>
            )) : (
                 <div className="text-center p-10 text-muted-foreground">
                   <UserX className="mx-auto h-8 w-8 mb-2"/>
                   No sub-agents found.
                </div>
            )}
        </div>
    )
}

export function AgentManagementTab() {
  const { deleteAgent, useAgentPerformanceData } = useBookings();
  const allPerformanceData = useAgentPerformanceData();
  const subAgentData = allPerformanceData.filter(d => !d.isSuperAgent && !d.isProject);
  
  const { toast } = useToast();
  const isMobile = useIsMobile();

  const [agentToDelete, setAgentToDelete] = useState<AgentPerformanceData | null>(null);
  const [agentToEdit, setAgentToEdit] = useState<Agent | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  
  const handleOpenSheet = (agent?: Agent) => {
    setAgentToEdit(agent || null);
    setIsSheetOpen(true);
  }
  
  const handleConfirmDelete = async () => {
    if (!agentToDelete) return;
    setIsDeleting(true);
    try {
      await deleteAgent(agentToDelete.id);
      toast({ title: "Agent Deleted", description: `"${agentToDelete.name}" has been removed.` });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
      toast({ title: "Deletion Failed", description: errorMessage, variant: "destructive" });
    } finally {
      setIsDeleting(false);
      setAgentToDelete(null);
    }
  };
  
  if (isMobile === undefined) {
    return <div className="flex justify-center items-center p-10"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
                <CardTitle>Agent Management</CardTitle>
                <CardDescription>View, add, or delete agent profiles from your database.</CardDescription>
            </div>
            <Button onClick={() => handleOpenSheet()} className="flex-shrink-0 self-end sm:self-auto">
                <PlusCircle className="mr-2 h-4 w-4" /> Add Agent
            </Button>
        </CardHeader>
        <CardContent>
            {isMobile ? 
                <MobileView data={subAgentData} onEdit={handleOpenSheet} onDelete={setAgentToDelete} /> :
                <DesktopView data={subAgentData} onEdit={handleOpenSheet} onDelete={setAgentToDelete} />
            }
        </CardContent>
      </Card>

       <AlertDialog open={!!agentToDelete} onOpenChange={(open) => !open && setAgentToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the agent profile for "{agentToDelete?.name}". Any references to this agent in past bookings will remain, but they will be marked as deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmDelete} disabled={isDeleting} className="bg-destructive hover:bg-destructive/90 text-destructive-foreground">
              {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Yes, delete agent
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AddAgentSheet 
        isOpen={isSheetOpen}
        onOpenChange={setIsSheetOpen}
        agentToEdit={agentToEdit || undefined}
      />
    </>
  );
}
