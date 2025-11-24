
import { BuyerReport } from "@/components/reports/BuyerReport";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";

export default function ReportsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-headline">Reports</h1>
        <p className="text-sm text-muted-foreground">
          Analyze your business data with detailed reports.
        </p>
      </div>
      <Tabs defaultValue="buyer-portfolio" className="w-full">
        <TabsList>
          <TabsTrigger value="buyer-portfolio">Buyer Portfolio</TabsTrigger>
          <TabsTrigger value="project-summary" disabled>Project Summary</TabsTrigger>
          <TabsTrigger value="commission-analytics" disabled>Commission Analytics</TabsTrigger>
        </TabsList>
        <TabsContent value="buyer-portfolio" className="mt-6">
          <BuyerReport />
        </TabsContent>
      </Tabs>
    </div>
  );
}
