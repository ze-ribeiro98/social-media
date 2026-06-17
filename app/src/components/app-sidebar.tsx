"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Film,
  Play,
  Sparkles,
  Settings2,
  HelpCircle,
  Clapperboard,
  Video,
  Scissors,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
} from "@/components/ui/sidebar";

const resultados = [
  { title: "Vídeos", href: "/videos", icon: Film },
  { title: "Produção", href: "/producao", icon: Clapperboard },
  { title: "Criar Clips", href: "/video", icon: Video },
  { title: "Clips Manuais", href: "/video/manual", icon: Film },
  { title: "Edição Completa", href: "/edicao", icon: Scissors },
  { title: "Síntese", href: "/sintese", icon: Sparkles },
];

const recolher = [{ title: "Recolher Vídeos", href: "/recolher", icon: Play }];

const setup = [{ title: "Configurações", href: "/configuracoes", icon: Settings2 }];

const footer = [{ title: "Como Funciona", href: "/", icon: HelpCircle }];

function NavSection({
  label,
  items,
  pathname,
}: {
  label: string;
  items: { title: string; href: string; icon: React.ComponentType<{ className?: string }> }[];
  pathname: string;
}) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel className="text-xs uppercase tracking-wider text-muted-foreground/80 px-3 font-medium">
        {label}
      </SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  asChild
                  isActive={isActive}
                  className="h-10 rounded-xl px-3 transition-all duration-200"
                >
                  <Link href={item.href}>
                    <item.icon className="h-4 w-4" />
                    <span className="text-sm">{item.title}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

export function AppSidebar() {
  const pathname = usePathname();
  const [lastRun, setLastRun] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/videos")
      .then((r) => r.json())
      .then((videos: { dateAdded: string }[]) => {
        if (videos.length > 0 && videos[0].dateAdded) {
          setLastRun(videos[0].dateAdded);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <Sidebar className="border-r border-white/[0.06]">
      <SidebarHeader className="px-5 py-6">
        <Link href="/" className="flex items-center gap-3 hover:opacity-90 transition-opacity">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 glow-sm">
            <Film className="h-4 w-4 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight">Virality System</h1>
            <p className="text-xs text-muted-foreground">Reels & TikTok AI</p>
          </div>
        </Link>
      </SidebarHeader>
      <SidebarContent className="px-3 space-y-1">
        <NavSection label="Resultados" items={resultados} pathname={pathname} />
        <NavSection label="Recolher" items={recolher} pathname={pathname} />
        <NavSection label="Setup" items={setup} pathname={pathname} />
        <NavSection label="" items={footer} pathname={pathname} />
      </SidebarContent>
      {lastRun && (
        <SidebarFooter className="px-5 py-4">
          <p className="text-xs text-muted-foreground">
            Último vídeo: <span className="text-foreground/80">{lastRun}</span>
          </p>
        </SidebarFooter>
      )}
    </Sidebar>
  );
}
