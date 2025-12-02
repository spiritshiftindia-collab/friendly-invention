
import { RecentActivity } from "@/components/home/RecentActivity";
import { StatsCards } from "@/components/home/StatsCards";
import { Separator } from "@/components/ui/separator";
import { TopPerformingProjects } from "@/components/home/TopPerformingProjects";
import { SalesChart } from "@/components/home/SalesChart";
import { QuickActions } from "@/components/home/QuickActions";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Route } from "lucide-react";
import { UpcomingEvents } from "@/components/home/UpcomingEvents";

export default function HomePage() {

  return (
    <div className="space-y-6">
       <div className="text-center">
        <h1 className="text-2xl font-bold font-headline text-foreground">
          Home Dashboard
        </h1>
        <p className="text-sm text-muted-foreground">
          An analytical overview of your business performance.
        </p>
      </div>
      
      <Separator />

       <div>
          <h2 className="text-lg font-semibold mb-2">Overall Business Health</h2>
           <StatsCards />
      </div>

      <div className="grid grid-cols-1 gap-6 items-start">
        <QuickActions />
      </div>


      <SalesChart />
      
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <div className="col-span-full lg:col-span-1">
            <UpcomingEvents />
        </div>
        <div className="col-span-full lg:col-span-1">
           <TopPerformingProjects />
        </div>
        <div className="col-span-full lg:col-span-1">
            <RecentActivity />
        </div>
      </div>

    </div>
  );
}
