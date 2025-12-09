

'use client';

import { useMemo, useState } from 'react';
import { useBookings } from '@/context/BookingContext';
import type { Project, AgentPerformanceData } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { UploadCloud, Settings, ExternalLink, Trash2, MoreHorizontal, Loader2, Merge, Edit } from 'lucide-react';
import { ProjectUpdateUploader } from '../dashboard/ProjectUpdateUploader';
import { ProjectSettingsSheet } from './ProjectSettingsSheet';
import Link from 'next/link';
import { useIsMobile } from '@/hooks/use-is-mobile';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '../ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '../ui/dropdown-menu';
import { MergeProjectsSheet } from './MergeProjectsSheet';

const formatCurrency = (value: number) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const normalizeName = (name: string): string => {
    return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

const ProjectCard = ({ project, onSettingsClick, onUploadClick, onDeleteClick, onEditClick }: { project: AgentPerformanceData, onSettingsClick: (project: Project) => void, onUploadClick: (projectName: string) => void, onDeleteClick: (project: AgentPerformanceData) => void, onEditClick: (projects: Project[]) => void }) => {
    const totalPotential = project.netCommission;

    return (
        <Card>
            <CardHeader className="pb-4">
                 <div className="flex justify-between items-start">
                    <CardTitle className="text-base">{project.name}</CardTitle>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-6 w-6"><MoreHorizontal /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                             <DropdownMenuItem onClick={() => onEditClick([project] as Project[])}>
                                <Edit className="mr-2 h-4 w-4" /> Rename Project
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => onSettingsClick(project as any)}>
                                <Settings className="mr-2 h-4 w-4" /> Rules & Settings
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => onUploadClick(project.name)}>
                                <UploadCloud className="mr-2 h-4 w-4" /> Upload Update
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                             <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => onDeleteClick(project)}>
                                <Trash2 className="mr-2 h-4 w-4" /> Delete Project
                             </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                 </div>
                <CardDescription>{project.totalBookings} Booking{project.totalBookings !== 1 && 's'}</CardDescription>
            </CardHeader>
            <CardContent className="text-sm space-y-2">
                <div className="flex justify-between">
                    <span className="text-muted-foreground">Sales Value</span>
                    <span className="font-semibold">{formatCurrency(project.totalSalesValue)}</span>
                </div>
                 <div className="flex justify-between">
                    <span className="text-muted-foreground">Gross Commission</span>
                    <span className="font-semibold">{formatCurrency(totalPotential)}</span>
                </div>
            </CardContent>
            <CardFooter className="flex flex-col gap-2 p-2">
                <Button asChild variant="secondary" size="sm" className="w-full">
                    <Link href={`/projects/${project.id}`}>
                        <ExternalLink className="mr-2 h-3 w-3" /> View Dashboard
                    </Link>
                </Button>
            </CardFooter>
        </Card>
    );
};

const ProjectsTable = ({ projectsData, onSettingsClick, onUploadClick, onDeleteClick, onEditClick }: { projectsData: AgentPerformanceData[], onSettingsClick: (project: Project) => void, onUploadClick: (projectName: string) => void, onDeleteClick: (project: AgentPerformanceData) => void, onEditClick: (projects: Project[]) => void }) => (
    <div className="rounded-md border">
        <Table>
            <TableHeader>
                <TableRow>
                <TableHead>Project Name</TableHead>
                <TableHead>Bookings</TableHead>
                <TableHead>Sales Value</TableHead>
                <TableHead>Total Net Commission</TableHead>
                <TableHead className="text-right">Actions</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {projectsData.map((project) => {
                    const totalPotential = project.netCommission;
                    return (
                        <TableRow key={project.id}>
                            <TableCell className="font-medium">{project.name}</TableCell>
                            <TableCell>{project.totalBookings}</TableCell>
                            <TableCell>{formatCurrency(project.totalSalesValue)}</TableCell>
                            <TableCell className="font-semibold">{formatCurrency(totalPotential)}</TableCell>
                            <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                                <Button asChild variant="secondary" size="sm">
                                    <Link href={`/projects/${project.id}`}>
                                        <ExternalLink className="mr-2 h-3 w-3" /> View
                                    </Link>
                                </Button>
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="icon" className="h-8 w-8"><MoreHorizontal /></Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent>
                                        <DropdownMenuItem onClick={() => onEditClick([project] as Project[])}>
                                            <Edit className="mr-2 h-4 w-4" /> Rename Project
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => onSettingsClick(project as any)}>
                                            <Settings className="mr-2 h-4 w-4" /> Rules & Settings
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => onUploadClick(project.name)}>
                                            <UploadCloud className="mr-2 h-4 w-4" /> Upload Update
                                        </DropdownMenuItem>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => onDeleteClick(project)}>
                                            <Trash2 className="mr-2 h-4 w-4" /> Delete Project
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>
                            </TableCell>
                        </TableRow>
                    )
                })}
            </TableBody>
        </Table>
    </div>
);


