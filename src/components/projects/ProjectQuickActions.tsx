
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Settings, FileDown, MoreVertical, UploadCloud } from "lucide-react";
import type { Project } from "@/lib/types";
import { ProjectSettingsSheet } from "@/components/admin/ProjectSettingsSheet";
import { useToast } from "@/hooks/use-toast";
import { ProjectUpdateUploader } from "../dashboard/ProjectUpdateUploader";

interface ProjectQuickActionsProps {
  project: Project;
}

export function ProjectQuickActions({ project }: ProjectQuickActionsProps) {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isUploaderOpen, setIsUploaderOpen] = useState(false);
  const { toast } = useToast();

  const handleExport = () => {
      toast({ title: "Coming Soon!", description: "Export functionality is under development." });
  };

  return (
    <>
      <div className="flex gap-2">
        <Button variant="outline" onClick={() => setIsUploaderOpen(true)}>
          <UploadCloud className="mr-2 h-4 w-4" />
          Upload Update
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon">
              <MoreVertical className="h-4 w-4" />
              <span className="sr-only">More actions</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
             <DropdownMenuItem onClick={() => setIsSettingsOpen(true)}>
              <Settings className="mr-2 h-4 w-4" />
              Edit Rules
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleExport}>
              <FileDown className="mr-2 h-4 w-4" />
              Export Full Report
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <ProjectSettingsSheet
        isOpen={isSettingsOpen}
        onOpenChange={setIsSettingsOpen}
        project={project}
      />
      <ProjectUpdateUploader 
        isOpen={isUploaderOpen}
        onOpenChange={setIsUploaderOpen}
        projectName={project.name}
      />
    </>
  );
}
