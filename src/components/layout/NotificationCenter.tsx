
'use client';

import { Notification } from '@/lib/types';
import { cn, formatDate } from '@/lib/utils';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '../ui/card';
import { Button } from '../ui/button';
import { Bell, Share2, Send } from 'lucide-react';
import Link from 'next/link';

interface NotificationCenterProps {
  notifications: Notification[];
}

const getNotificationDetails = (notification: Notification) => {
    switch(notification.type) {
        case 'share_invite':
            return {
                icon: <Share2 className="h-4 w-4" />,
                href: `/network-feed?share=${notification.relatedId}`,
            };
        case 'connect_request':
             return {
                icon: <Send className="h-4 w-4" />,
                href: `/my-shares?share=${notification.relatedId}`,
            };
        default:
            return {
                icon: <Bell className="h-4 w-4" />,
                href: '#',
            };
    }
}

export function NotificationCenter({ notifications }: NotificationCenterProps) {
  const sortedNotifications = [...notifications].sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <Card className="border-0 shadow-none">
      <CardHeader className="p-4 border-b">
        <CardTitle>Notifications</CardTitle>
      </CardHeader>
      <CardContent className="p-0 max-h-80 overflow-y-auto">
        {sortedNotifications.length > 0 ? (
          <div className="divide-y">
            {sortedNotifications.map(notification => {
                const details = getNotificationDetails(notification);
                return (
                    <Link key={notification.id} href={details.href}>
                    <div className={cn("p-4 hover:bg-muted/50 transition-colors", !notification.isRead && "bg-primary/5")}>
                        <div className="flex items-start gap-3">
                           <div className="flex-shrink-0 text-muted-foreground mt-0.5">{details.icon}</div>
                           <div className="flex-grow">
                            <p className="text-sm font-medium">{notification.title}</p>
                            <p className="text-sm text-muted-foreground">{notification.message}</p>
                            <p className="text-xs text-muted-foreground mt-1">{formatDate(notification.createdAt)}</p>
                           </div>
                           {!notification.isRead && <div className="h-2.5 w-2.5 rounded-full bg-primary flex-shrink-0 mt-1" />}
                        </div>
                    </div>
                    </Link>
                )
            })}
          </div>
        ) : (
          <div className="p-6 text-center text-sm text-muted-foreground">
            <Bell className="mx-auto h-8 w-8 mb-2" />
            <p>You have no new notifications.</p>
          </div>
        )}
      </CardContent>
      <CardFooter className="p-2 border-t">
        <Button variant="link" size="sm" className="w-full">
            View All Notifications
        </Button>
      </CardFooter>
    </Card>
  );
}
