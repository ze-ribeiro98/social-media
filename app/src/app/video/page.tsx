"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import {
  Video, Upload, CheckCircle2, FileVideo, Music, Loader2, AlertCircle,
  ChevronRight, Sparkles, X, Search, Eye, Download, Play, RefreshCw,
  FileText, Layers, Code2, Clapperboard, Plus, Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MarkdownContent } from "@/components/markdown-content";
import type { ProductionBrief, ProductionRefinement, Video as VideoRecord } from "@/lib/types";
import { isAnalyzed } from "@/lib/types";

type BriefWithRefinements = ProductionBrief & { refinements: ProductionRefinement[] };
type StepStatus = "idle" | "loading" | "done" | "error";

// 6-step pipeline (Media absorbed into Storyboard)
const STEPS = [
  { id: "capture",    label: "Referências",       icon: Sparkles,    desc: "Estilo dos concorrentes" },
  { id: "design",     label: "Design",            icon: Layers,      desc: "Identidade visual" },
  { id: "script",     label: "Script",            icon: FileText,    desc: "Confirmar texto" },
  { id: "storyboard", label: "Média",             icon: Clapperboard,desc: "Clips + áudio" },
  { id: "build",      label: "Build",             icon: Code2,       desc: "Composições HTML" },
  { id: "render",     label: "Render",            icon: Video,       desc: "Exportar MP4" },
] as const;

type StepId = typeof STEPS[number]["id"];

interface ClipSlot { slotName: string; description: string }
interface SfxEntry { id: string; file?: File; funcao: string; quando: string }

function getLatestVersion(brief: BriefWithRefinements) {
  if (!brief.refinements.length) return brief;
  return [...brief.refinements].sort((a, b) => b.version - a.version)[0];
}

function formatViews(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return String(n);
}

