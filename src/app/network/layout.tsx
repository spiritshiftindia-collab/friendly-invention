
"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function NetworkLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const activeTab = pathname.includes('/my-shares') ? 'my-shares' : 'feed';

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold font-headline">Agent Network</h1>
                <p className="text-sm text-muted-foreground">
                    Collaborate with other agents on shared listings.
                </p>
            </div>
            <Tabs value={activeTab}>
                <TabsList>
                    <TabsTrigger value="feed" asChild>
                        <Link href="/network">Network Feed</Link>
                    </TabsTrigger>
                    <TabsTrigger value="my-shares" asChild>
                        <Link href="/network/my-shares">My Shared Units</Link>
                    </TabsTrigger>
                </TabsList>
                 <div className="mt-6">
                    {children}
                 </div>
            </Tabs>
        </div>
    )
}
