
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { BarChart } from "lucide-react";

export default function SubAgentIncentivesPage() {
    return (
        <Card className="text-center">
            <CardHeader>
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                    <BarChart className="h-6 w-6 text-muted-foreground" />
                </div>
            </CardHeader>
            <CardContent className="pb-8">
                <CardTitle className="mb-2">Coming Soon!</CardTitle>
                <CardDescription>
                    The ability to create and manage sub-agent incentive plans is under development.
                </CardDescription>
            </CardContent>
        </Card>
    )
}
