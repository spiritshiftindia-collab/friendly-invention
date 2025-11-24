
"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useBookings } from "@/context/BookingContext";
import type { DashboardFilterState } from "@/app/page";
import type { BookingType, PropertyCategory } from "@/lib/types";
import { useMemo, useState } from "react";
import { Button } from "../ui/button";
import { Filter, ChevronsDown, ChevronsUp } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/tooltip";
import { useIsMobile } from "@/hooks/use-is-mobile";

interface DashboardFiltersProps {
    filters: DashboardFilterState;
    setFilters: React.Dispatch<React.SetStateAction<DashboardFilterState>>;
    onExpandAll: () => void;
    onCollapseAll: () => void;
}

export function DashboardFilters({ filters, setFilters, onExpandAll, onCollapseAll }: DashboardFiltersProps) {
    const { bookings } = useBookings();
    
    const projectNames = useMemo(() => {
        const nameMap = new Map<string, string>();
        bookings.forEach(b => {
            const name = b.projectInfo?.name;
            if (name) {
                const lowerName = name.toLowerCase();
                if (!nameMap.has(lowerName)) {
                    nameMap.set(lowerName, name);
                }
            }
        });
        return Array.from(nameMap.values()).sort();
    }, [bookings]);

    const handleFilterChange = <K extends keyof DashboardFilterState>(key: K, value: DashboardFilterState[K]) => {
        setFilters(prev => ({ ...prev, [key]: value }));
    };

    const currentProjectFilterValue = projectNames.find(p => p.toLowerCase() === filters.project.toLowerCase()) || 'all';

    const renderFilters = () => (
        <div className="p-2 space-y-4">
            <div>
                <p className="text-xs text-muted-foreground px-1 pb-2 font-semibold tracking-wider uppercase">Booking Type</p>
                 <Select
                    value={filters.bookingType}
                    onValueChange={(value: BookingType | 'all') => handleFilterChange('bookingType', value)}
                >
                    <SelectTrigger>
                        <SelectValue placeholder="All Types" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All Types</SelectItem>
                        <SelectItem value="primary">Primary</SelectItem>
                        <SelectItem value="resale">Resale</SelectItem>
                    </SelectContent>
                </Select>
            </div>
             <div>
                <p className="text-xs text-muted-foreground px-1 pb-2 font-semibold tracking-wider uppercase">Property Category</p>
                 <Select
                    value={filters.propertyCategory}
                    onValueChange={(value: PropertyCategory | 'all') => handleFilterChange('propertyCategory', value)}
                >
                    <SelectTrigger>
                        <SelectValue placeholder="All Categories" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All Categories</SelectItem>
                        <SelectItem value="residential">Residential</SelectItem>
                        <SelectItem value="commercial">Commercial</SelectItem>
                        <SelectItem value="industrial">Industrial</SelectItem>
                    </SelectContent>
                </Select>
            </div>
            <div>
                 <p className="text-xs text-muted-foreground px-1 pb-2 font-semibold tracking-wider uppercase">Project</p>
                <Select
                    value={currentProjectFilterValue}
                    onValueChange={(value) => handleFilterChange('project', value)}
                >
                    <SelectTrigger>
                        <SelectValue placeholder="All Projects" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All Projects</SelectItem>
                        {projectNames.map(name => (
                            <SelectItem key={name} value={name}>{name}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
        </div>
    );

    return (
        <div className="flex items-center gap-2">
            <DropdownMenu>
                <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <DropdownMenuTrigger asChild>
                                 <Button variant="outline" size={"icon"}>
                                    <Filter className="h-4 w-4" />
                                     <span className="sr-only">Filters</span>
                                </Button>
                            </DropdownMenuTrigger>
                        </TooltipTrigger>
                        <TooltipContent>
                            <p>More Filters & Actions</p>
                        </TooltipContent>
                    </Tooltip>
                </TooltipProvider>
                <DropdownMenuContent align="end" className="w-64">
                   <div onPointerDown={(e) => e.stopPropagation()}>{renderFilters()}</div>
                   <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={onExpandAll}>
                        <ChevronsDown className="mr-2 h-4 w-4" />
                        <span>Expand All</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={onCollapseAll}>
                        <ChevronsUp className="mr-2 h-4 w-4" />
                        <span>Collapse All</span>
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}
