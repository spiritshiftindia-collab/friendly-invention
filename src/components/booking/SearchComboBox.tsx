
"use client";

import React, { useState, useEffect, useMemo } from 'react';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import { Check, ChevronsUpDown, PlusCircle } from "lucide-react";
import type { UseFormReturn } from 'react-hook-form';

interface SearchItem {
  id: string;
  name?: string;
  fullName?: string;
}

interface SearchComboBoxProps {
  items: SearchItem[];
  onSelect: (item: SearchItem) => void;
  onCreateNew?: (newItemName: string) => void;
  placeholder: string;
  label: string;
  form: UseFormReturn<any>;
  name: string;
}

export function SearchComboBox({ items, onSelect, onCreateNew, placeholder, label, form, name }: SearchComboBoxProps) {
    const [open, setOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const { getValues } = form;
    const fieldValue = getValues(name);

    useEffect(() => {
        if (!open) {
            setSearchTerm(fieldValue || "");
        }
    }, [fieldValue, open]);

    const filteredItems = useMemo(() => {
        if (!searchTerm) return items;
        const lowercasedSearchTerm = searchTerm.toLowerCase();
        return items.filter(item => {
            const name = item.name || item.fullName;
            return name && name.toLowerCase().includes(lowercasedSearchTerm);
        });
    }, [items, searchTerm]);

    const showCreateOption = onCreateNew && searchTerm && !filteredItems.some(item => (item.name || item.fullName)?.toLowerCase() === searchTerm.toLowerCase());

    return (
        <FormField
            control={form.control}
            name={name}
            render={({ field }) => (
                <FormItem>
                    <FormLabel>{label}</FormLabel>
                    <Popover open={open} onOpenChange={setOpen}>
                        <PopoverTrigger asChild>
                            <FormControl>
                                <Button
                                    variant="outline"
                                    role="combobox"
                                    className={cn("w-full justify-between", !field.value && "text-muted-foreground")}
                                >
                                    {field.value || placeholder}
                                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                </Button>
                            </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                            <Command shouldFilter={false}>
                                <CommandInput
                                    placeholder="Search..."
                                    value={searchTerm}
                                    onValueChange={setSearchTerm}
                                />
                                <CommandList>
                                    <CommandEmpty>
                                        {!showCreateOption && "No results found."}
                                    </CommandEmpty>
                                    <CommandGroup>
                                        {showCreateOption && (
                                            <CommandItem
                                                onSelect={() => {
                                                    onCreateNew(searchTerm);
                                                    setOpen(false);
                                                }}
                                            >
                                                <PlusCircle className="mr-2 h-4 w-4" />
                                                Create "{searchTerm}"
                                            </CommandItem>
                                        )}
                                        {filteredItems.map((item) => {
                                            const displayName = item.name || item.fullName || '';
                                            return (
                                            <CommandItem
                                                value={displayName}
                                                key={item.id}
                                                onSelect={() => {
                                                    onSelect(item);
                                                    setOpen(false);
                                                }}
                                            >
                                                <Check className={cn("mr-2 h-4 w-4", displayName === field.value ? "opacity-100" : "opacity-0")} />
                                                {displayName}
                                            </CommandItem>
                                        )})}
                                    </CommandGroup>
                                </CommandList>
                            </Command>
                        </PopoverContent>
                    </Popover>
                    <FormMessage />
                </FormItem>
            )}
        />
    );
};
