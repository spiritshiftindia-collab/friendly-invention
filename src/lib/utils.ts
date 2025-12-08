

import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { isBefore, startOfDay, isValid, parse } from "date-fns"
import type { Booking, Deal } from "@/lib/types"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Safely formats a date-like input into a readable string.
 * Handles undefined, null, invalid date strings, and Date objects.
 * @param input The date to format.
 * @returns A formatted string like '29 Jul 2024' or '-' as a fallback.
 */
export const formatDate = (input: any): string => {
  if (!input) return '-';
  // Attempt to create a Date object. Handles Date objects, timestamps, and strings.
  const date = new Date(input);
  // Check if the created date is valid.
  if (isNaN(date.getTime())) {
    // console.warn(`Invalid date value received by formatDate:`, input);
    return '-';
  }
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};


/**
 * Wraps a Promise with a timeout.
 * @param promise The promise to wrap.
 * @param ms The timeout in milliseconds.
 * @param errorMessage The error message to throw on timeout.
 * @returns A new Promise that will resolve/reject with the original promise, or reject on timeout.
 */
export function withTimeout<T>(promise: Promise<T>, ms: number, errorMessage: string = 'Operation timed out'): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      reject(new Error(errorMessage));
    }, ms);

    promise.then(
      (res) => {
        clearTimeout(timeoutId);
        resolve(res);
      },
      (err) => {
        clearTimeout(timeoutId);
        reject(err);
      }
    );
  });
}

/**
 * Safely parses a string into a Date object, handling common formats with a priority for Indian (dd/mm/yyyy) formats.
 * @param dateStr The date string to parse.
 * @returns A Date object or null if parsing fails.
 */
export function safeParseDate(dateStr: string | undefined | null): Date | null {
  if (!dateStr || typeof dateStr !== 'string' || dateStr.trim() === '') {
    return null;
  }
  
  // Clean the date string to handle different separators consistently
  const cleanedDateStr = dateStr.replace(/[.\/-]/g, '/');

  // List of formats to try, prioritizing day-first formats.
  const formatsToTry: [string, RegExp][] = [
    // Indian formats (dd/mm/yyyy)
    ['d/M/yy', /^\d{1,2}\/\d{1,2}\/\d{2}$/],
    ['dd/MM/yyyy', /^\d{2}\/\d{2}\/\d{4}$/],
    ['d/M/yyyy', /^\d{1,2}\/\d{1,2}\/\d{4}$/],
    
    // Formats with month names
    ['dd MMM yyyy', /^\d{1,2}\s[a-zA-Z]{3}\s\d{4}$/i],
    ['d MMM yyyy', /^\d{1,2}\s[a-zA-Z]{3,}\s\d{4}$/i],

    // ISO format
    ['yyyy/MM/dd', /^\d{4}\/\d{2}\/\d{2}$/],

    // US format (as a last resort for slash-based dates)
    ['M/d/yy', /^\d{1,2}\/\d{1,2}\/\d{2}$/],
    ['MM/dd/yyyy', /^\d{2}\/\d{2}\/\d{4}$/],
    ['M/d/yyyy', /^\d{1,2}\/\d{1,2}\/\d{4}$/],
  ];

  for (const [fmt, regex] of formatsToTry) {
    if (regex.test(cleanedDateStr)) {
      const parsedDate = parse(cleanedDateStr, fmt.replace(/-/g, '/'), new Date());
      if (isValid(parsedDate)) {
        // Handle two-digit year ambiguity (e.g., '24' should be 2024, not 1924)
        if (parsedDate.getFullYear() < 2000 && cleanedDateStr.match(/\d{2}$/)) {
            parsedDate.setFullYear(parsedDate.getFullYear() + 100);
        }
        return parsedDate;
      }
    }
  }

  // Final fallback for ISO strings (e.g., from new Date().toISOString()) or other native formats
  const d = new Date(dateStr);
  if (isValid(d)) {
    return d;
  }
  
  return null;
}

