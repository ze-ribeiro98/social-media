"use client";

import { useState } from "react";
import { AlertCircle, ChevronDown, ChevronUp, Clock, Code2, FileText, Layers, Loader2, RefreshCw, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MarkdownContent } from "@/components/markdown-content";
import { CopyButton } from "./copy-button";
import type { BriefDocument, EditingSpecJson } from "@/lib/types";

function EditingSpecJsonView({ spec }: { spec: EditingSpecJson }) {
  return (
    <div className="space-y-3">
      {/* Visual System + Music */}
      <div className="flex flex-wrap gap-3 text-xs">
        <span className="rounded-md border border-zinc-600/40 bg-zinc-800/40 px-2.5 py-1 font-medium text-zinc-300">
          Visual System {spec.visualSystem}
        </span>
        {spec.music.length > 0 && (
          <span className="rounded-md border border-zinc-600/40 bg-zinc-800/40 px-2.5 py-1 text-zinc-400">
            {spec.music.length} sugestão{spec.music.length !== 1 ? "ões" : ""} de música
          </span>
        )}
        <span className="rounded-md border border-zinc-600/40 bg-zinc-800/40 px-2.5 py-1 text-zinc-400">
          {spec.elements.length} elemento{spec.elements.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Music suggestions */}
      {spec.music.length > 0 && (
        <div className="rounded-lg border border-zinc-600/20 bg-zinc-800/20 p-3 space-y-2">
          <p className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">Música (sugestões)</p>
          {spec.music.map((m, i) => (
            <div key={i} className="text-xs space-y-0.5">
              <p className="text-zinc-300 font-medium">{m.styleSuggestion}</p>
              <p className="text-zinc-500">{m.when}{m.overScenes.length > 0 ? ` · cenas: ${m.overScenes.join(", ")}` : ""}</p>
              {m.notes && <p className="text-zinc-500 italic">{m.notes}</p>}
            </div>
          ))}
        </div>
      )}

      {/* Elements */}
      <div className="space-y-2">
        {spec.elements.map((el) => (
          <div key={el.id} className="rounded-lg border border-zinc-600/20 bg-zinc-800/20 p-3 space-y-1.5">
            <div className="flex items-start justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs text-zinc-400">{el.id}</span>
                <span className="rounded text-xs px-1.5 py-0.5 bg-zinc-700/50 text-zinc-300">{el.kind}</span>
                {el.suggestedTemplate && (
                  <span className="rounded text-xs px-1.5 py-0.5 bg-amber-500/10 text-amber-400/80 border border-amber-500/20">
                    {el.suggestedTemplate}
                  </span>
                )}
              </div>
              <span className="text-xs text-zinc-500 shrink-0">
                {el.startSec}s → {(el.startSec + el.durationSec).toFixed(1)}s ({el.durationSec}s)
              </span>
            </div>
            <p className="text-xs text-zinc-400"><span className="text-zinc-500">Cena:</span> {el.sceneRef}</p>
            <p className="text-xs text-zinc-300">{el.appearance}</p>
            {Object.keys(el.content).length > 0 && (
              <pre className="text-xs text-zinc-500 font-mono bg-zinc-900/50 rounded p-2 overflow-x-auto">
                {JSON.stringify(el.content, null, 2)}
              </pre>
            )}
            <p className="text-xs text-zinc-500 italic">{el.reason}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EditingSection({
  doc,
  onDocChange,
}: {
  doc: BriefDocument;
  onDocChange: (doc: BriefDocument) => void;
}) {
  const [generating, setGenerating] = useState(false);
  const [userHint, setUserHint] = useState("");
  const [refineInput, setRefineInput] = useState("");
  const [refining, setRefining] = useState(false);
  const [error, setError] = useState("");
  const [activeVersion, setActiveVersion] = useState<number>(-1);
  const [viewMode, setViewMode] = useState<"markdown" | "json">("markdown");
  const [historyOpen, setHistoryOpen] = useState(false);

  const spec = doc.editingSpec;
  const hasFinalScript = !!doc.finalScript?.text;
  const history = spec?.history ?? [];

  const activeJson =
    activeVersion >= 0 && history[activeVersion]
      ? (history[activeVersion].content as { json: EditingSpecJson; markdown: string }).json
      : spec?.currentJson;
  const activeMarkdown =
    activeVersion >= 0 && history[activeVersion]
      ? (history[activeVersion].content as { json: EditingSpecJson; markdown: string }).markdown
      : spec?.currentMarkdown ?? "";

  async function reloadDoc() {
    const res = await fetch(`/api/production?brief=${doc.id}`);
    if (res.ok) onDocChange(await res.json());
  }

  async function handleGenerate() {
    setGenerating(true);
    setError("");
    try {
      const res = await fetch("/api/production/editing-spec", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ briefId: doc.id, userHint: userHint.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Erro ao gerar editing spec"); return; }
      setUserHint("");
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
        body: JSON.stringify({ briefId: doc.id, section: "editing", instructions: refineInput }),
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
    <div className="rounded-xl border border-zinc-600/30 bg-zinc-900/30">
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-600/20">
        <div className="flex items-center gap-2">
          <Layers className="h-3.5 w-3.5 text-zinc-400/70" />
          <span className="text-xs font-semibold uppercase tracking-wide text-zinc-300">
            Secção B — Editing Spec
          </span>
          {spec?.currentJson && (
            <span className="text-xs text-zinc-500">
              v{history.length} · {spec.currentJson.elements.length} elementos
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {spec?.currentMarkdown && <CopyButton text={spec.currentMarkdown} label="Copiar B" />}
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5 border-zinc-600/40 text-zinc-300 hover:bg-zinc-700/30 h-8"
            disabled={generating || !hasFinalScript}
            onClick={handleGenerate}
            title={!hasFinalScript ? "Guarda o Script Final primeiro" : undefined}
          >
            {generating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : spec?.currentJson ? (
              <RefreshCw className="h-3.5 w-3.5" />
            ) : (
              <Layers className="h-3.5 w-3.5" />
            )}
            {spec?.currentJson ? "Regenerar" : "Gerar Secção B"}
          </Button>
        </div>
      </div>

      {!hasFinalScript && (
        <div className="px-4 py-3 flex items-center gap-2 text-xs text-zinc-500 border-b border-zinc-600/10">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          Guarda o Script Final (Secção 0) para desbloquear esta secção.
        </div>
      )}

      {/* Optional user hint before generating */}
      {hasFinalScript && (
        <div className="px-4 pt-3 pb-0 flex gap-2">
          <Textarea
            value={userHint}
            onChange={(e) => setUserHint(e.target.value)}
            placeholder='Foco extra para a geração (opcional): ex. "prioriza captions de impacto no hook"'
            className="text-xs font-mono resize-none h-10 flex-1"
          />
        </div>
      )}

      {generating && (
        <div className="px-4 py-8 text-center space-y-2">
          <Loader2 className="h-6 w-6 animate-spin mx-auto text-zinc-400/50" />
          <p className="text-xs text-muted-foreground">A mapear elementos visuais e estruturar o JSON... 20–40s</p>
        </div>
      )}

      {!generating && spec?.currentJson && (
        <div className="p-4 space-y-3">
          {/* View mode toggle */}
          <div className="flex items-center gap-1 rounded-lg border border-white/[0.06] w-fit overflow-hidden">
            <button
              type="button"
              onClick={() => setViewMode("markdown")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${viewMode === "markdown" ? "bg-white/10 text-white" : "text-muted-foreground hover:bg-white/[0.04]"}`}
            >
              <FileText className="h-3 w-3" /> Legível
            </button>
            <button
              type="button"
              onClick={() => setViewMode("json")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${viewMode === "json" ? "bg-white/10 text-white" : "text-muted-foreground hover:bg-white/[0.04]"}`}
            >
              <Code2 className="h-3 w-3" /> Estruturado
            </button>
          </div>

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
                    className={`px-2 py-1 rounded text-xs font-medium transition-colors ${activeVersion === -1 ? "bg-zinc-700/50 text-zinc-200" : "text-muted-foreground hover:bg-white/[0.04]"}`}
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

          {viewMode === "markdown" ? (
            <MarkdownContent content={activeMarkdown} variant="concepts" />
          ) : (
            activeJson && <EditingSpecJsonView spec={activeJson} />
          )}

          {/* Refine */}
          {activeVersion === -1 && (
            <div className="flex gap-2 pt-1">
              <Textarea
                value={refineInput}
                onChange={(e) => setRefineInput(e.target.value)}
                placeholder='Refinar Secção B: ex. "adiciona um caption de impacto no hook (0–3s)"'
                className="text-xs font-mono resize-none h-12 flex-1"
              />
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 shrink-0 self-end border-zinc-600/40 text-zinc-300 hover:bg-zinc-700/30"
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

      {!generating && !spec?.currentJson && hasFinalScript && (
        <div className="px-4 py-8 text-center">
          <Layers className="h-8 w-8 mx-auto mb-2 text-zinc-500/20" />
          <p className="text-xs text-muted-foreground/50">Clica em "Gerar Secção B" para criar o editing spec estruturado.</p>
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
