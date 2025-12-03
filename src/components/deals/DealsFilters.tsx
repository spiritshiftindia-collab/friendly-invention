
'use client';

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Filter } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { PropertyCategory } from "@/lib/types";

export interface DealFiltersState {
    searchTerm: string;
    budget: { min?: number; max?: number };
    size: { min?: number; max?: number };
    propertyCategory: PropertyCategory | 'all';
    bhk: number[];
    location: string;
}

interface DealsFiltersProps {
    filters: DealFiltersState;
    setFilters: React.Dispatch<React.SetStateAction<DealFiltersState>>;
}

export function DealsFilters({ filters, setFilters }: DealsFiltersProps) {
    const [isOpen, setIsOpen] = useState(false);

    const handleFilterChange = <K extends keyof DealFiltersState>(key: K, value: DealFiltersState[K]) => {
        setFilters(prev => ({ ...prev, [key]: value }));
    };

    const handleBhkChange = (newBhks: string[]) => {
        handleFilterChange('bhk', newBhks.map(Number));
    };
    
    return (
        <Popover open={isOpen} onOpenChange={setIsOpen}>
            <PopoverTrigger asChild>
                <Button variant="outline">
                    <Filter className="mr-2 h-4 w-4" /> Filters
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80 p-4" align="end" onPointerDown={(e) => e.stopPropagation()}>
                <div className="space-y-6">
                    <div>
                        <p className="text-sm font-semibold mb-2">Location</p>
                        <Input
                            placeholder="City, State, or Area"
                            value={filters.location}
                            onChange={(e) => handleFilterChange('location', e.target.value)}
                        />
                    </div>
                    <div>
                        <p className="text-sm font-semibold mb-2">Budget (in Lakhs)</p>
                        <div className="flex gap-2">
                             <Input 
                                type="number" 
                                placeholder="Min" 
                                value={filters.budget.min ? filters.budget.min / 100000 : ''}
                                onChange={(e) => handleFilterChange('budget', {...filters.budget, min: e.target.value ? Number(e.target.value) * 100000 : undefined})}
                             />
                             <Input 
                                type="number" 
                                placeholder="Max"
                                value={filters.budget.max ? filters.budget.max / 100000 : ''}
                                onChange={(e) => handleFilterChange('budget', {...filters.budget, max: e.target.value ? Number(e.target.value) * 100000 : undefined})}
                             />
                        </div>
                    </div>
                     <div>
                        <p className="text-sm font-semibold mb-2">Size (sq.ft.)</p>
                        <div className="flex gap-2">
                             <Input 
                                type="number" 
                                placeholder="Min" 
                                value={filters.size.min || ''}
                                onChange={(e) => handleFilterChange('size', {...filters.size, min: e.target.value ? Number(e.target.value) : undefined})}
                            />
                             <Input 
                                type="number" 
                                placeholder="Max"
                                value={filters.size.max || ''}
                                onChange={(e) => handleFilterChange('size', {...filters.size, max: e.target.value ? Number(e.target.value) : undefined})}
                            />
                        </div>
                    </div>
                    <div>
                         <p className="text-sm font-semibold mb-2">Property Category</p>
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
                        <p className="text-sm font-semibold mb-2">BHK Configuration</p>
                        <ToggleGroup type="multiple" value={filters.bhk.map(String)} onValueChange={handleBhkChange} className="flex-wrap justify-start">
                            <ToggleGroupItem value="1">1</ToggleGroupItem>
                            <ToggleGroupItem value="2">2</ToggleGroupItem>
                            <ToggleGroupItem value="3">3</ToggleGroupItem>
                            <ToggleGroupItem value="4">4</ToggleGroupItem>
                            <ToggleGroupItem value="5">5+</ToggleGroupItem>
                        </ToggleGroup>
                    </div>
                </div>
            </PopoverContent>
        </Popover>
    );
}
