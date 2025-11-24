
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { FileUp, WandSparkles, Loader2, Trash2 } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { ProcessBookingFormOutput } from '@/lib/ai-types';
import { processMultipleDocuments } from '@/ai/flows/processMultipleDocuments';
import { useRouter } from 'next/navigation';

const fileToDataUri = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
};

function FileUploadArea({ onFilesSelected, isProcessing }: { onFilesSelected: (files: FileList) => void, isProcessing: boolean }) {
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      onFilesSelected(e.target.files);
      e.target.value = ''; // Reset input to allow re-uploading the same file
    }
  };

  return (
    <div className="rounded-lg border-2 border-dashed border-muted-foreground/50 p-8 text-center bg-muted/20">
      <input type="file" multiple onChange={handleFileChange} className="hidden" id="file-upload" />
      <label htmlFor="file-upload" className="cursor-pointer">
        <div className="flex flex-col items-center gap-2 text-muted-foreground">
          <FileUp className="h-10 w-10" />
          <p className="font-semibold">Click to upload or drag & drop</p>
          <p className="text-xs">PDF documents only</p>
        </div>
      </label>
    </div>
  );
}

function FileList({ files, onRemoveFile }: { files: File[], onRemoveFile: (fileName: string) => void }) {
  return (
    <div className="space-y-2">
      {files.map(file => (
        <div key={file.name} className="flex items-center justify-between rounded-md border p-2 text-sm">
          <span className="truncate pr-2">{file.name}</span>
          <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-destructive" onClick={() => onRemoveFile(file.name)}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ))}
    </div>
  );
}


export default function IntelligenceExtractorPage() {
  const [files, setFiles] = useState<File[]>([]);
  const [extractedData, setExtractedData] = useState<ProcessBookingFormOutput | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const { toast } = useToast();
  const router = useRouter();


  const handleFilesSelected = (selectedFiles: FileList) => {
    const newFiles = Array.from(selectedFiles).filter(
      file => !files.some(existingFile => existingFile.name === file.name) && file.type === 'application/pdf'
    );
    setFiles(prev => [...prev, ...newFiles]);
  };
  
  const handleRemoveFile = (fileName: string) => {
    setFiles(prev => prev.filter(f => f.name !== fileName));
  }
  
  const handleProcessDocuments = async () => {
    if(files.length === 0) return;
    setIsProcessing(true);
    toast({ title: "Processing Documents...", description: "AI is analyzing the files. This may take a moment." });

    try {
        const documentDataUris = await Promise.all(files.map(fileToDataUri));
        const result = await processMultipleDocuments({ documentDataUris, existingData: extractedData || undefined });

        // Merge results intelligently
        setExtractedData(prevData => {
            const newBookingInfo = { ...(prevData?.bookingInfo || {}), ...(result.bookingInfo || {}) };
            const newMilestones = { milestones: [ ...(prevData?.milestones?.milestones || []), ...(result.milestones?.milestones || []) ] };
            
            return { bookingInfo: newBookingInfo, milestones: newMilestones };
        });

        toast({ title: "Extraction Complete!", description: "Review the extracted data. You can upload more documents to fill in missing details."});

    } catch(error) {
        const errorMessage = error instanceof Error ? error.message : "An unknown server error occurred.";
        toast({ title: "Processing Failed", description: errorMessage, variant: "destructive" });
    } finally {
        setIsProcessing(false);
    }
  }

  const handleCreateBooking = () => {
    if (!extractedData) return;
    // We'll use localStorage to pass this potentially large object
    // to avoid URL length limitations with query params.
    localStorage.setItem('prefilledBookingData', JSON.stringify(extractedData));
    router.push('/add?prefill=true');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-headline text-foreground">Document Intelligence Extractor</h1>
        <p className="text-sm text-muted-foreground">
          Upload one or more documents to automatically extract and consolidate booking information.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-6">
           <Card>
             <CardHeader>
                <CardTitle>1. Upload Documents</CardTitle>
             </CardHeader>
             <CardContent className="space-y-4">
                <FileUploadArea onFilesSelected={handleFilesSelected} isProcessing={isProcessing}/>
                {files.length > 0 && <FileList files={files} onRemoveFile={handleRemoveFile}/>}
             </CardContent>
           </Card>
           <Button className="w-full" size="lg" disabled={files.length === 0 || isProcessing} onClick={handleProcessDocuments}>
            {isProcessing ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <WandSparkles className="mr-2 h-5 w-5" />}
             Process {files.length > 0 ? `${files.length} Document(s)` : 'Documents'}
           </Button>
        </div>

        <div className="lg:col-span-2">
            <Card className="min-h-[400px]">
                <CardHeader>
                    <CardTitle>2. Review Extracted Data</CardTitle>
                    <CardDescription>The consolidated information will appear here after processing.</CardDescription>
                </CardHeader>
                <CardContent>
                    {extractedData ? (
                        <ScrollArea className="h-[500px] rounded-md bg-muted/50 p-4 font-mono text-xs">
                           <pre>{JSON.stringify(extractedData, null, 2)}</pre>
                        </ScrollArea>
                    ) : (
                        <div className="flex h-64 items-center justify-center text-center text-muted-foreground">
                            <p>Awaiting documents to process...</p>
                        </div>
                    )}
                </CardContent>
            </Card>
            <Button className="w-full mt-6" size="lg" disabled={!extractedData} onClick={handleCreateBooking}>
                Create Booking from Data
            </Button>
        </div>
      </div>
    </div>
  );
}
