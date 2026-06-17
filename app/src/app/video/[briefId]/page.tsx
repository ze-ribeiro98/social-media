"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clapperboard,
  Download,
  Film,
  Layers,
  Loader2,
  Pencil,
  Play,
  RefreshCw,
  Sparkles,
  Timer,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { BriefClip, BriefDocument, EditingElement } from "@/lib/types";
import { ClipEditor } from "./clip-editor";

interface ElementWithClip {
  element: EditingElement;
  clip?: BriefClip;
}

function StatusBadge({ status }: { status: BriefClip["status"] }) {
  if (status === "rendered")
    return (
      <span className="flex items-center gap-1 text-xs text-green-400">
        <CheckCircle2 className="h-3 w-3" />
        Renderizado
      </span>
    );
  if (status === "generated")
    return (
      <span className="flex items-center gap-1 text-xs text-blue-400">
        <Layers className="h-3 w-3" />
        Props geradas
      </span>
    );
  return (
    <span className="flex items-center gap-1 text-xs text-zinc-500">
      <Timer className="h-3 w-3" />
      Pendente
    </span>
  );
}

function KindBadge({ kind }: { kind: string }) {
  const colors: Record<string, string> = {
    overlay: "bg-purple-500/10 text-purple-400 border-purple-500/20",
    animation: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    transition: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    caption_emphasis: "bg-green-500/10 text-green-400 border-green-500/20",
  };
  return (
    <span className={`text-xs rounded border px-1.5 py-0.5 ${colors[kind] ?? "bg-zinc-700/30 text-zinc-400 border-zinc-600/30"}`}>
      {kind}
    </span>
  );
}

