
"use client";

import * as React from "react";
import { format, parse, isValid } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface SearchableDatePickerProps {
  date: Date | undefined | null;
  setDate: (date: Date | undefined) => void;
  disabled?: (date: Date) => boolean;
}

const PARSE_FORMATS = [
    'dd MMM yyyy', 'dd MMMM yyyy',
    'dd/MM/yyyy', 'dd-MM-yyyy', 'dd.MM.yyyy',
    'MM/dd/yyyy', 'MM-dd-yyyy',
    'dd/MM/yy', 'dd-MM-yy',
    'yyyy-MM-dd', 'd MMM yyyy', 'd M y'
];

export function SearchableDatePicker({ date, setDate, disabled }: SearchableDatePickerProps) {
  const [inputValue, setInputValue] = React.useState<string>("");
  const [isPopoverOpen, setIsPopoverOpen] = React.useState(false);

  React.useEffect(() => {
    setInputValue(date ? format(date, "dd MMM yyyy") : "");
  }, [date]);
  
  const parseDate = (value: string): Date | null => {
    if (!value) return null;
    for (const formatStr of PARSE_FORMATS) {
        try {
            const parsed = parse(value, formatStr, new Date());
            if (isValid(parsed) && parsed.getFullYear() > 1000) {
                return parsed;
            }
        } catch(e) {
            // Ignore parsing errors and try next format
        }
    }
    return null;
  }
  
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
  };
  
  const handleInputBlur = () => {
    const parsedDate = parseDate(inputValue);
    if (parsedDate) {
        setDate(parsedDate);
        setInputValue(format(parsedDate, "dd MMM yyyy"));
    } else if (inputValue === '') {
        setDate(undefined);
    } else {
       setInputValue(date ? format(date, "dd MMM yyyy") : "");
    }
  };
  
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleInputBlur();
      e.preventDefault();
      setIsPopoverOpen(false);
    }
  };

  const handleDateSelect = (selectedDate: Date | undefined) => {
    if (selectedDate && (!disabled || !disabled(selectedDate))) {
      setDate(selectedDate);
      setInputValue(format(selectedDate, "dd MMM yyyy"));
    }
    setIsPopoverOpen(false);
  };
  
  return (
    <Popover open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
        <PopoverTrigger asChild>
            <div className="relative w-full">
            <Input
                type="text"
                placeholder="e.g., 17 Jul 2025"
                value={inputValue}
                onChange={handleInputChange}
                onBlur={handleInputBlur}
                onKeyDown={handleKeyDown}
                className="pr-10"
            />
            <Button
                type="button"
                variant={"ghost"}
                size="icon"
                className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 text-muted-foreground hover:text-foreground"
                onClick={() => setIsPopoverOpen(true)}
            >
                <CalendarIcon className="h-4 w-4" />
                <span className="sr-only">Open calendar</span>
            </Button>
            </div>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0">
          <Calendar
            mode="single"
            selected={date || undefined}
            onSelect={handleDateSelect}
            defaultMonth={date || undefined}
            disabled={disabled}
            initialFocus
            captionLayout="dropdown-buttons"
            fromYear={1960}
            toYear={new Date().getFullYear() + 10}
          />
        </PopoverContent>
    </Popover>
  );
}
