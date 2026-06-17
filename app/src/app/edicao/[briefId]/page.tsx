"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Upload, Mic, ListChecks, Eye, CheckCircle2, Film, ArrowLeft,
  RefreshCw, Download, AlertCircle, ChevronDown, ChevronUp, Loader2, Play,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import type { EditPipelineStage, BriefDocument } from "@/lib/types";

type RunStage = "transcribe" | "preview" | "final";

interface StageInfo {
  id: EditPipelineStage;
  label: string;
  icon: React.ReactNode;
  description: string;
}

const STAGES: StageInfo[] = [
  { id: "uploaded", label: "Upload", icon: <Upload className="h-4 w-4" />, description: "Carrega os clips filmados" },
  { id: "transcribed", label: "Transcrição", icon: <Mic className="h-4 w-4" />, description: "faster-whisper PT-PT → words.json" },
  { id: "linted", label: "Plano", icon: <ListChecks className="h-4 w-4" />, description: "Claude gera plano → align → lint" },
  { id: "preview", label: "Preview", icon: <Eye className="h-4 w-4" />, description: "Render 720p para revisão" },
  { id: "approved", label: "Aprovação", icon: <CheckCircle2 className="h-4 w-4" />, description: "Confirma o plano antes do final" },
  { id: "final", label: "Final", icon: <Film className="h-4 w-4" />, description: "Render 1080×1920 definitivo" },
];

const STAGE_ORDER: EditPipelineStage[] = ["idle", "uploaded", "transcribed", "planned", "linted", "preview", "approved", "final"];

function stageIndex(s: EditPipelineStage) {
  return STAGE_ORDER.indexOf(s);
}

