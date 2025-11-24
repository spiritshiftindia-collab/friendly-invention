

"use client";

import { useState } from "react";
import { format, subDays } from "date-fns";
import { DateRange } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { CalendarIcon, Filter } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useBookings } from "@/context/BookingContext";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Separator } from "@/components/ui/separator";

export interface SubAgentFilterState {
  project: string;
  status: 'all' | 'Released' | 'Pending';
  dateRange: DateRange;
}

interface SubAgentsFiltersProps {
  filters: SubAgentFilterState;
  setFilters: (filters: SubAgentFilterState) => void;
}

const datePresets = [
    { label: "Last 30 days", range: { from: subDays(new Date(), 29), to: new Date() } },
    { label: "Last 90 days", range: { from: subDays(new Date(), 89), to: new Date() } },
    { label: "This Year", range: { from: new Date(new Date().getFullYear(), 0, 1), to: new Date() } },
    { label: "All Time", range: { from: undefined, to: undefined } },
];


export function SubAgentsFilters({ filters, setFilters }: SubAgentsFiltersProps) {
  const { projects } = useBookings();
  const [isOpen, setIsOpen] = useState(false);

  const handleDateChange = (dateRange: DateRange | undefined) => {
    setFilters({ ...filters, dateRange: dateRange || { from: undefined, to: undefined } });
  };
  
  const handleFilterChange = (key: keyof Omit<SubAgentFilterState, 'dateRange'>, value: string) => {
    setFilters({ ...filters, [key]: value });
  };

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">
          <Filter className="mr-2 h-4 w-4" />
          Filters
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-80 p-4" align="end" onPointerDown={(e) => e.stopPropagation()}>
        <div className="space-y-4">
            <div>
              <p className="text-xs font-semibold text-muted-foreground mb-2">DATE RANGE</p>
               <Popover>
                <PopoverTrigger asChild>
                  <Button
                    id="date"
                    variant={"outline"}
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !filters.dateRange.from && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {filters.dateRange?.from ? (
                      filters.dateRange.to ? (
                        <>
                          {format(filters.dateRange.from, "LLL dd, y")} -{" "}
                          {format(filters.dateRange.to, "LLL dd, y")}
                        </>
                      ) : (
                        format(filters.dateRange.from, "LLL dd, y")
                      )
                    ) : (
                      <span>Pick a date range</span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="end">
                   <div className="p-2">
                       {datePresets.map(preset => (
                           <Button key={preset.label} variant="ghost" className="w-full justify-start" onClick={() => { handleDateChange(preset.range); }}>
                               {preset.label}
                           </Button>
                       ))}
                   </div>
                   <Separator />
                  <Calendar
                    initialFocus
                    mode="range"
                    defaultMonth={filters.dateRange?.from}
                    selected={filters.dateRange}
                    onSelect={handleDateChange}
                    numberOfMonths={2}
                  />
                </PopoverContent>
              </Popover>
            </div>
            
            <div>
                <p className="text-xs font-semibold text-muted-foreground mb-2">PROJECT</p>
                <Select value={filters.project} onValueChange={(value) => handleFilterChange('project', value)}>
                    <SelectTrigger><SelectValue/></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All Projects</SelectItem>
                        {projects.map(p => <SelectItem key={p.id} value={p.name}>{p.name}</SelectItem>)}
                    </SelectContent>
                </Select>
            </div>

            <div>
                <p className="text-xs font-semibold text-muted-foreground mb-2">COMMISSION STATUS</p>
                <ToggleGroup type="single" value={filters.status} onValueChange={(value) => value && handleFilterChange('status', value)} className="w-full grid grid-cols-3">
                    <ToggleGroupItem value="all">All</ToggleGroupItem>
                    <ToggleGroupItem value="Pending">Pending</ToggleGroupItem>
                    <ToggleGroupItem value="Released">Released</ToggleGroupItem>
                </ToggleGroup>
            </div>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
