"use client";

import { usePathname } from "next/navigation";
import { SidebarTrigger } from "@/components/ui/sidebar";

const pageTitles: Record<string, string> = {
  "/": "Como Funciona",
  "/videos": "Vídeos",
  "/recolher": "Recolher Vídeos",
  "/sintese": "Síntese",
  "/configuracoes": "Configurações",
};

export function TopBar() {
  const pathname = usePathname();
  const title = pageTitles[pathname] || "Virality System";

  return (
    <div className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-white/[0.08] bg-background/85 px-6 backdrop-blur-xl">
      <SidebarTrigger className="text-muted-foreground hover:text-foreground transition-colors" />
      <div className="h-4 w-px bg-white/20" />
      <span className="text-sm font-semibold text-foreground">{title}</span>
    </div>
  );
}
