import { Info } from "lucide-react";

export function PageBanner({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-sm text-muted-foreground leading-relaxed">
      <Info className="h-4 w-4 shrink-0 text-purple-400/80 mt-0.5" />
      <div>{children}</div>
    </div>
  );
}
