
import { AgentHeader } from '@/components/layout/AgentHeader';

export default function PublicBuyerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="bg-muted/40 min-h-screen">
      {/* This layout is intentionally simple. The main public layout will handle the header. */}
      {children}
    </div>
  );
}
