
'use client';

import { useState, useMemo, useCallback } from "react";

interface SortConfig<T> {
  key: keyof T | string;
  direction: 'asc' | 'desc';
}

/**
 * A custom hook to manage sorting for an array of data.
 * @param data The array of data to be sorted.
 * @param initialConfig The initial sort configuration.
 * @returns An object containing the sorted data and a function to request a new sort.
 */
export function useSortableData<T>(
  data: T[],
  initialConfig: SortConfig<T> | null = null
) {
  const [sortConfig, setSortConfig] = useState<SortConfig<T> | null>(initialConfig);

  const sortedData = useMemo(() => {
    if (!sortConfig) {
      return [...data];
    }

    return [...data].sort((a, b) => {
      const getNestedValue = (obj: any, path: string) => path.split('.').reduce((o, i) => o?.[i], obj);
      
      let aVal = getNestedValue(a, sortConfig.key as string);
      let bVal = getNestedValue(b, sortConfig.key as string);

      // Handle date sorting
      if (typeof aVal === 'string' && new Date(aVal).toString() !== 'Invalid Date' &&
          typeof bVal === 'string' && new Date(bVal).toString() !== 'Invalid Date') {
        aVal = new Date(aVal).getTime();
        bVal = new Date(bVal).getTime();
      }

      if (aVal === null || aVal === undefined) return 1;
      if (bVal === null || bVal === undefined) return -1;
      
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return sortConfig.direction === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      
      if (Number(aVal) < Number(bVal)) return sortConfig.direction === 'asc' ? -1 : 1;
      if (Number(aVal) > Number(bVal)) return sortConfig.direction === 'asc' ? 1 : -1;
      
      return 0;
    });
  }, [data, sortConfig]);

  const requestSort = useCallback((key: keyof T | string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (
      sortConfig &&
      sortConfig.key === key &&
      sortConfig.direction === 'asc'
    ) {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  }, [sortConfig]);

  return { sortedData, requestSort };
}