// Parse clip slots from Section B (editingSpec) and the filming guide.
// Handles both:
//   • Old detailed format:  src="clip_01_hook.mp4" inside code blocks
//   • Filming guide table:  | clip_1.mp4 | 6s | 3 | "O que fazer" | ...
function parseClipsFromBrief(filmingGuide: string, editingSpec: string): ClipSlot[] {
  const result: ClipSlot[] = [];
  const seen = new Set<string>();

  // 1. filming guide table rows
  for (const line of filmingGuide.split("\n")) {
    const cells = line.split("|").map(c => c.trim()).filter(Boolean);
    if (cells.length >= 2 && /^clip_[\w-]+\.mp4$/i.test(cells[0])) {
      const key = cells[0].toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        const description = (cells[3] || cells[1] || "").replace(/^["']|["']$/g, "").trim();
        result.push({ slotName: key, description });
      }
    }
  }

  // 2. editingSpec — src="clip_*.mp4" inside code blocks (old detailed format)
  for (const m of editingSpec.matchAll(/src="(clip[\w_-]+\.mp4)"/gi)) {
    const key = m[1].toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      // grab heading: ### CLIP N — DESCRIPTION above the src line
      const before = editingSpec.slice(Math.max(0, editingSpec.indexOf(m[0]) - 300), editingSpec.indexOf(m[0]));
      const heading = before.match(/###\s*(?:CLIP\s*\d+\s*[—\-]\s*)?(.+)$/m);
      result.push({ slotName: key, description: heading ? heading[1].trim() : "" });
    }
  }

  // 3. broad fallback — any clip_*.mp4 mention in either field
  if (!result.length) {
    for (const text of [filmingGuide, editingSpec]) {
      for (const m of text.matchAll(/\b(clip_[\w_-]+\.mp4)\b/gi)) {
        const key = m[1].toLowerCase();
        if (!seen.has(key)) { seen.add(key); result.push({ slotName: key, description: "" }); }
      }
    }
  }

  return result.sort((a, b) => {
    const na = parseInt(a.slotName.match(/\d+/)?.[0] || "0");
    const nb = parseInt(b.slotName.match(/\d+/)?.[0] || "0");
    return na - nb;
  });
}

// ── Stepper header ────────────────────────────────────────────────────────────

function Stepper({ current, statuses }: { current: number; statuses: Record<StepId, StepStatus> }) {
  return (
    <div className="flex items-center gap-0 overflow-x-auto pb-1">
      {STEPS.map((step, i) => {
        const status = statuses[step.id];
        const isActive = i === current;
        const isDone = status === "done";
        const isError = status === "error";
        const Icon = step.icon;
        return (
          <div key={step.id} className="flex items-center shrink-0">
            <div className={`flex items-center gap-1.5 px-3 py-2 rounded-lg transition-colors ${
              isActive ? "bg-purple-500/15 text-purple-300" :
              isDone ? "text-emerald-400/70" :
              isError ? "text-red-400/70" :
              "text-muted-foreground/40"
            }`}>
              <div className={`h-5 w-5 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${
                isDone ? "bg-emerald-500/20" : isError ? "bg-red-500/20" : isActive ? "bg-purple-500/20" : "bg-white/[0.06]"
              }`}>
                {isDone ? <CheckCircle2 className="h-3 w-3" /> : isError ? <AlertCircle className="h-3 w-3" /> : <Icon className="h-3 w-3" />}
              </div>
              <div className="hidden sm:block">
                <p className="text-xs font-medium leading-none">{step.label}</p>
                <p className="text-[10px] text-muted-foreground/50 mt-0.5">{step.desc}</p>
              </div>
            </div>
            {i < STEPS.length - 1 && (
              <ChevronRight className="h-3.5 w-3.5 text-white/[0.12] shrink-0 mx-0.5" />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Video picker dialog ───────────────────────────────────────────────────────

function VideoPicker({ libraryVideos, selected, onChange, maxSelections = 3 }: {
  libraryVideos: VideoRecord[];
  selected: VideoRecord[];
  onChange: (videos: VideoRecord[]) => void;
  maxSelections?: number;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const filtered = libraryVideos.filter(v =>
    !search || v.creator.toLowerCase().includes(search.toLowerCase()) || v.category.toLowerCase().includes(search.toLowerCase())
  );

  const toggle = (v: VideoRecord) => {
    if (selected.some(s => s.id === v.id)) {
      onChange(selected.filter(s => s.id !== v.id));
    } else if (selected.length < maxSelections) {
      onChange([...selected, v]);
    }
  };

  return (
    <>
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          {selected.map(v => (
            <div key={v.id} className="flex items-center gap-2 rounded-lg border border-violet-500/20 bg-violet-500/[0.06] px-2.5 py-1.5 text-xs">
              <span className="text-violet-300 font-medium">@{v.creator}</span>
              <span className="text-muted-foreground/60">{formatViews(v.views)}</span>
              <button onClick={() => toggle(v)} className="text-muted-foreground/40 hover:text-muted-foreground">
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
          {selected.length < maxSelections && (
            <Button size="sm" variant="outline" className="h-7 text-xs gap-1.5 border-dashed" onClick={() => { setOpen(true); setSearch(""); }}>
              <Sparkles className="h-3 w-3" /> Adicionar referência
            </Button>
          )}
        </div>
        {selected.length === 0 && (
          <p className="text-xs text-muted-foreground/50">Selecciona 1-{maxSelections} vídeos analisados como referência de estilo</p>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-sm">Seleccionar referências ({selected.length}/{maxSelections})</DialogTitle>
          </DialogHeader>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground/50" />
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Pesquisar por criador ou categoria..." className="pl-9 h-9 text-sm" />
          </div>
          <div className="flex-1 overflow-y-auto space-y-1 pr-1">
            {filtered.map(v => {
              const isSel = selected.some(s => s.id === v.id);
              return (
                <button key={v.id} type="button" onClick={() => toggle(v)}
                  className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${isSel ? "bg-violet-500/10 border border-violet-500/20" : "hover:bg-white/[0.05]"}`}>
                  {v.thumbnail ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/api/proxy-image?url=${encodeURIComponent(v.thumbnail)}`} alt="" className="w-8 shrink-0 rounded-md object-cover aspect-[9/16]" />
                  ) : (
                    <div className="w-8 shrink-0 rounded-md bg-white/[0.05] aspect-[9/16]" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">@{v.creator}</p>
                    <p className="text-xs text-muted-foreground/60 truncate">{v.category}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {isSel && <CheckCircle2 className="h-3.5 w-3.5 text-violet-400 mr-1" />}
                    <Eye className="h-3 w-3 text-muted-foreground/40" />
                    <span className="text-xs text-muted-foreground/60">{formatViews(v.views)}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ── Beat preview (scaled 9:16) ────────────────────────────────────────────────

const PREVIEW_W = 270;
const PREVIEW_H = Math.round(PREVIEW_W * 16 / 9); // 480
const PREVIEW_SCALE = PREVIEW_W / 1080;

function BeatPreview({ sid, beatNum }: { sid: string; beatNum: number }) {
  const [show, setShow] = useState(false);
  return (
    <div className="rounded-lg border border-white/[0.08] overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-white/[0.03]">
        <span className="text-xs text-muted-foreground font-medium">Beat {beatNum}</span>
        <Button size="sm" variant="ghost" className="h-6 text-xs px-2" onClick={() => setShow(v => !v)}>
          <Play className="h-3 w-3 mr-1" /> {show ? "Fechar" : "Preview"}
        </Button>
      </div>
      {show && (
        <div
          style={{ width: PREVIEW_W, height: PREVIEW_H, overflow: "hidden", position: "relative", background: "#000" }}
        >
          <iframe
            src={`/api/hyperframes/session/${sid}/preview/${beatNum}`}
            style={{
              width: 1080,
              height: 1920,
              transform: `scale(${PREVIEW_SCALE})`,
              transformOrigin: "top left",
              border: "none",
              pointerEvents: "none",
            }}
            title={`Beat ${beatNum} preview`}
          />
        </div>
      )}
    </div>
  );
}

// ── File upload row ───────────────────────────────────────────────────────────

function FileUploadRow({ icon: Icon, label, description, uploaded, accept, onUpload, onRemove }: {
  icon: React.ElementType;
  label: string;
  description?: string;
  uploaded?: File;
  accept: string;
  onUpload: (file: File) => void;
  onRemove?: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="flex items-start gap-3 py-2.5 px-3 rounded-lg border border-white/[0.10] bg-white/[0.03]">
      <div className={`h-7 w-7 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${uploaded ? "bg-emerald-500/15" : "bg-white/[0.06]"}`}>
        {uploaded ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> : <Icon className="h-3.5 w-3.5 text-muted-foreground" />}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium font-mono">{label}</p>
        {description && <p className="text-xs text-muted-foreground/50 mt-0.5 leading-relaxed">{description}</p>}
        {uploaded && <p className="text-xs text-emerald-400/70 mt-0.5 truncate">{uploaded.name}</p>}
      </div>
      <input ref={ref} type="file" accept={accept} className="hidden"
        onChange={e => { const f = e.target.files?.[0]; if (f) onUpload(f); }} />
      <div className="flex gap-1 shrink-0 mt-0.5">
        <Button variant="outline" size="sm" className="h-7 text-xs px-2" onClick={() => ref.current?.click()}>
          {uploaded ? <><RefreshCw className="h-3 w-3 mr-1" />Trocar</> : <><Upload className="h-3 w-3 mr-1" />Upload</>}
        </Button>
        {uploaded && onRemove && (
          <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-muted-foreground/40 hover:text-red-400" onClick={onRemove}>
            <Trash2 className="h-3 w-3" />
          </Button>
        )}
      </div>
    </div>
  );
}

// ── Step panel wrapper ────────────────────────────────────────────────────────

function StepPanel({ title, stepNum, status, children }: {
  title: string; stepNum: number; status: StepStatus; children: React.ReactNode;
}) {
  return (
    <Card className="border-white/[0.06]">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <div className={`h-5 w-5 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
            status === "done" ? "bg-emerald-500/20 text-emerald-400" :
            status === "error" ? "bg-red-500/20 text-red-400" :
            status === "loading" ? "bg-purple-500/20 text-purple-400" :
            "bg-white/[0.08] text-white/40"
          }`}>
            {status === "done" ? <CheckCircle2 className="h-3 w-3" /> :
             status === "error" ? <AlertCircle className="h-3 w-3" /> :
             <span>{stepNum}</span>}
          </div>
          <p className="text-sm font-medium">{title}</p>
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

// ── Section divider ───────────────────────────────────────────────────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/50 mt-5 mb-2">{children}</p>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function VideoPage() {
  const [briefs, setBriefs] = useState<BriefWithRefinements[]>([]);
  const [selected, setSelected] = useState<BriefWithRefinements | null>(null);
  const [libraryVideos, setLibraryVideos] = useState<VideoRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Wizard state
  const [currentStep, setCurrentStep] = useState(0);
  const [stepStatuses, setStepStatuses] = useState<Record<StepId, StepStatus>>({
    capture: "idle", design: "idle", script: "idle", storyboard: "idle", build: "idle", render: "idle",
  });

  const [sid, setSid] = useState<string | null>(null);

  // Step 0 — Capture
  const [styleRefs, setStyleRefs] = useState<VideoRecord[]>([]);

  // Step 1 — Design
  const [designMd, setDesignMd] = useState("");

  // Step 2 — Script
  const [scriptText, setScriptText] = useState("");

  // Step 3 — Storyboard + Media
  const [storyboardMd, setStoryboardMd] = useState("");
  const [clipFiles, setClipFiles] = useState<Record<string, File>>({});
  const [sfxEntries, setSfxEntries] = useState<SfxEntry[]>([]);
  const [bgmFile, setBgmFile] = useState<File | null>(null);
  const [bgmInstrucao, setBgmInstrucao] = useState("");
  const [mediaUploading, setMediaUploading] = useState(false);
  const [mediaError, setMediaError] = useState("");

  // Step 4 — Build
  const [buildLog, setBuildLog] = useState<{ beatNum: number; status: "loading" | "done" | "error"; error?: string }[]>([]);
  const [builtBeats, setBuiltBeats] = useState(0);

  // Step 5 — Render
  const [jobId, setJobId] = useState<string | null>(null);
  const [renderPercent, setRenderPercent] = useState(0);
  const [renderError, setRenderError] = useState<string | null>(null);
  const hfPollRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setStepStatus = useCallback((step: StepId, status: StepStatus) => {
    setStepStatuses(prev => ({ ...prev, [step]: status }));
  }, []);

  useEffect(() => {
    fetch("/api/production?list=briefs")
      .then(r => r.json())
      .then((data: BriefWithRefinements[]) => {
        const ready = data.filter(b => b.readyForVideo);
        setBriefs(ready);
        if (ready.length > 0) selectBriefData(ready[0]);
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetch("/api/videos")
      .then(r => r.json())
      .then((vs: VideoRecord[]) => setLibraryVideos(vs.filter(isAnalyzed)));
  }, []);

  useEffect(() => () => { if (hfPollRef.current) clearTimeout(hfPollRef.current); }, []);

  function selectBriefData(b: BriefWithRefinements) {
    const latest = getLatestVersion(b);
    setSelected(b);
    setSid(null);
    setCurrentStep(0);
    setStepStatuses({ capture: "idle", design: "idle", script: "idle", storyboard: "idle", build: "idle", render: "idle" });
    setStyleRefs([]);
    setDesignMd("");
    setStoryboardMd("");
    setClipFiles({});
    setSfxEntries([]);
    setBgmFile(null);
    setBgmInstrucao("");
    setBuildLog([]);
    setBuiltBeats(0);
    setJobId(null);
    setRenderPercent(0);
    setRenderError(null);
    setScriptText(latest.scriptReescrito ?? "");
  }

  const selectBrief = (b: BriefWithRefinements) => selectBriefData(b);

  // ── Derived: clip slots from Secção B (editingSpec) + filming guide ──────

  const clipSlots: ClipSlot[] = selected
    ? parseClipsFromBrief(
        getLatestVersion(selected).filmingGuide ?? "",
        getLatestVersion(selected).editingSpec ?? ""
      )
    : [];

  // ── Step handlers ──────────────────────────────────────────────────────────

  const handleCapture = useCallback(async () => {
    if (!selected) return;
    setStepStatus("capture", "loading");
    try {
      const latest = getLatestVersion(selected);
      const sessionRes = await fetch("/api/hyperframes/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          briefId: selected.id,
          scriptTitle: selected.scriptTitle,
          script: latest.scriptReescrito ?? "",
          creativeBrief: latest.editingSpec ?? "",
          filmingGuide: latest.filmingGuide ?? "",
        }),
      });
      const { sid: newSid } = await sessionRes.json();
      setSid(newSid);
      setStepStatus("capture", "done");
      setCurrentStep(1);
    } catch {
      setStepStatus("capture", "error");
    }
  }, [selected, setStepStatus]);

  const handleGenerateDesign = useCallback(async () => {
    if (!sid) return;
    setStepStatus("design", "loading");
    try {
      const res = await fetch(`/api/hyperframes/session/${sid}/design`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          captures: styleRefs.map(v => ({ creator: v.creator, views: v.views, analysis: v.analysis, visualAnalysis: v.visualAnalysis })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setDesignMd(data.design);
      setStepStatus("design", "idle"); // keep idle so user edits and confirms
    } catch {
      setStepStatus("design", "error");
    }
  }, [sid, styleRefs, setStepStatus]);

  const handleConfirmDesign = useCallback(async () => {
    if (!sid || !designMd.trim()) return;
    setStepStatus("design", "loading");
    try {
      await fetch(`/api/hyperframes/session/${sid}/design`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ design: designMd }),
      });
      setStepStatus("design", "done");
      setCurrentStep(2);
    } catch {
      setStepStatus("design", "error");
    }
  }, [sid, designMd, setStepStatus]);

  const handleScript = useCallback(async () => {
    if (!sid || !scriptText.trim()) return;
    setStepStatus("script", "loading");
    try {
      await fetch(`/api/hyperframes/session/${sid}/script`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ script: scriptText }),
      });
      setStepStatus("script", "done");
      setCurrentStep(3);
    } catch {
      setStepStatus("script", "error");
    }
  }, [sid, scriptText, setStepStatus]);

  const handleSubmitMedia = useCallback(async () => {
    if (!sid) return;
    setStepStatus("storyboard", "loading");
    setMediaUploading(true);
    setMediaError("");
    try {
      // 1. Generate storyboard silently (needed by Build step)
      if (!storyboardMd) {
        const sbRes = await fetch(`/api/hyperframes/session/${sid}/storyboard`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ targetDuration: selected?.targetDuration ?? "60s" }),
        });
        const sbData = await sbRes.json();
        if (sbRes.ok) setStoryboardMd(sbData.storyboard ?? "");
        // non-fatal if storyboard fails — build will error but upload proceeds
      }

      // 2. Upload files if any
      const hasFiles = Object.keys(clipFiles).length > 0 || sfxEntries.some(s => s.file) || bgmFile;
      if (hasFiles) {
        const form = new FormData();
        for (const [slotName, file] of Object.entries(clipFiles)) {
          form.append(slotName, file, slotName);
        }
        sfxEntries.forEach((sfx, i) => {
          if (sfx.file) form.append(`sfx_${i + 1}.mp3`, sfx.file, `sfx_${i + 1}.mp3`);
        });
        if (bgmFile) form.append("bgm.mp3", bgmFile, "bgm.mp3");
        const uploadRes = await fetch(`/api/hyperframes/session/${sid}/media`, { method: "POST", body: form });
        if (!uploadRes.ok) throw new Error("Falha no upload dos ficheiros");
      }

      // 3. Save manifest with SFX/BGM descriptions
      const manifest = {
        clips: Object.keys(clipFiles).map(s => ({ slot: s, uploaded: true })),
        sfx: sfxEntries
          .filter(s => s.file || s.funcao || s.quando)
          .map((s, i) => ({ filename: `sfx_${i + 1}.mp3`, funcao: s.funcao, quando: s.quando })),
        bgm: (bgmFile || bgmInstrucao) ? { filename: "bgm.mp3", instrucao: bgmInstrucao } : null,
      };
      await fetch(`/api/hyperframes/session/${sid}/manifest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(manifest),
      });

      setStepStatus("storyboard", "done");
      setCurrentStep(4);
    } catch (e) {
      setMediaError((e as Error).message);
      setStepStatus("storyboard", "error");
    } finally {
      setMediaUploading(false);
    }
  }, [sid, selected, storyboardMd, clipFiles, sfxEntries, bgmFile, bgmInstrucao, setStepStatus]);

  const handleBuild = useCallback(async () => {
    if (!sid) return;
    setStepStatus("build", "loading");
    setBuildLog([]);
    setBuiltBeats(0);
    try {
      const res = await fetch(`/api/hyperframes/session/${sid}/build`, { method: "POST" });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error ?? "Erro no build");
      }
      const reader = res.body?.getReader();
      if (!reader) throw new Error("Stream not available");
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        for (const line of decoder.decode(value).split("\n")) {
          if (!line.startsWith("data: ")) continue;
          const evt = JSON.parse(line.slice(6));
          if (evt.type === "beat_start") {
            setBuildLog(prev => [...prev, { beatNum: evt.beatNum, status: "loading" }]);
          } else if (evt.type === "beat_done") {
            setBuildLog(prev => prev.map(b => b.beatNum === evt.beatNum ? { ...b, status: "done" } : b));
            setBuiltBeats(n => n + 1);
          } else if (evt.type === "beat_error") {
            setBuildLog(prev => prev.map(b => b.beatNum === evt.beatNum ? { ...b, status: "error", error: evt.error } : b));
          } else if (evt.type === "done") {
            setStepStatus("build", "done");
            setCurrentStep(5);
          }
        }
      }
    } catch {
      setStepStatus("build", "error");
    }
  }, [sid, setStepStatus]);

  const handleRender = useCallback(async () => {
    if (!sid) return;
    setStepStatus("render", "loading");
    setRenderPercent(0);
    setRenderError(null);
    try {
      const res = await fetch(`/api/hyperframes/session/${sid}/render`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erro ao iniciar render");
      const jid: string = data.jobId;
      setJobId(jid);
      const poll = async (id: string) => {
        try {
          const r = await fetch(`/api/hyperframes/job/${id}`);
          const d = await r.json();
          setRenderPercent(d.percent ?? 0);
          if (d.status === "running") {
            hfPollRef.current = setTimeout(() => poll(id), 1000);
          } else if (d.status === "done") {
            setStepStatus("render", "done");
          } else {
            setRenderError(d.error ?? "Render falhou");
            setStepStatus("render", "error");
          }
        } catch {
          hfPollRef.current = setTimeout(() => poll(id), 1000);
        }
      };
      poll(jid);
    } catch (e) {
      setRenderError((e as Error).message);
      setStepStatus("render", "error");
    }
  }, [sid, setStepStatus]);

  // ── SFX helpers ───────────────────────────────────────────────────────────

  const addSfx = () => setSfxEntries(prev => [...prev, { id: crypto.randomUUID(), funcao: "", quando: "" }]);
  const removeSfx = (id: string) => setSfxEntries(prev => prev.filter(s => s.id !== id));
  const updateSfx = (id: string, field: "funcao" | "quando", val: string) =>
    setSfxEntries(prev => prev.map(s => s.id === id ? { ...s, [field]: val } : s));

  const clipUploadCount = clipSlots.filter(c => clipFiles[c.slotName]).length;
  const sfxWithFile = sfxEntries.filter(s => s.file).length;

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <div className="w-56 border-r border-white/[0.06] flex flex-col shrink-0">
        <div className="px-4 py-4 border-b border-white/[0.06]">
          <div className="flex items-center gap-2">
            <Video className="h-4 w-4 text-purple-400" />
            <h2 className="text-sm font-semibold">HyperFrames</h2>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">Pipeline 9:16</p>
        </div>
        <div className="flex-1 overflow-y-auto py-3 px-2 space-y-1">
          {loading ? (
            <div className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" /> A carregar...
            </div>
          ) : briefs.length === 0 ? (
            <div className="px-3 py-4 text-center">
              <p className="text-xs text-muted-foreground/50">Nenhum script marcado</p>
              <p className="text-xs text-muted-foreground/50 mt-1">Vai a Produção → marca ✅</p>
            </div>
          ) : (
            briefs.map(b => (
              <button key={b.id} onClick={() => selectBrief(b)}
                className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors ${
                  selected?.id === b.id ? "bg-purple-500/15 text-purple-300" : "hover:bg-white/[0.04] text-foreground/70"
                }`}>
                <p className="text-sm font-medium leading-tight truncate">{b.scriptTitle}</p>
                <div className="flex items-center gap-1.5 mt-1">
                  <Badge variant="outline" className="text-xs h-4 px-1.5">{b.platform}</Badge>
                  <span className="text-xs text-muted-foreground">{b.targetDuration}</span>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {!selected ? (
          <div className="flex items-center justify-center h-full text-center px-8">
            <div>
              <Video className="h-12 w-12 text-muted-foreground/20 mx-auto mb-4" />
              <p className="text-muted-foreground text-sm">Selecciona um projecto à esquerda</p>
              <p className="text-muted-foreground/50 text-xs mt-1">Marca scripts como &ldquo;Pronto para Vídeo&rdquo; em Produção</p>
            </div>
          </div>
        ) : (
          <>
            {/* Top bar */}
            <div className="border-b border-white/[0.06] px-4 py-3 shrink-0">
              <div className="flex items-center justify-between gap-4 mb-3">
                <div>
                  <h1 className="text-sm font-semibold">{selected.scriptTitle}</h1>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <Badge variant="outline" className="text-xs">{selected.platform}</Badge>
                    <Badge variant="outline" className="text-xs">{selected.targetDuration}</Badge>
                    <Badge variant="outline" className="text-xs">9:16</Badge>
                  </div>
                </div>
                {sid && <span className="text-xs text-muted-foreground/40 font-mono">{sid.slice(0, 8)}…</span>}
              </div>
              <Stepper current={currentStep} statuses={stepStatuses} />
            </div>

            {/* Step content */}
            <div className="flex-1 overflow-y-auto px-4 py-5 max-w-2xl">
              <div className="space-y-5">

                {/* Step 0 — Capture */}
                {currentStep === 0 && (
                  <StepPanel title="Referências de Estilo" stepNum={1} status={stepStatuses.capture}>
                    <p className="text-xs text-muted-foreground/70 mb-3">
                      Selecciona 1-3 vídeos analisados. Claude extrai padrões visuais para o DESIGN.md.
                    </p>
                    <VideoPicker libraryVideos={libraryVideos} selected={styleRefs} onChange={setStyleRefs} maxSelections={3} />
                    <div className="mt-4">
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Creative Brief</p>
                      <div className="rounded-lg border border-white/[0.06] p-3 max-h-40 overflow-y-auto">
                        <MarkdownContent content={getLatestVersion(selected).editingSpec || "(sem Creative Brief)"} />
                      </div>
                    </div>
                    <Button className="mt-4 gap-2 bg-purple-600 hover:bg-purple-500" onClick={handleCapture} disabled={stepStatuses.capture === "loading"}>
                      {stepStatuses.capture === "loading" ? <><Loader2 className="h-4 w-4 animate-spin" /> A criar sessão…</> : <>Iniciar Pipeline <ChevronRight className="h-4 w-4" /></>}
                    </Button>
                  </StepPanel>
                )}

                {/* Step 1 — Design */}
                {currentStep === 1 && (
                  <StepPanel title="Design — DESIGN.md" stepNum={2} status={stepStatuses.design}>
                    <p className="text-xs text-muted-foreground/70 mb-3">
                      Gera o brand cheat sheet (paleta, tipografia, mood). Podes editar antes de confirmar.
                    </p>
                    {designMd ? (
                      <Textarea
                        value={designMd}
                        onChange={e => setDesignMd(e.target.value)}
                        rows={18}
                        className="font-mono text-xs resize-y mb-3"
                      />
                    ) : (
                      <div className="rounded-lg border border-dashed border-white/[0.12] p-6 text-center mb-3">
                        <Layers className="h-8 w-8 text-muted-foreground/20 mx-auto mb-2" />
                        <p className="text-xs text-muted-foreground/50">Clica &ldquo;Gerar DESIGN.md&rdquo; para criar o brand cheat sheet</p>
                      </div>
                    )}
                    <div className="flex gap-2 flex-wrap">
                      <Button variant="outline" className="gap-2" onClick={handleGenerateDesign} disabled={stepStatuses.design === "loading"}>
                        {stepStatuses.design === "loading" ? <><Loader2 className="h-4 w-4 animate-spin" /> A gerar…</> :
                          designMd ? <><RefreshCw className="h-4 w-4" /> Regenerar</> : <><Sparkles className="h-4 w-4" /> Gerar DESIGN.md</>}
                      </Button>
                      {designMd && (
                        <Button className="gap-2 bg-purple-600 hover:bg-purple-500" onClick={handleConfirmDesign} disabled={stepStatuses.design === "loading"}>
                          {stepStatuses.design === "loading" ? <><Loader2 className="h-4 w-4 animate-spin" /> A guardar…</> : <>Confirmar DESIGN.md <ChevronRight className="h-4 w-4" /></>}
                        </Button>
                      )}
                    </div>
                  </StepPanel>
                )}

                {/* Step 2 — Script */}
                {currentStep === 2 && (
                  <StepPanel title="Script — Confirmar Texto" stepNum={3} status={stepStatuses.script}>
                    <p className="text-xs text-muted-foreground/70 mb-3">
                      Este é o script para a narração. Edita se necessário antes de confirmar.
                    </p>
                    <Textarea
                      value={scriptText}
                      onChange={e => setScriptText(e.target.value)}
                      rows={10}
                      className="font-mono text-xs resize-y"
                      placeholder="Script reescrito…"
                    />
                    <Button className="mt-3 gap-2 bg-purple-600 hover:bg-purple-500" onClick={handleScript}
                      disabled={!scriptText.trim() || stepStatuses.script === "loading"}>
                      {stepStatuses.script === "loading" ? <><Loader2 className="h-4 w-4 animate-spin" /> A guardar…</> : <>Confirmar Script <ChevronRight className="h-4 w-4" /></>}
                    </Button>
                  </StepPanel>
                )}

                {/* Step 3 — Media */}
                {currentStep === 3 && (
                  <StepPanel title="Média — Clips + Áudio" stepNum={4} status={stepStatuses.storyboard}>
                    <p className="text-xs text-muted-foreground/70 mb-4">
                      Carrega os clips e áudios. Os slots são detectados da Secção B da Produção. O storyboard é gerado automaticamente.
                    </p>

                    {/* Clips section */}
                    <SectionLabel>
                      Clips de Vídeo — {clipUploadCount}/{clipSlots.length || "0"} prontos
                    </SectionLabel>
                    {clipSlots.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-white/[0.12] p-4 text-center mb-2">
                        <FileVideo className="h-6 w-6 text-muted-foreground/20 mx-auto mb-2" />
                        <p className="text-xs text-muted-foreground/50">
                          Nenhum clip detectado na Secção B do Production Brief.<br />
                          Verifica que o brief foi gerado e tem clips definidos.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {clipSlots.map(clip => (
                          <FileUploadRow
                            key={clip.slotName}
                            icon={FileVideo}
                            label={clip.slotName}
                            description={clip.description || undefined}
                            uploaded={clipFiles[clip.slotName]}
                            accept="video/*"
                            onUpload={file => setClipFiles(prev => ({ ...prev, [clip.slotName]: file }))}
                            onRemove={() => setClipFiles(prev => { const n = { ...prev }; delete n[clip.slotName]; return n; })}
                          />
                        ))}
                      </div>
                    )}

                    {/* SFX section */}
                    <div className="flex items-center justify-between mt-5 mb-2">
                      <SectionLabel>Efeitos de Som — {sfxWithFile} ficheiro(s)</SectionLabel>
                      <Button variant="ghost" size="sm" className="h-6 text-xs gap-1 text-muted-foreground hover:text-foreground" onClick={addSfx}>
                        <Plus className="h-3 w-3" /> Adicionar SFX
                      </Button>
                    </div>
                    {sfxEntries.length === 0 ? (
                      <p className="text-xs text-muted-foreground/40 mb-1">Sem efeitos de som. Clica &ldquo;+ Adicionar SFX&rdquo; para adicionar.</p>
                    ) : (
                      <div className="space-y-3">
                        {sfxEntries.map((sfx, i) => (
                          <div key={sfx.id} className="rounded-lg border border-white/[0.08] p-3 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-mono text-muted-foreground/60">sfx_{i + 1}.mp3</span>
                              <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-muted-foreground/40 hover:text-red-400" onClick={() => removeSfx(sfx.id)}>
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                            <FileUploadRow
                              icon={Music}
                              label="Ficheiro de áudio"
                              uploaded={sfx.file}
                              accept="audio/*"
                              onUpload={file => setSfxEntries(prev => prev.map(s => s.id === sfx.id ? { ...s, file } : s))}
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <p className="text-xs text-muted-foreground/50 mb-1">Função</p>
                                <Input
                                  value={sfx.funcao}
                                  onChange={e => updateSfx(sfx.id, "funcao", e.target.value)}
                                  placeholder="ex: Pop ao aparecer texto"
                                  className="h-8 text-xs"
                                />
                              </div>
                              <div>
                                <p className="text-xs text-muted-foreground/50 mb-1">Quando usar</p>
                                <Input
                                  value={sfx.quando}
                                  onChange={e => updateSfx(sfx.id, "quando", e.target.value)}
                                  placeholder="ex: Beat 1, início do título"
                                  className="h-8 text-xs"
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* BGM section */}
                    <SectionLabel>Música de Fundo</SectionLabel>
                    <div className="space-y-2">
                      <FileUploadRow
                        icon={Music}
                        label="bgm.mp3 — música de fundo"
                        description={bgmFile ? undefined : "Opcional — toca ao longo de todo o vídeo"}
                        uploaded={bgmFile ?? undefined}
                        accept="audio/*"
                        onUpload={setBgmFile}
                        onRemove={() => setBgmFile(null)}
                      />
                      {(bgmFile || bgmInstrucao) && (
                        <div>
                          <p className="text-xs text-muted-foreground/50 mb-1">Como usar esta música</p>
                          <Input
                            value={bgmInstrucao}
                            onChange={e => setBgmInstrucao(e.target.value)}
                            placeholder="ex: Volume baixo 0.2, fade in nos primeiros 2s, fade out nos últimos 3s"
                            className="h-8 text-xs"
                          />
                        </div>
                      )}
                    </div>

                    {mediaError && <p className="text-xs text-red-400 mt-3">{mediaError}</p>}

                    <Button
                      className="mt-5 gap-2 bg-purple-600 hover:bg-purple-500"
                      onClick={handleSubmitMedia}
                      disabled={mediaUploading || stepStatuses.storyboard === "loading"}
                    >
                      {mediaUploading ? <><Loader2 className="h-4 w-4 animate-spin" /> A enviar…</> :
                        <>
                          <Upload className="h-4 w-4" />
                          {clipUploadCount > 0 || sfxWithFile > 0 || bgmFile
                            ? `Enviar ${clipUploadCount + sfxWithFile + (bgmFile ? 1 : 0)} ficheiro(s) + Continuar`
                            : "Continuar sem média"}
                          <ChevronRight className="h-4 w-4" />
                        </>}
                    </Button>
                  </StepPanel>
                )}

                {/* Step 4 — Build */}
                {currentStep === 4 && (
                  <StepPanel title="Build — Composições HTML" stepNum={5} status={stepStatuses.build}>
                    <p className="text-xs text-muted-foreground/70 mb-3">
                      Claude gera um ficheiro HTML por beat (portrait 9:16, GSAP, HyperFrames format). Podes ver o preview de cada beat.
                    </p>

                    {buildLog.length > 0 && (
                      <div className="space-y-3 mb-4">
                        {buildLog.map(b => (
                          <div key={b.beatNum}>
                            <div className={`flex items-center gap-2 text-xs px-3 py-1.5 rounded-md mb-1 ${
                              b.status === "done" ? "text-emerald-400 bg-emerald-500/10" :
                              b.status === "error" ? "text-red-400 bg-red-500/10" :
                              "text-muted-foreground bg-white/[0.03]"
                            }`}>
                              {b.status === "loading" ? <Loader2 className="h-3 w-3 animate-spin" /> :
                               b.status === "done" ? <CheckCircle2 className="h-3 w-3" /> :
                               <AlertCircle className="h-3 w-3" />}
                              Beat {b.beatNum} — {b.status === "done" ? "concluído" : b.status === "error" ? `erro: ${b.error}` : "a gerar…"}
                            </div>
                            {b.status === "done" && sid && <BeatPreview sid={sid} beatNum={b.beatNum} />}
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <Button className="gap-2 bg-purple-600 hover:bg-purple-500" onClick={handleBuild}
                        disabled={stepStatuses.build === "loading"}>
                        {stepStatuses.build === "loading" ? <><Loader2 className="h-4 w-4 animate-spin" /> A gerar beats…</> :
                          builtBeats > 0 ? <><RefreshCw className="h-4 w-4" /> Regenerar composições</> :
                          <><Code2 className="h-4 w-4" /> Gerar Composições HTML</>}
                      </Button>
                      {stepStatuses.build === "done" && (
                        <Button variant="outline" className="gap-2" onClick={() => setCurrentStep(5)}>
                          Continuar <ChevronRight className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </StepPanel>
                )}

                {/* Step 5 — Render */}
                {currentStep === 5 && (
                  <StepPanel title="Render — Exportar MP4 (9:16)" stepNum={6} status={stepStatuses.render}>
                    <p className="text-xs text-muted-foreground/70 mb-3">
                      O HyperFrames CLI renderiza todas as composições num único MP4 portrait 1080×1920 (Instagram Reels / TikTok).
                    </p>

                    {stepStatuses.render === "loading" && (
                      <div className="space-y-2 mb-4">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Loader2 className="h-3 w-3 animate-spin" /> A renderizar… {renderPercent}%
                        </div>
                        <div className="w-full h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                          <div className="h-full bg-purple-500 rounded-full transition-all duration-500" style={{ width: `${renderPercent}%` }} />
                        </div>
                      </div>
                    )}

                    {stepStatuses.render === "done" && jobId && (
                      <div className="mb-4">
                        <div className="flex items-center gap-2 text-xs text-emerald-400 mb-3">
                          <CheckCircle2 className="h-4 w-4" /> Render concluído!
                        </div>
                        <Button asChild variant="outline" className="gap-2 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10">
                          <a href={`/api/hyperframes/job/${jobId}/download`} download="video.mp4">
                            <Download className="h-4 w-4" /> Download MP4
                          </a>
                        </Button>
                      </div>
                    )}

                    {stepStatuses.render !== "done" && (
                      <Button className="gap-2 bg-purple-600 hover:bg-purple-500" onClick={handleRender}
                        disabled={stepStatuses.render === "loading"}>
                        <Video className="h-4 w-4" /> Renderizar com HyperFrames
                      </Button>
                    )}

                    {stepStatuses.render === "error" && (
                      <div className="mt-3 space-y-2">
                        {renderError && (
                          <pre className="text-xs text-red-300 bg-red-950/30 border border-red-500/20 rounded-lg p-3 whitespace-pre-wrap overflow-x-auto max-h-48">
                            {renderError}
                          </pre>
                        )}
                        <p className="text-xs text-red-400/70">
                          Se o erro mencionar Chrome: <code className="bg-white/[0.06] px-1 rounded">node_modules/.bin/hyperframes browser install</code>
                        </p>
                      </div>
                    )}
                  </StepPanel>
                )}

              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