export function ProjectsTab() {
  const { projects, deleteProject, useAgentPerformanceData } = useBookings();
  const allPerformanceData = useAgentPerformanceData();
  const projectPerformanceData = allPerformanceData.filter(d => d.isProject);

  const { toast } = useToast();
  const isMobile = useIsMobile();
  
  const [uploaderState, setUploaderState] = useState<{ isOpen: boolean; projectName: string | null }>({ isOpen: false, projectName: null });
  const [settingsSheetState, setSettingsSheetState] = useState<{ isOpen: boolean; project: Project | null }>({ isOpen: false, project: null });
  const [projectToDelete, setProjectToDelete] = useState<AgentPerformanceData | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [mergeSheetState, setMergeSheetState] = useState<{ isOpen: boolean, projects: Project[] }>({ isOpen: false, projects: [] });

  const potentialDuplicates = useMemo(() => {
    const nameGroups = new Map<string, Project[]>();
    projects.forEach(p => {
        const normalized = normalizeName(p.name).substring(0, 8); // Group by first 8 normalized chars
        if (!nameGroups.has(normalized)) {
            nameGroups.set(normalized, []);
        }
        nameGroups.get(normalized)!.push(p);
    });
    return Array.from(nameGroups.values()).filter(group => group.length > 1);
  }, [projects]);

  const handleUploadClick = (projectName: string) => {
    setUploaderState({ isOpen: true, projectName });
  };
  
  const handleSettingsClick = (project: Project) => {
    const fullProjectData = projects.find(p => p.id === project.id);
    setSettingsSheetState({ isOpen: true, project: fullProjectData || null });
  };
  
  const handleEditClick = (projectsToEdit: Project[]) => {
      setMergeSheetState({ isOpen: true, projects: projectsToEdit });
  };

  const handleDeleteClick = (project: AgentPerformanceData) => {
    setProjectToDelete(project);
  }

  const handleConfirmDelete = async () => {
    if (!projectToDelete) return;
    setIsDeleting(true);
    try {
        await deleteProject(projectToDelete.id);
        toast({ title: "Project Deleted", description: `'${projectToDelete.name}' has been successfully deleted.`});
    } catch(err) {
        const message = err instanceof Error ? err.message : "An unknown error occurred.";
        toast({ title: "Deletion Failed", description: message, variant: "destructive"});
    } finally {
        setIsDeleting(false);
        setProjectToDelete(null);
    }
  }
  
  if (isMobile === undefined) {
    return null; 
  }

  return (
    <>
    <Card>
      <CardHeader className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
            <CardTitle>Projects Overview</CardTitle>
            <CardDescription>Track the health and progress of all your projects.</CardDescription>
        </div>
         {potentialDuplicates.length > 0 && (
            <Button variant="outline" onClick={() => setMergeSheetState({ isOpen: true, projects: potentialDuplicates.flat() })}>
                <Merge className="mr-2 h-4 w-4"/> Manage Duplicates ({potentialDuplicates.length})
            </Button>
        )}
      </CardHeader>
      <CardContent>
        {isMobile ? (
             <div className="space-y-4">
                {projectPerformanceData.map(project => (
                    <ProjectCard 
                        key={project.id}
                        project={project}
                        onSettingsClick={handleSettingsClick}
                        onUploadClick={handleUploadClick}
                        onDeleteClick={handleDeleteClick}
                        onEditClick={handleEditClick}
                    />
                ))}
            </div>
        ) : (
            <ProjectsTable 
                projectsData={projectPerformanceData} 
                onSettingsClick={handleSettingsClick}
                onUploadClick={handleUploadClick}
                onDeleteClick={handleDeleteClick}
                onEditClick={handleEditClick}
            />
        )}
      </CardContent>
    </Card>

    <ProjectUpdateUploader 
        isOpen={uploaderState.isOpen}
        onOpenChange={(isOpen) => setUploaderState({ isOpen, projectName: isOpen ? uploaderState.projectName : null })}
        projectName={uploaderState.projectName}
      />
    <ProjectSettingsSheet
        isOpen={settingsSheetState.isOpen}
        onOpenChange={(isOpen) => setSettingsSheetState({ isOpen, project: isOpen ? settingsSheetState.project : null })}
        project={settingsSheetState.project}
    />
     <MergeProjectsSheet 
        isOpen={mergeSheetState.isOpen}
        onOpenChange={(open) => setMergeSheetState(prev => ({...prev, isOpen: open}))}
        projects={mergeSheetState.projects}
    />
    <AlertDialog open={!!projectToDelete} onOpenChange={(open) => !open && setProjectToDelete(null)}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                     {projectToDelete && projectToDelete.totalBookings > 0 ? (
                        <span>
                            This project has <strong>{projectToDelete.totalBookings} active booking(s)</strong>. Deleting the project will NOT delete these bookings, but it may make them harder to manage.
                        </span>
                    ) : (
                        "This will permanently delete the project. This action cannot be undone."
                    )}
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleConfirmDelete} disabled={isDeleting} className="bg-destructive hover:bg-destructive/90">
                    {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Yes, delete project
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
