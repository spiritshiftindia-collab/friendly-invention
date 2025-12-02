

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, BookOpen, UserCog, Building2, FileText, Users, Share2, Star, WandSparkles, BarChart, Handshake } from 'lucide-react';
import { useSidebar } from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

export function Sidebar() {
  const pathname = usePathname();
  const { isMobile, state, setOpenMobile } = useSidebar();
  
  const navItems = [
    { href: '/home', label: 'Home', icon: Home },
    { href: '/', label: 'Bookings', icon: BookOpen, exact: true },
    { href: '/deals', label: 'Deals', icon: Handshake },
    { href: '/intelligence-extractor', label: 'Doc Intelligence', icon: WandSparkles },
    { href: '/invoices', label: 'Invoices', icon: FileText },
    { href: '/reports', label: 'Reports', icon: BarChart },
    { href: '/network', label: 'Network', icon: Share2 },
    { href: '/sub-agents', label: 'Sub-Agents', icon: Users },
    { href: '/admin', label: 'Admin', icon: UserCog },
  ];
  
  const isExpanded = state === 'expanded' || isMobile;

  const handleLinkClick = () => {
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  return (
    <div className="flex flex-col gap-y-4 h-full">
        <div className="flex h-16 items-center p-2">
           <Link href="/home" className="flex items-center gap-2 font-bold text-primary w-full" onClick={handleLinkClick}>
                <Building2 className="h-8 w-8 flex-shrink-0" />
                <span className={cn("truncate transition-opacity duration-200 text-lg", isExpanded ? "opacity-100" : "opacity-0")}>
                    PropTrack
                </span>
             </Link>
        </div>

        <nav className="flex flex-col gap-2 p-2 pt-0">
            {navItems.map((item) => {
            const isActive = item.exact ? pathname === item.href : pathname.startsWith(item.href);
            return (
                <TooltipProvider key={item.label} delayDuration={0}>
                <Tooltip>
                    <TooltipTrigger asChild>
                        <Link
                            href={item.href}
                            onClick={handleLinkClick}
                            className={cn(
                            'flex items-center gap-4 rounded-lg p-3 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
                            isActive && 'bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground'
                            )}
                        >
                            <item.icon className="h-5 w-5 flex-shrink-0" />
                            <span className={cn("truncate transition-opacity duration-200 text-sm", isExpanded ? "opacity-100" : "opacity-0")}>{item.label}</span>
                        </Link>
                    </TooltipTrigger>
                    <TooltipContent side="right" hidden={isMobile || state === 'expanded'}>
                    <p>{item.label}</p>
                    </TooltipContent>
                </Tooltip>
                </TooltipProvider>
            );
            })}
        </nav>
    </div>
  );
}

    
