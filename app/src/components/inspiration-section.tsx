"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Plus,
  Target,
  Trash2,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { InspirationVideo } from "@/lib/inspiration";

const STATUS_BADGE: Record<
  InspirationVideo["analysis_status"],
  { label: string; className: string }
> = {
  pending: { label: "⏳ Pendente", className: "bg-white/5 text-white/40" },
  analyzing: { label: "⏳ A analisar", className: "bg-amber-500/10 text-amber-400" },
  ready: { label: "✅ Analisado", className: "bg-green-500/10 text-green-400" },
  failed: { label: "❌ Falhou", className: "bg-red-500/10 text-red-400" },
};

export function InspirationSection() {
  const [open, setOpen] = useState(true);
  const [videos, setVideos] = useState<InspirationVideo[]>([]);
  const [url, setUrl] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/inspiration");
      const data = await res.json();
      setVideos(data.videos ?? []);
    } catch {
      // mantém lista actual
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleAdd() {
    const trimmed = url.trim();
    if (!trimmed) return;
    setAdding(true);
    setError(null);
    // Mostra logo o estado "a analisar" — a análise é obrigatória e automática.
    try {
      const res = await fetch("/api/inspiration", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || "Falha ao adicionar vídeo");
      else setUrl("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setAdding(false);
    }
  }

  async function handleDelete(id: string) {
    await fetch(`/api/inspiration?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await load();
  }

  const readyCount = videos.filter((v) => v.analysis_status === "ready").length;

  return (
    <div className="glass rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/[0.05] transition-colors"
      >
        <div className="flex items-center gap-2">
          <Target className="h-3.5 w-3.5 text-muted-foreground/50" />
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground/70">
            🎯 Vídeos de Inspiração
          </span>
          {videos.length > 0 && (
            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-white/5 text-white/40">
              {readyCount}/{videos.length} analisados
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground/40">
            {open ? "comprimir" : "expandir"}
          </span>
          {open ? (
            <ChevronUp className="h-3.5 w-3.5 text-muted-foreground/40" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground/40" />
          )}
        </div>
      </button>

      {open && (
        <div className="border-t border-white/[0.06] px-4 py-4 space-y-4">
          <p className="text-xs text-muted-foreground/50">
            Reels/TikToks de referência com peso 2x na geração do brief. A análise
            visual (técnicas, cortes, pacing) começa automaticamente ao adicionar.
          </p>

          <div className="flex gap-2">
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !adding && handleAdd()}
              placeholder="https://www.instagram.com/reel/…"
              className="text-sm"
              disabled={adding}
            />
            <Button onClick={handleAdd} disabled={adding || !url.trim()} size="sm" className="shrink-0">
              {adding ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  A analisar…
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar
                </>
              )}
            </Button>
          </div>
          {error && <p className="text-xs text-red-400">{error}</p>}

          {videos.length > 0 && (
            <div className="space-y-2">
              {videos.map((v) => {
                const badge = STATUS_BADGE[v.analysis_status];
                return (
                  <div
                    key={v.id}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2">
                      {v.analysis_status === "ready" ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-green-400" />
                      ) : v.analysis_status === "failed" ? (
                        <XCircle className="h-3.5 w-3.5 shrink-0 text-red-400" />
                      ) : (
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-amber-400" />
                      )}
                      <a
                        href={v.url}
                        target="_blank"
                        rel="noreferrer"
                        className="min-w-0 flex-1 truncate text-xs text-white/70 hover:text-white"
                      >
                        {v.url}
                      </a>
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ${badge.className}`}>
                        {badge.label}
                      </span>
                      <button
                        onClick={() => handleDelete(v.id)}
                        className="shrink-0 rounded-full p-1 hover:bg-white/10 transition-colors"
                        title="Remover"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-white/30" />
                      </button>
                    </div>
                    {v.analysis_status === "ready" && v.analysis?.hook ? (
                      <p className="mt-1.5 pl-5.5 text-xs text-muted-foreground/50 truncate">
                        hook: {v.analysis.hook.hook_type}{v.analysis.pacing_info ? ` · pacing: ${v.analysis.pacing_info.overall_pace} · ~${v.analysis.pacing_info.estimated_cuts_per_minute} cortes/min` : ""}
                      </p>
                    ) : null}
                    {v.analysis_status === "failed" && v.error ? (
                      <p className="mt-1.5 text-xs text-red-400/60 line-clamp-2">{v.error}</p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