export default function BriefClipsPage({ params }: { params: Promise<{ briefId: string }> }) {
  const { briefId } = use(params);

  const [doc, setDoc] = useState<BriefDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [generatingId, setGeneratingId] = useState<string | null>(null);
  const [renderingId, setRenderingId] = useState<string | null>(null);
  const [batchRendering, setBatchRendering] = useState(false);
  const [batchLog, setBatchLog] = useState<string[]>([]);
  const [error, setError] = useState("");

  const loadDoc = useCallback(async () => {
    const res = await fetch(`/api/production?brief=${briefId}`);
    if (res.ok) setDoc(await res.json());
  }, [briefId]);

  useEffect(() => {
    loadDoc().finally(() => setLoading(false));
  }, [loadDoc]);

  const handleImport = async () => {
    setImporting(true);
    setError("");
    try {
      const res = await fetch("/api/clips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ briefId }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Erro ao importar"); return; }
      await loadDoc();
    } finally {
      setImporting(false);
    }
  };

  const handleReset = async () => {
    if (!window.confirm("Apagar todos os clips deste brief (incluindo ficheiros renderizados) e re-importar da Secção B?")) return;
    setResetting(true);
    setError("");
    try {
      const res = await fetch(`/api/clips?briefId=${briefId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Erro ao apagar"); return; }
      await loadDoc();
    } finally {
      setResetting(false);
    }
  };

  const handleGenerate = async (clipId: string) => {
    setGeneratingId(clipId);
    setError("");
    try {
      const res = await fetch("/api/clips/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ briefId, clipId }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Erro ao gerar props"); return; }
      await loadDoc();
    } finally {
      setGeneratingId(null);
    }
  };

  const handleRender = async (clipId: string, isCustom = false) => {
    setRenderingId(clipId);
    setError("");
    try {
      const endpoint = isCustom ? "/api/clips/custom-render" : "/api/clips/render";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ briefId, clipId }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Erro ao renderizar"); return; }
      await loadDoc();
    } finally {
      setRenderingId(null);
    }
  };

  const handleRenderAll = async () => {
    setBatchRendering(true);
    setBatchLog([]);
    try {
      const res = await fetch("/api/clips/render-batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ briefId }),
      });
      if (!res.body) return;
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const parts = buf.split("\n\n");
        buf = parts.pop() ?? "";
        for (const part of parts) {
          const line = part.replace(/^data: /, "").trim();
          if (!line) continue;
          try {
            const ev = JSON.parse(line);
            if (ev.type === "clip_start") setBatchLog((l) => [...l, `[${ev.index}/${ev.total}] ${ev.elementId}…`]);
            if (ev.type === "clip_done") setBatchLog((l) => [...l, `  ✓ ${ev.clipId}`]);
            if (ev.type === "clip_error") setBatchLog((l) => [...l, `  ✗ ${ev.error?.slice(0, 80)}`]);
            if (ev.type === "done") setBatchLog((l) => [...l, `Concluído: ${ev.rendered} renderizados, ${ev.failed} erros`]);
          } catch { /* ignore */ }
        }
      }
    } finally {
      setBatchRendering(false);
      await loadDoc();
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-6 w-6 animate-spin text-zinc-500" />
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="p-8 text-center">
        <p className="text-sm text-muted-foreground">Brief não encontrado.</p>
        <Link href="/video" className="mt-2 text-xs underline">
          Voltar
        </Link>
      </div>
    );
  }

  const spec = doc.editingSpec?.currentJson;
  const clips = doc.clips ?? [];
  const elements = spec?.elements ?? [];
  const generatedCount = clips.filter((c) => c.status !== "pending").length;
  const renderedCount = clips.filter((c) => c.status === "rendered").length;

  const pairs: ElementWithClip[] = elements.map((el) => ({
    element: el,
    clip: clips.find((c) => c.elementId === el.id),
  }));

  const hasUngenerated = clips.some((c) => c.status === "pending");
  const hasGenerated = clips.some((c) => c.status === "generated");

  return (
    <div className="min-h-screen p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="mb-6 flex items-center gap-3">
        <Link href="/video">
          <Button variant="ghost" size="sm" className="gap-1.5 -ml-2">
            <ArrowLeft className="h-3.5 w-3.5" />
            Projetos
          </Button>
        </Link>
      </div>

      <div className="mb-6 flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-zinc-100">{doc.scriptTitle}</h1>
          <div className="mt-1 flex items-center gap-3 text-xs text-zinc-500">
            <span>{new Date(doc.dateGenerated).toLocaleDateString("pt-PT")}</span>
            {doc.platform && <span>{doc.platform}</span>}
            {spec && (
              <span className="flex items-center gap-1">
                <Layers className="h-3 w-3" />
                Visual System {spec.visualSystem}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {clips.length === 0 && spec && (
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              disabled={importing}
              onClick={handleImport}
            >
              {importing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Layers className="h-3.5 w-3.5" />
              )}
              Importar da Secção B ({elements.length})
            </Button>
          )}
          {clips.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              disabled={importing}
              onClick={handleImport}
            >
              {importing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Re-importar
            </Button>
          )}
          {clips.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5 text-red-400 border-red-500/30 hover:bg-red-500/10 hover:text-red-300"
              disabled={resetting || importing || batchRendering || !!renderingId}
              onClick={handleReset}
            >
              {resetting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
              Apagar e re-importar
            </Button>
          )}
          {hasGenerated && (
            <Button
              size="sm"
              className="gap-1.5 bg-zinc-700 hover:bg-zinc-600"
              disabled={!!renderingId || batchRendering}
              onClick={handleRenderAll}
            >
              {batchRendering ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Film className="h-3.5 w-3.5" />}
              {batchRendering ? "A renderizar…" : `Renderizar todos (${clips.filter((c) => c.status === "generated").length})`}
            </Button>
          )}
        </div>
      </div>

      {/* Progress summary */}
      {clips.length > 0 && (
        <div className="mb-5 flex items-center gap-4 text-xs text-zinc-500">
          <span>{clips.length} clips</span>
          <span>{generatedCount} com props</span>
          <span className={renderedCount > 0 ? "text-green-400" : ""}>
            {renderedCount} renderizados
          </span>
        </div>
      )}

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2">
          <AlertCircle className="h-3.5 w-3.5 text-red-400 shrink-0" />
          <p className="text-xs text-red-400">{error}</p>
        </div>
      )}

      {!spec && (
        <div className="rounded-xl border border-zinc-700/40 bg-zinc-900/40 p-10 text-center">
          <Layers className="h-8 w-8 mx-auto mb-2 text-zinc-600" />
          <p className="text-sm text-zinc-400">
            Este brief ainda não tem a Secção B (Editing Spec) gerada.
          </p>
          <Link href="/producao">
            <Button size="sm" variant="outline" className="mt-3">
              Ir para Produção
            </Button>
          </Link>
        </div>
      )}

      {spec && clips.length === 0 && (
        <div className="rounded-xl border border-zinc-700/40 bg-zinc-900/40 p-10 text-center">
          <Clapperboard className="h-8 w-8 mx-auto mb-2 text-zinc-600" />
          <p className="text-sm text-zinc-400">
            Clica em <strong>Importar da Secção B</strong> para criar os clips deste brief.
          </p>
        </div>
      )}

      {/* Clip rows */}
      {pairs.length > 0 && clips.length > 0 && (
        <div className="space-y-2">
          {pairs.map(({ element, clip }) => (
            <div
              key={element.id}
              className="rounded-xl border border-zinc-700/40 bg-zinc-900/30 p-4"
            >
              {/* Element header */}
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs text-zinc-400">{element.id}</span>
                    <KindBadge kind={element.kind} />
                    {element.suggestedTemplate && (
                      <span className="text-xs text-amber-400/70 border border-amber-500/20 rounded px-1.5 py-0.5">
                        sugerido: {element.suggestedTemplate}
                      </span>
                    )}
                    {clip && <StatusBadge status={clip.status} />}
                  </div>
                  <p className="text-xs text-zinc-500">
                    {element.startSec}s → {(element.startSec + element.durationSec).toFixed(1)}s
                    {" · "}
                    cena: {element.sceneRef}
                  </p>
                  <p className="text-xs text-zinc-400 leading-relaxed max-w-2xl">
                    {element.appearance}
                  </p>
                </div>

                {/* Actions */}
                {clip && (
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      className={`gap-1.5 h-7 text-xs ${editingId === element.id ? "border-zinc-500 text-zinc-200" : ""}`}
                      onClick={() => setEditingId(editingId === element.id ? null : element.id)}
                    >
                      <Pencil className="h-3 w-3" />
                      {editingId === element.id ? "Fechar" : "Editar"}
                    </Button>
                    {clip.status === "pending" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1.5 h-7 text-xs"
                        disabled={generatingId === clip.id}
                        onClick={() => handleGenerate(clip.id)}
                      >
                        {generatingId === clip.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Sparkles className="h-3 w-3" />
                        )}
                        Gerar props
                      </Button>
                    )}
                    {clip.status === "generated" && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1.5 h-7 text-xs"
                          disabled={generatingId === clip.id}
                          onClick={() => handleGenerate(clip.id)}
                        >
                          {generatingId === clip.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3 w-3" />
                          )}
                          Re-gerar
                        </Button>
                        <Button
                          size="sm"
                          className="gap-1.5 h-7 text-xs bg-zinc-700 hover:bg-zinc-600"
                          disabled={renderingId === clip.id}
                          onClick={() => handleRender(clip.id, !!clip.customTsx)}
                        >
                          {renderingId === clip.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Play className="h-3 w-3" />
                          )}
                          {clip.customTsx ? "Render TSX" : "Renderizar"}
                        </Button>
                      </>
                    )}
                    {clip.status === "rendered" && (
                      <>
                        {clip.outputFile && (
                          <a
                            href={clip.outputFile}
                            download
                            className="inline-flex items-center gap-1.5 rounded-md border border-green-500/30 bg-green-500/10 px-2.5 py-1 text-xs text-green-400 hover:bg-green-500/20 transition-colors"
                          >
                            <Download className="h-3 w-3" />
                            Download
                          </a>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1.5 h-7 text-xs"
                          disabled={renderingId === clip.id}
                          onClick={() => handleRender(clip.id, !!clip.customTsx)}
                        >
                          {renderingId === clip.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3 w-3" />
                          )}
                          Re-render
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Generated preview */}
              {clip?.status !== "pending" && (clip?.compositionId || clip?.customTsx) && (
                <div className="mt-3 flex items-start gap-3 rounded-lg bg-zinc-800/30 p-2.5 text-xs">
                  {clip.compositionId ? (
                    <>
                      <span className="text-zinc-500 shrink-0 pt-0.5">template:</span>
                      <span className="font-mono text-blue-400">{clip.compositionId}</span>
                    </>
                  ) : (
                    <>
                      <span className="text-zinc-500 shrink-0 pt-0.5">modo:</span>
                      <span className="text-amber-400">TSX custom</span>
                    </>
                  )}
                  {clip.durationInFrames && (
                    <span className="text-zinc-600">{(clip.durationInFrames / 30).toFixed(1)}s</span>
                  )}
                </div>
              )}

              {/* Error */}
              {clip?.lastError && (
                <div className="mt-2 flex items-center gap-1.5 text-xs text-red-400">
                  <AlertCircle className="h-3 w-3 shrink-0" />
                  <span className="font-mono">{clip.lastError.slice(0, 120)}</span>
                </div>
              )}

              {/* Editor (antes/depois de gerar).
                  key inclui o estado persistido do clip: quando o servidor muda
                  (Gerar props / Re-gerar / Guardar), o editor remonta e re-semeia
                  os campos a partir do clip.inputProps novo — sem isto o estado
                  local ficava preso ao valor inicial e divergia do render. */}
              {editingId === element.id && (
                <ClipEditor
                  key={`${clip?.id ?? element.id}:${clip?.status ?? "new"}:${clip?.compositionId ?? ""}:${clip?.durationInFrames ?? ""}:${JSON.stringify(clip?.inputProps ?? null)}`}
                  briefId={briefId}
                  element={element}
                  clip={clip}
                  onSaved={loadDoc}
                />
              )}
            </div>
          ))}

          {/* Elements not yet imported (editingSpec has more elements than clips) */}
          {elements.filter((el) => !clips.find((c) => c.elementId === el.id)).map((el) => (
            <div
              key={el.id}
              className="rounded-xl border border-dashed border-zinc-700/30 bg-zinc-900/10 p-4 opacity-50"
            >
              <div className="flex items-center gap-2 text-xs text-zinc-600">
                <span className="font-mono">{el.id}</span>
                <KindBadge kind={el.kind} />
                <span>— não importado</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Batch render log */}
      {batchLog.length > 0 && (
        <div className="mt-4 rounded-xl bg-zinc-900/60 border border-zinc-800 p-3">
          <p className="text-xs text-zinc-500 mb-1.5 font-medium">Log de renderização</p>
          <div className="font-mono text-xs text-zinc-400 space-y-0.5 max-h-32 overflow-y-auto">
            {batchLog.map((l, i) => <div key={i}>{l}</div>)}
          </div>
        </div>
      )}

      {/* Script excerpt */}
      {doc.finalScript?.text && (
        <details className="mt-6">
          <summary className="cursor-pointer text-xs text-zinc-600 hover:text-zinc-400 transition-colors">
            Script Final (referência)
          </summary>
          <pre className="mt-2 text-xs text-zinc-500 font-mono whitespace-pre-wrap leading-relaxed bg-zinc-900/40 rounded-lg p-3 max-h-48 overflow-y-auto">
            {doc.finalScript.text}
          </pre>
        </details>
      )}
    </div>
  );
}