export default function EdicaoBriefPage({ params }: { params: Promise<{ briefId: string }> }) {
  const { briefId } = use(params);

  const [brief, setBrief] = useState<BriefDocument | null>(null);
  const [stage, setStage] = useState<EditPipelineStage>("idle");
  const [errors, setErrors] = useState<string[]>([]);
  const [log, setLog] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [plan, setPlan] = useState<unknown[]>([]);
  const [planText, setPlanText] = useState("");
  const [planEditing, setPlanEditing] = useState(false);
  const [planSaving, setPlanSaving] = useState(false);
  const [planGenerating, setPlanGenerating] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [finalUrl, setFinalUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const logEndRef = useRef<HTMLDivElement>(null);

  const loadState = useCallback(async () => {
    const [briefRes, planRes] = await Promise.all([
      fetch(`/api/production?brief=${briefId}`).then((r) => r.json()).catch(() => ({})),
      fetch(`/api/edit/plan?briefId=${briefId}`).then((r) => r.json()).catch(() => ({})),
    ]);

    if (briefRes.brief) {
      setBrief(briefRes.brief);
      const ep = briefRes.brief.editPipeline;
      setStage(ep?.stage ?? "idle");
      setErrors(ep?.errors ?? []);
    }

    if (planRes.plan) {
      setPlan(planRes.plan);
      setPlanText(JSON.stringify(planRes.plan, null, 2));
    }

    // Check for preview/final files
    const s = briefRes.brief?.editPipeline?.stage ?? "idle";
    if (stageIndex(s) >= stageIndex("preview")) {
      setPreviewUrl(`/edits/${briefId}/preview_720p.mp4`);
    }
    if (s === "final") {
      setFinalUrl(`/edits/${briefId}/final_1080p.mp4`);
    }
  }, [briefId]);

  useEffect(() => { loadState(); }, [loadState]);

  useEffect(() => {
    if (showLog) logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [log, showLog]);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files?.length) return;
    setRunning(true);
    setLog([]);

    const fd = new FormData();
    fd.append("briefId", briefId);
    for (const f of Array.from(files)) fd.append("clips[]", f);

    try {
      const r = await fetch("/api/edit/upload", { method: "POST", body: fd });
      const d = await r.json();
      setLog(d.log ?? []);
      if (r.ok) {
        setStage("uploaded");
        await loadState();
      } else {
        setErrors([d.error ?? "Upload failed"]);
      }
    } finally {
      setRunning(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function runStages(stages: RunStage[]) {
    setRunning(true);
    setLog([]);
    setShowLog(true);

    try {
      const res = await fetch("/api/edit/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ briefId, stages }),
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
            if (ev.type === "log") setLog((l) => [...l, ev.line]);
            if (ev.type === "stage_done") {
              if (ev.previewFile) setPreviewUrl(ev.previewFile);
              if (ev.finalFile) setFinalUrl(ev.finalFile);
            }
            if (ev.type === "error") setErrors((e) => [...e, ev.error]);
          } catch { /* ignore */ }
        }
      }
    } finally {
      setRunning(false);
      await loadState();
    }
  }

  async function generatePlan() {
    setPlanGenerating(true);
    setLog([]);
    try {
      const r = await fetch("/api/edit/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ briefId }),
      });
      const d = await r.json();
      setLog(d.log ?? []);
      if (r.ok && d.plan) {
        setPlan(d.plan);
        setPlanText(JSON.stringify(d.plan, null, 2));
        await loadState();
      }
    } finally {
      setPlanGenerating(false);
    }
  }

  async function savePlan() {
    setPlanSaving(true);
    try {
      const parsed = JSON.parse(planText);
      const r = await fetch("/api/edit/plan", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ briefId, plan: parsed }),
      });
      if (r.ok) {
        setPlanEditing(false);
        await loadState();
      }
    } catch {
      /* parse error — leave in edit mode */
    } finally {
      setPlanSaving(false);
    }
  }

  async function approve() {
    const r = await fetch("/api/edit/approve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ briefId }),
    });
    if (r.ok) {
      setStage("approved");
      await loadState();
    }
  }

  const currentIdx = stageIndex(stage);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/edicao">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4 mr-1" /> Edição
          </Button>
        </Link>
        <div>
          <h1 className="text-xl font-semibold line-clamp-1">{brief?.scriptTitle ?? briefId}</h1>
          <p className="text-xs text-muted-foreground">Edição Completa</p>
        </div>
      </div>

      {/* Stage timeline */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {STAGES.map((s, i) => {
          const idx = STAGE_ORDER.indexOf(s.id);
          const done = currentIdx >= idx;
          const active = currentIdx === idx || (s.id === "linted" && (stage === "planned" || stage === "linted"));
          return (
            <div
              key={s.id}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs whitespace-nowrap ${
                done
                  ? "bg-primary/20 text-primary border border-primary/30"
                  : "bg-muted/20 text-muted-foreground border border-border"
              }`}
            >
              {s.icon}
              {s.label}
            </div>
          );
        })}
      </div>

      {/* Errors */}
      {errors.length > 0 && (
        <Card className="glass border-0 border-l-4 border-red-500">
          <CardContent className="py-3 space-y-1">
            {errors.slice(-3).map((e, i) => (
              <div key={i} className="flex items-start gap-2 text-xs text-red-400">
                <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span className="font-mono">{e}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Stage 1: Upload */}
      <Card className="glass border-0">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Upload className="h-4 w-4" /> 1. Upload de Clips
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {stageIndex(stage) >= stageIndex("uploaded") ? (
            <div className="flex items-center gap-2 text-sm text-green-400">
              <CheckCircle2 className="h-4 w-4" /> source.mp4 pronto
            </div>
          ) : null}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="video/*"
            className="hidden"
            onChange={handleUpload}
          />
          <Button
            onClick={() => fileInputRef.current?.click()}
            disabled={running}
            size="sm"
            variant={stageIndex(stage) >= stageIndex("uploaded") ? "outline" : "default"}
          >
            {running ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Upload className="h-4 w-4 mr-1" />}
            {stageIndex(stage) >= stageIndex("uploaded") ? "Substituir clips" : "Carregar clips"}
          </Button>
          <p className="text-xs text-muted-foreground">
            Seleciona os clips na ordem do guião de filmagem. Serão concatenados automaticamente.
          </p>
        </CardContent>
      </Card>

      {/* Stage 2: Transcribe */}
      <Card className={`glass border-0 ${stageIndex(stage) < stageIndex("uploaded") ? "opacity-50 pointer-events-none" : ""}`}>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Mic className="h-4 w-4" /> 2. Transcrição
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {stageIndex(stage) >= stageIndex("transcribed") ? (
            <div className="flex items-center gap-2 text-sm text-green-400">
              <CheckCircle2 className="h-4 w-4" /> words.json pronto
            </div>
          ) : null}
          <Button
            onClick={() => runStages(["transcribe" as RunStage])}
            disabled={running || stageIndex(stage) < stageIndex("uploaded")}
            size="sm"
            variant={stageIndex(stage) >= stageIndex("transcribed") ? "outline" : "default"}
          >
            {running ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Mic className="h-4 w-4 mr-1" />}
            {stageIndex(stage) >= stageIndex("transcribed") ? "Re-transcrever" : "Transcrever"}
          </Button>
          <p className="text-xs text-muted-foreground">
            faster-whisper model medium, PT-PT. ~30s para 1 min de vídeo.
          </p>
        </CardContent>
      </Card>

      {/* Stage 3: Plan */}
      <Card className={`glass border-0 ${stageIndex(stage) < stageIndex("transcribed") ? "opacity-50 pointer-events-none" : ""}`}>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm flex items-center gap-2">
              <ListChecks className="h-4 w-4" /> 3. Plano de B-roll
            </CardTitle>
            <div className="flex gap-2">
              {plan.length > 0 && !planEditing && (
                <Button onClick={() => setPlanEditing(true)} size="sm" variant="outline">
                  Editar
                </Button>
              )}
              <Button
                onClick={generatePlan}
                disabled={planGenerating || stageIndex(stage) < stageIndex("transcribed")}
                size="sm"
                variant={plan.length > 0 ? "outline" : "default"}
              >
                {planGenerating ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <RefreshCw className="h-4 w-4 mr-1" />}
                {plan.length > 0 ? "Regenerar" : "Gerar plano"}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {stageIndex(stage) >= stageIndex("linted") && !planEditing && (
            <div className="flex items-center gap-2 text-sm text-green-400">
              <CheckCircle2 className="h-4 w-4" /> Plano validado — {plan.length} beats
            </div>
          )}
          {planEditing && (
            <div className="space-y-2">
              <Textarea
                value={planText}
                onChange={(e) => setPlanText(e.target.value)}
                className="font-mono text-xs h-64"
              />
              <div className="flex gap-2">
                <Button onClick={savePlan} disabled={planSaving} size="sm">
                  {planSaving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
                  Guardar + validar
                </Button>
                <Button onClick={() => { setPlanEditing(false); setPlanText(JSON.stringify(plan, null, 2)); }} size="sm" variant="outline">
                  Cancelar
                </Button>
              </div>
            </div>
          )}
          {plan.length > 0 && !planEditing && (
            <div className="space-y-1.5">
              {plan.slice(0, 6).map((beat: unknown, i) => {
                const b = beat as Record<string, unknown>;
                return (
                  <div key={i} className="rounded-lg bg-muted/20 px-3 py-2 text-xs font-mono">
                    <span className="text-primary">[{String(b.kind ?? "?")}]</span>{" "}
                    <span className="text-muted-foreground">{String(b.start_sec ?? 0).slice(0, 5)}s–{String(b.end_sec ?? 0).slice(0, 5)}s</span>{" "}
                    {String(b.speech_anchor ?? b.id ?? "")}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Stage 4: Preview */}
      <Card className={`glass border-0 ${stageIndex(stage) < stageIndex("linted") ? "opacity-50 pointer-events-none" : ""}`}>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Eye className="h-4 w-4" /> 4. Preview
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {previewUrl ? (
            <video
              src={previewUrl}
              controls
              className="rounded-lg w-full max-w-xs mx-auto"
              style={{ maxHeight: "400px" }}
            />
          ) : null}
          <Button
            onClick={() => runStages(["preview"])}
            disabled={running || stageIndex(stage) < stageIndex("linted")}
            size="sm"
            variant={previewUrl ? "outline" : "default"}
          >
            {running ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Play className="h-4 w-4 mr-1" />}
            {previewUrl ? "Re-renderizar preview" : "Gerar preview 720p"}
          </Button>
        </CardContent>
      </Card>

      {/* Stage 5: Approve */}
      <Card className={`glass border-0 ${stageIndex(stage) < stageIndex("preview") ? "opacity-50 pointer-events-none" : ""}`}>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" /> 5. Aprovar
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {stageIndex(stage) >= stageIndex("approved") ? (
            <div className="flex items-center gap-2 text-sm text-green-400">
              <CheckCircle2 className="h-4 w-4" /> Aprovado — render final desbloqueado
            </div>
          ) : (
            <Button
              onClick={approve}
              disabled={stageIndex(stage) < stageIndex("preview")}
              size="sm"
            >
              <CheckCircle2 className="h-4 w-4 mr-1" /> Aprovar plano
            </Button>
          )}
          <p className="text-xs text-muted-foreground">
            Confirma o plano de b-roll antes de renderizar o final. Não reversível por ora.
          </p>
        </CardContent>
      </Card>

      {/* Stage 6: Final */}
      <Card className={`glass border-0 ${stageIndex(stage) < stageIndex("approved") ? "opacity-50 pointer-events-none" : ""}`}>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Film className="h-4 w-4" /> 6. Final 1080p
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {finalUrl ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm text-green-400">
                <CheckCircle2 className="h-4 w-4" /> Final pronto
              </div>
              <a href={finalUrl} download>
                <Button size="sm" variant="outline">
                  <Download className="h-4 w-4 mr-1" /> Download 1080p
                </Button>
              </a>
            </div>
          ) : null}
          <Button
            onClick={() => runStages(["final"])}
            disabled={running || stageIndex(stage) < stageIndex("approved")}
            size="sm"
            variant={finalUrl ? "outline" : "default"}
          >
            {running ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Film className="h-4 w-4 mr-1" />}
            {finalUrl ? "Re-renderizar" : "Renderizar final"}
          </Button>
        </CardContent>
      </Card>

      {/* Log panel */}
      {log.length > 0 && (
        <Card className="glass border-0">
          <CardHeader className="pb-1">
            <button
              onClick={() => setShowLog(!showLog)}
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors w-full text-left"
            >
              {showLog ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              Log ({log.length} linhas)
            </button>
          </CardHeader>
          {showLog && (
            <CardContent>
              <div className="bg-black/40 rounded-lg p-3 max-h-60 overflow-y-auto font-mono text-xs space-y-0.5">
                {log.map((l, i) => (
                  <div key={i} className="text-muted-foreground">{l}</div>
                ))}
                <div ref={logEndRef} />
              </div>
            </CardContent>
          )}
        </Card>
      )}
    </div>
  );
}