export function toTitleCase(str: string): string {
  if (!str) return "";
  return str.replace(
    /\w\S*/g,
    (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()
  );
}


export const getBookingStatus = (booking: Booking, now: Date): 'completed' | 'overdue' | 'pending' => {
  const totalTasks = booking.milestones.length;
  if (totalTasks === 0) return 'pending';

  const completedTasks = booking.milestones.filter(m => m.completed).length;
  if (totalTasks === completedTasks) return 'completed';

  const today = startOfDay(now);
  const isOverdue = booking.milestones.some(m => !m.completed && m.date && isBefore(startOfDay(new Date(m.date)), today));
  if (isOverdue) return 'overdue';

  return 'pending';
};

export const parseArea = (areaInput: string | number | undefined | null): number => {
    if (areaInput === undefined || areaInput === null) return 0;
    
    if (typeof areaInput === 'number') {
        return areaInput;
    }
    
    if (typeof areaInput === 'string') {
        const cleanedString = areaInput.replace(/,/g, '').trim();
        const match = cleanedString.match(/^[\d.]+/);
        return match ? parseFloat(match[0]) : 0;
    }

    return 0;
};

export function numberToWordsInr(num: number | null | undefined): string {
    if (num === null || num === undefined) return '';

    const a = [
        '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
        'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'
    ];
    const b = [
        '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'
    ];
    
    const inWords = (n: number): string => {
        if (n < 20) return a[n];
        let digit = n % 10;
        return `${b[Math.floor(n / 10)]} ${a[digit]}`.trim();
    }
    
    const toIndianWords = (n: number): string => {
        let str = n.toString();
        if (n > 9999999) {
            str = str.slice(0, -7);
            return `${toIndianWords(Number(str))} Crore ${toIndianWords(n % 10000000)}`.trim();
        }
        if (n > 99999) {
            str = str.slice(0, -5);
            return `${toIndianWords(Number(str))} Lakh ${toIndianWords(n % 100000)}`.trim();
        }
        if (n > 999) {
            str = str.slice(0, -3);
            return `${inWords(Number(str))} Thousand ${inWords(n % 1000)}`.trim();
        }
        if (n > 99) {
            str = str.slice(0, -2);
            return `${inWords(Number(str))} Hundred ${inWords(n % 100)}`.trim();
        }
        return inWords(n);
    }

    const result = toIndianWords(Math.floor(num));
    return `Rupees ${result} Only`;
}


export const generateShareTokenForBooking = async (bookingId: string): Promise<string> => {
    // In a real app, this would be a server call to generate and store a secure token.
    // For this prototype, we'll just generate a random string.
    const token = Math.random().toString(36).substring(2);
    console.log(`Generated token for booking ${bookingId}: ${token}`);
    // Here you would also call a function like `updateBooking(bookingId, { shareToken: token })`
    return token;
};

/**
 * Recursively scans an object or array and replaces `undefined` values with `null`.
 * This is crucial for preparing data to be sent to Firestore, which does not support `undefined`.
 * @param data The data to sanitize.
 * @returns A deep copy of the data with all `undefined` values replaced by `null`.
 */
export function sanitizeForFirestore<T>(data: T): T {
    if (data === undefined) {
        return null as any;
    }
    if (data === null || typeof data !== 'object') {
        return data;
    }

    if (Array.isArray(data)) {
        return data.map(item => sanitizeForFirestore(item)) as any;
    }

    // This handles Date objects, Timestamps, etc., which are objects but should not be traversed.
    if (Object.prototype.toString.call(data) !== '[object Object]') {
        return data;
    }

    const sanitizedObject: { [key: string]: any } = {};
    for (const key in data) {
        if (Object.prototype.hasOwnProperty.call(data, key)) {
            const value = (data as any)[key];
            if (value !== undefined) {
                sanitizedObject[key] = sanitizeForFirestore(value);
            } else {
                sanitizedObject[key] = null;
            }
        }
    }
    return sanitizedObject as T;
}

export function formatDealForWhatsApp(deal: Deal): string {
  const parts: string[] = [];
  
  const title = (() => {
    if (deal.projectName) return deal.projectName;
    if (deal.propertyType === 'Plot') {
        const size = deal.size?.min || deal.size?.max;
        const location = deal.location || deal.city;
        if (size && location) return `${Math.round(size / 9)} Gaj Plot in ${location}`;
        if (size) return `${size} sq.ft. Plot`;
        if (location) return `Plot in ${location}`;
    }
    if (deal.propertyType) return `${deal.bhk || ''}${deal.bhk ? 'BHK ' : ''}${deal.propertyType}`;
    return deal.dealType === 'buy' ? 'Property Requirement' : 'Property for Sale';
  })();
  
  parts.push(`*${title}*`);
  
  const location = [deal.location, deal.city, deal.state].filter(Boolean).join(', ');
  if (location) parts.push(`📍 *Location:* ${location}`);

  const budget = deal.budget?.min || deal.budget?.max;
  const size = deal.size?.min || deal.size?.max;
  
  let demandString = '';
  if (deal.propertyType === 'Plot') {
    if (budget && size) {
        const ratePerGaj = (budget / (size / 9)).toLocaleString('en-IN', { maximumFractionDigits: 0 });
        demandString = `(₹${ratePerGaj}/gaj)`;
    }
  } else {
    if (budget && size) {
        const ratePerSqFt = (budget / size).toLocaleString('en-IN', { maximumFractionDigits: 0 });
        demandString = `(₹${ratePerSqFt}/sq.ft)`;
    }
  }

  const budgetString = (() => {
    if (!deal.budget) return null;
    if (deal.budget.min && deal.budget.max) {
      if (deal.budget.min === deal.budget.max) return `₹${(deal.budget.min / 100000).toFixed(0)}L`;
      return `₹${(deal.budget.min / 100000).toFixed(0)}L - ₹${(deal.budget.max / 100000).toFixed(0)}L`;
    }
    if (deal.budget.max) return `Upto ₹${(deal.budget.max / 100000).toFixed(0)}L`;
    if (deal.budget.min) return `From ₹${(deal.budget.min / 100000).toFixed(0)}L`;
    return null;
  })();

  if (budgetString) {
      parts.push(`💰 *Budget:* ${budgetString} ${demandString}`.trim());
  }

  const sizeString = (() => {
    if (!deal.size) return null;
    let mainStr = '';
    if (deal.size.min && deal.size.max) mainStr = `${deal.size.min} - ${deal.size.max} sqft`;
    else if (deal.size.max) mainStr = `<= ${deal.size.max} sqft`;
    else if (deal.size.min) mainStr = `>= ${deal.size.min} sqft`;
    return mainStr;
  })();
  if (sizeString) parts.push(`📏 *Size:* ${sizeString}`);

  if (deal.bhk) parts.push(`🏠 *Configuration:* ${deal.bhk} BHK`);
  if (deal.floorPreference) {
    const { min, max } = deal.floorPreference;
    let floorStr = '';
    if (min && max) floorStr = `${min} to ${max} Floor`;
    else if (max === 0) floorStr = 'Ground Floor';
    else if (max) floorStr = `Up to ${max}th Floor`;
    else if (min) floorStr = `Above ${min}th Floor`;
    if (floorStr) parts.push(`🔼 *Floor:* ${floorStr}`);
  }
  if (deal.facing) parts.push(`🧭 *Facing:* ${deal.facing}`);
  if (deal.possessionStatus) parts.push(`✅ *Possession:* ${deal.possessionStatus === 'ready_to_move' ? 'Ready to Move' : 'Under Construction'}`);
  if (deal.landUse) parts.push(`📄 *Land Use:* ${deal.landUse}`);
  
  return parts.join('\n');
}

    