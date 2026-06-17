"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clapperboard, Film, Layers, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { BriefDocument } from "@/lib/types";

interface BriefSummary {
  id: string;
  scriptTitle: string;
  dateGenerated: string;
  elementCount: number;
  clipCount: number;
  renderedCount: number;
  platform?: string;
}

function toBriefSummary(doc: BriefDocument): BriefSummary {
  const clips = doc.clips ?? [];
  return {
    id: doc.id,
    scriptTitle: doc.scriptTitle ?? "Brief sem título",
    dateGenerated: doc.dateGenerated,
    elementCount: doc.editingSpec?.currentJson?.elements?.length ?? 0,
    clipCount: clips.length,
    renderedCount: clips.filter((c) => c.status === "rendered").length,
    platform: doc.platform,
  };
}

export default function VideoProjectsPage() {
  const [briefs, setBriefs] = useState<BriefSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/production")
      .then((r) => r.json())
      .then((data: BriefDocument[]) => {
        const withSpec = (Array.isArray(data) ? data : [])
          .filter((d) => d.editingSpec?.currentJson)
          .map(toBriefSummary)
          .sort((a, b) => b.dateGenerated.localeCompare(a.dateGenerated));
        setBriefs(withSpec);
      })
      .catch(() => setBriefs([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen p-8 max-w-5xl mx-auto">
      <header className="mb-8 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Criar Clips</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Clips Remotion organizados por projeto (brief de produção)
          </p>
        </div>
        <Link href="/video/manual">
          <Button variant="outline" size="sm" className="gap-2">
            <PenLine className="h-3.5 w-3.5" />
            Clips Manuais
          </Button>
        </Link>
      </header>

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-zinc-600 border-t-zinc-300" />
        </div>
      ) : briefs.length === 0 ? (
        <div className="rounded-xl border border-zinc-700/40 bg-zinc-900/40 p-12 text-center">
          <Layers className="h-10 w-10 mx-auto mb-3 text-zinc-600" />
          <p className="text-sm font-medium text-zinc-300">Nenhum brief com Secção B ainda</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Vai a{" "}
            <Link href="/producao" className="underline hover:text-zinc-300">
              Produção
            </Link>{" "}
            e gera a Secção B (Editing Spec) de um brief primeiro.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {briefs.map((b) => (
            <Link
              key={b.id}
              href={`/video/${b.id}`}
              className="group block rounded-xl border border-zinc-700/40 bg-zinc-900/40 p-4 transition-colors hover:border-zinc-600/60 hover:bg-zinc-900/60"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Clapperboard className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                    <span className="text-sm font-semibold text-zinc-200 truncate">
                      {b.scriptTitle}
                    </span>
                    {b.platform && (
                      <span className="text-xs text-zinc-500 rounded border border-zinc-700/50 px-1.5 py-0.5">
                        {b.platform}
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex items-center gap-3 text-xs text-zinc-500">
                    <span>
                      {new Date(b.dateGenerated).toLocaleDateString("pt-PT", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                    <span className="flex items-center gap-1">
                      <Layers className="h-3 w-3" />
                      {b.elementCount} elemento{b.elementCount !== 1 ? "s" : ""}
                    </span>
                    {b.clipCount > 0 && (
                      <span className="flex items-center gap-1">
                        <Film className="h-3 w-3" />
                        {b.renderedCount}/{b.clipCount} renderizados
                      </span>
                    )}
                    {b.clipCount === 0 && (
                      <span className="text-amber-500/70">Clips ainda não importados</span>
                    )}
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-zinc-600 group-hover:text-zinc-400 transition-colors shrink-0" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
