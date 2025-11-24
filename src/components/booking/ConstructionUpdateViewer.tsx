
"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import { useBookings } from "@/context/BookingContext";
import type { Booking } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText, CheckCircle, Clock, UploadCloud } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ProjectUpdateUploader } from "../dashboard/ProjectUpdateUploader";

interface ConstructionUpdateViewerProps {
  booking: Booking;
}

export function ConstructionUpdateViewer({ booking }: ConstructionUpdateViewerProps) {
  const { projectUpdates } = useBookings();
  const [isUploaderOpen, setIsUploaderOpen] = useState(false);

  const relevantUpdates = useMemo(() => {
    return projectUpdates
      .filter(update => update.projectName === booking.projectInfo.name)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [projectUpdates, booking.projectInfo.name]);

  return (
    <>
      <Card className="shadow-lg">
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle>Construction Updates</CardTitle>
            <Button
              onClick={() => setIsUploaderOpen(true)}
              variant={relevantUpdates.length > 0 ? "outline" : "default"}
              size="sm"
            >
              <UploadCloud className="mr-2 h-4 w-4" />
              {relevantUpdates.length > 0 ? 'Upload New Update' : 'Upload First Update'}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {relevantUpdates.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">
              <p>No construction updates have been uploaded for this project yet.</p>
            </div>
          ) : (
            <div className="space-y-6">
              {relevantUpdates.map(update => (
                <div key={update.id} className="p-4 border rounded-md bg-muted/50">
                  <div className="flex justify-between items-start gap-4">
                      <div>
                          <h4 className="font-semibold">{update.updateTitle}</h4>
                          <p className="text-sm text-muted-foreground">
                            Update from {format(update.date, "PPP")}
                          </p>
                      </div>
                      <Button asChild variant="secondary" size="sm">
                          <a href={update.pdfDocument.url} target="_blank" rel="noopener noreferrer">
                              <FileText className="mr-2 h-4 w-4" /> View PDF
                          </a>
                      </Button>
                  </div>
                  
                  <p className="text-sm text-foreground mt-4">{update.summary}</p>
                  
                  {update.detailedProgress.length > 0 && (
                    <>
                      <h5 className="font-semibold text-sm mt-4 mb-2">Key Progress Points:</h5>
                      <ul className="space-y-2">
                          {update.detailedProgress.map((item, index) => (
                              <li key={index} className="flex items-start gap-3 text-sm">
                                  {item.status === 'Completed' ? (
                                      <CheckCircle className="h-5 w-5 text-green-500 mt-0.5 flex-shrink-0" />
                                  ) : (
                                      <Clock className="h-5 w-5 text-amber-500 mt-0.5 flex-shrink-0" />
                                  )}
                                  <span className="flex-grow">{item.description}</span>
                                  <Badge variant={item.status === 'Completed' ? 'default' : 'secondary'} className={item.status === 'Completed' ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}>
                                      {item.status}
                                  </Badge>
                              </li>
                          ))}
                      </ul>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      
      <ProjectUpdateUploader 
        isOpen={isUploaderOpen}
        onOpenChange={setIsUploaderOpen}
        projectName={booking.projectInfo.name}
      />
    </>
  );
}
