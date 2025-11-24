

"use client";

import { useState } from "react";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { PlusCircle } from "lucide-react";
import { AddAgentSheet } from "@/components/admin/AddAgentSheet";


export default function SubAgentsLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    
    const activeTab = pathname.includes('/incentives') ? 'incentives' : 'overview';

    return (
        <>
        <div className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h1 className="text-2xl font-bold font-headline">Sub-Agents</h1>
                <p className="text-sm text-muted-foreground">Manage your sub-agent network and track their performance.</p>
              </div>
              <Button onClick={() => setIsSheetOpen(true)}>
                  <PlusCircle className="mr-2 h-4 w-4" />
                  Add Agent
              </Button>
            </div>
            <Separator/>
            <Tabs defaultValue={activeTab} className="w-full">
                <TabsList>
                    <TabsTrigger value="overview" asChild>
                       <Link href="/sub-agents">Overview</Link>
                    </TabsTrigger>
                    <TabsTrigger value="incentives" asChild>
                        <Link href="/sub-agents/incentives">Incentive Plans</Link>
                    </TabsTrigger>
                </TabsList>
                <div className="mt-6">
                    {children}
                </div>
            </Tabs>
        </div>
        <AddAgentSheet isOpen={isSheetOpen} onOpenChange={setIsSheetOpen} />
        </>
    )
}
