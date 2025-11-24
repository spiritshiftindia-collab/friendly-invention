
import { AgentHeader } from '@/components/layout/AgentHeader';

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-muted/40">
      <AgentHeader />
      <main className="p-4 sm:p-6 md:p-8">{children}</main>
    </div>
  );
}
