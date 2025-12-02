
"use client";
import Link from "next/link";
import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { LogOut, PlusCircle, User, PanelLeft, Bell } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useBookings } from "@/context/BookingContext";
import { SidebarTrigger } from '@/components/ui/sidebar';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { EditProfileSheet } from "@/components/profile/EditProfileSheet";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { NotificationCenter } from "./NotificationCenter";


export function Header() {
  const { user, logout } = useAuth();
  const { agents, notifications, markNotificationsAsRead } = useBookings();
  const [isProfileSheetOpen, setIsProfileSheetOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const getInitials = (name: string | null | undefined) => {
    if (!name) return 'U';
    const names = name.split(' ');
    if (names.length > 1) {
      return `${names[0][0]}${names[1][0]}`;
    }
    return name[0];
  }
  
  const handleOpenNotifications = (open: boolean) => {
    setIsNotificationsOpen(open);
    if(open && unreadCount > 0) {
        markNotificationsAsRead();
    }
  }

  const currentUserAgentId = useMemo(() => {
    return agents.find(a => a.userId === user?.uid)?.id;
  }, [agents, user]);

  return (
    <>
    <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-16 items-center justify-between px-4">
        <div className="flex items-center gap-2">
            <SidebarTrigger asChild className="md:hidden">
                <Button variant="ghost" size="icon">
                    <PanelLeft/>
                </Button>
            </SidebarTrigger>
        </div>
        <div className="flex items-center gap-2 sm:gap-4">
          <Link href="/add" passHref>
            <Button size="sm">
              <PlusCircle className="mr-2 h-4 w-4" />
              <span className="hidden sm:inline">New Booking</span>
            </Button>
          </Link>
          <Popover open={isNotificationsOpen} onOpenChange={handleOpenNotifications}>
            <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" className="relative h-10 w-10">
                    <Bell className="h-5 w-5" />
                    {unreadCount > 0 && (
                        <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-destructive-foreground text-xs font-bold">
                            {unreadCount}
                        </span>
                    )}
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80 p-0" align="end">
                <NotificationCenter notifications={notifications} />
            </PopoverContent>
          </Popover>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-10 w-10 rounded-full">
                    <Avatar className="h-9 w-9">
                        <AvatarImage src={user?.photoURL || ''} alt={user?.displayName || 'User'} />
                        <AvatarFallback>{getInitials(user?.displayName)}</AvatarFallback>
                    </Avatar>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56" align="end" forceMount>
                <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none">{user?.displayName}</p>
                    <p className="text-xs leading-none text-muted-foreground">
                    {user?.email}
                    </p>
                </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {currentUserAgentId && (
                    <Link href={`/sub-agents/dashboard/${currentUserAgentId}`}>
                        <DropdownMenuItem>
                            <User className="mr-2 h-4 w-4" />
                            <span>My Dashboard</span>
                        </DropdownMenuItem>
                    </Link>
                )}
                <DropdownMenuItem onClick={() => setIsProfileSheetOpen(true)}>
                    <User className="mr-2 h-4 w-4" />
                    <span>My Profile</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout}>
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Log out</span>
                </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
    <EditProfileSheet isOpen={isProfileSheetOpen} onOpenChange={setIsProfileSheetOpen} />
    </>
  );
}
