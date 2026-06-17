"use client";

import { useState } from "react";
import { AlertCircle, Camera, ChevronDown, ChevronUp, Clock, Loader2, RefreshCw, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MarkdownContent } from "@/components/markdown-content";
import { CopyButton } from "./copy-button";
import type { BriefDocument } from "@/lib/types";

export function FilmingSection({
  doc,
  onDocChange,
}: {
  doc: BriefDocument;
  onDocChange: (doc: BriefDocument) => void;
}) {
  const [generating, setGenerating] = useState(false);
  const [refineInput, setRefineInput] = useState("");
  const [refining, setRefining] = useState(false);
  const [error, setError] = useState("");
  const [activeVersion, setActiveVersion] = useState<number>(-1); // -1 = current
  const [historyOpen, setHistoryOpen] = useState(false);

  const guide = doc.filmingGuide;
  const hasFinalScript = !!doc.finalScript?.text;
  const history = guide?.history ?? [];
  const displayContent =
    activeVersion >= 0 && history[activeVersion]
      ? (history[activeVersion].content as string)
      : guide?.current ?? "";

  async function reloadDoc() {
    const res = await fetch(`/api/production?brief=${doc.id}`);
    if (res.ok) onDocChange(await res.json());
  }

  async function handleGenerate() {
    setGenerating(true);
    setError("");
    try {
      const res = await fetch("/api/production/filming-guide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ briefId: doc.id }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Erro ao gerar guia"); return; }
      await reloadDoc();
      setActiveVersion(-1);
    } finally {
      setGenerating(false);
    }
  }

  async function handleRefine() {
    if (!refineInput.trim()) return;
    setRefining(true);
    setError("");
    try {
      const res = await fetch("/api/production/refine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ briefId: doc.id, section: "filming", instructions: refineInput }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Erro ao refinar"); return; }
      setRefineInput("");
      await reloadDoc();
      setActiveVersion(-1);
    } finally {
      setRefining(false);
    }
  }

  return (
    <div className="rounded-xl border border-amber-500/25 bg-amber-950/10">
      <div className="flex items-center justify-between px-4 py-3 border-b border-amber-500/10">
        <div className="flex items-center gap-2">
          <Camera className="h-3.5 w-3.5 text-amber-400/70" />
          <span className="text-xs font-semibold uppercase tracking-wide text-amber-300">
            Secção A — Guia de Filmagem
          </span>
          {guide?.current && (
            <span className="text-xs text-amber-400/50">
              v{history.length} · {new Date(history[history.length - 1]?.timestamp ?? doc.dateGenerated).toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {guide?.current && <CopyButton text={guide.current} label="Copiar A" />}
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5 border-amber-500/30 text-amber-300 hover:bg-amber-500/10 h-8"
            disabled={generating || !hasFinalScript}
            onClick={handleGenerate}
            title={!hasFinalScript ? "Guarda o Script Final primeiro" : undefined}
          >
            {generating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : guide?.current ? (
              <RefreshCw className="h-3.5 w-3.5" />
            ) : (
              <Camera className="h-3.5 w-3.5" />
            )}
            {guide?.current ? "Regenerar" : "Gerar Secção A"}
          </Button>
        </div>
      </div>

      {!hasFinalScript && (
        <div className="px-4 py-3 flex items-center gap-2 text-xs text-amber-400/60 border-b border-amber-500/10">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          Guarda o Script Final (Secção 0) para desbloquear esta secção.
        </div>
      )}

      {generating && (
        <div className="px-4 py-8 text-center space-y-2">
          <Loader2 className="h-6 w-6 animate-spin mx-auto text-amber-400/50" />
          <p className="text-xs text-muted-foreground">A analisar câmeras, posições e takes... 20–40s</p>
        </div>
      )}

      {!generating && guide?.current && (
        <div className="p-4 space-y-3">
          {/* Version history tabs */}
          {history.length > 1 && (
            <div>
              <button
                type="button"
                onClick={() => setHistoryOpen((v) => !v)}
                className="flex items-center gap-1.5 text-xs text-muted-foreground/60 hover:text-muted-foreground/80 transition-colors mb-2"
              >
                <Clock className="h-3 w-3" />
                {history.length} versões
                {historyOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
              </button>
              {historyOpen && (
                <div className="flex flex-wrap gap-1.5 mb-3">
                  <button
                    onClick={() => setActiveVersion(-1)}
                    className={`px-2 py-1 rounded text-xs font-medium transition-colors ${activeVersion === -1 ? "bg-amber-500/20 text-amber-300" : "text-muted-foreground hover:bg-white/[0.04]"}`}
                  >
                    actual
                  </button>
                  {history.map((v, i) => (
                    <button
                      key={i}
                      onClick={() => setActiveVersion(i)}
                      className={`px-2 py-1 rounded text-xs font-medium transition-colors max-w-[140px] truncate ${activeVersion === i ? "bg-white/10 text-white" : "text-muted-foreground hover:bg-white/[0.04]"}`}
                      title={v.userPrompt}
                    >
                      v{v.version}{v.userPrompt ? ` "${v.userPrompt.slice(0, 18)}"` : ""}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <MarkdownContent content={displayContent} variant="concepts" />

          {/* Refine */}
          {activeVersion === -1 && (
            <div className="flex gap-2 pt-1">
              <Textarea
                value={refineInput}
                onChange={(e) => setRefineInput(e.target.value)}
                placeholder='Refinar Secção A: ex. "reduz para máx 5 clips, combina cena 2 e 3"'
                className="text-xs font-mono resize-none h-12 flex-1"
              />
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 shrink-0 self-end border-amber-500/30 text-amber-300 hover:bg-amber-500/10"
                disabled={refining || !refineInput.trim()}
                onClick={handleRefine}
              >
                {refining ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                Refinar
              </Button>
            </div>
          )}
        </div>
      )}

      {!generating && !guide?.current && hasFinalScript && (
        <div className="px-4 py-8 text-center">
          <Camera className="h-8 w-8 mx-auto mb-2 text-amber-400/20" />
          <p className="text-xs text-muted-foreground/50">Clica em "Gerar Secção A" para criar o guia de filmagem.</p>
        </div>
      )}

      {error && (
        <div className="mx-4 mb-3 flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2">
          <AlertCircle className="h-3.5 w-3.5 text-red-400 shrink-0" />
          <p className="text-xs text-red-400">{error}</p>
        </div>
      )}
    </div>
  );
}
