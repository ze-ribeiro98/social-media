"use client";

import { useEffect, useState, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Heart,
  MessageCircle,
  Film,
  Sparkles,
  Search,
  Star,
  Play,
  ArrowUpDown,
  ExternalLink,
  LayoutList,
  Wand2,
  Loader2,
  CheckCircle2,
  Trash2,
  X,
  Eye,
  Download,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  downloadMarkdown,
  videoToMarkdown,
  videosToMarkdown,
  exportFilename,
  type ExportSection,
} from "@/lib/export-video";
import { MarkdownContent } from "@/components/markdown-content";
import { PageBanner } from "@/components/page-banner";
import { PipelineProgressPanel } from "@/components/pipeline-progress-panel";
import { VisualBreakdownPanel, parseVisualAnalysis } from "@/components/visual-breakdown";
import { isAnalyzed, type Video, type Config, type PipelineProgress } from "@/lib/types";

function formatViews(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, "") + "K";
  return n.toString();
}

type SortOption = "views" | "date-posted" | "date-added" | "starred";
type StatusFilter = "all" | "pending" | "analyzed";

async function consumeStream(response: Response, onProgress: (p: PipelineProgress) => void) {
  const reader = response.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) {
      if (line.startsWith("data: ")) {
        try { onProgress(JSON.parse(line.slice(6))); } catch { /* skip */ }
      }
    }
  }
}

export default function VideosPage() {
  return <Suspense><VideosContent /></Suspense>;
}

function VideosContent() {
  const searchParams = useSearchParams();
  const [videos, setVideos] = useState<Video[]>([]);
  const [configs, setConfigs] = useState<Config[]>([]);
  const [filterCreator, setFilterCreator] = useState<string>(searchParams.get("creator") || "all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("views");
  const [modalVideo, setModalVideo] = useState<Video | null>(null);
  const [modalSection, setModalSection] = useState<"analysis" | "visual" | "concepts">("analysis");

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [analyzeConfig, setAnalyzeConfig] = useState("");
  const [skipConcepts, setSkipConcepts] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeProgress, setAnalyzeProgress] = useState<PipelineProgress | null>(null);
  const [visualAnalyzeConfig, setVisualAnalyzeConfig] = useState("");
  const [visualAnalyzing, setVisualAnalyzing] = useState(false);
  const [visualAnalyzeProgress, setVisualAnalyzeProgress] = useState<PipelineProgress | null>(null);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [legacyCount, setLegacyCount] = useState(0);
  const [clearingLegacy, setClearingLegacy] = useState(false);
  const logEndRef = useRef<HTMLDivElement>(null);

  const loadVideos = () => {
    fetch("/api/videos").then((r) => r.json()).then(setVideos);
  };

  const loadLegacyCount = () => {
    fetch("/api/videos/legacy").then((r) => r.json()).then((d) => setLegacyCount(d.count ?? 0)).catch(() => {});
  };

  useEffect(() => {
    loadVideos();
    loadLegacyCount();
    fetch("/api/configs").then((r) => r.json()).then(setConfigs);
  }, []);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [analyzeProgress?.log.length]);

  const uniqueCreators = [...new Set(videos.map((v) => v.creator))].sort();
  const pendingVideos = videos.filter((v) => !isAnalyzed(v));

  // Detect if a video has the NEW rich visual analysis (camera_shots, cuts, audio)
  const hasRichVisual = (v: Video) => {
    if (!v.visualAnalysis?.trim()) return false;
    try { const va = JSON.parse(v.visualAnalysis); return !!(va.camera_shots || va.cuts || va.audio); }
    catch { return false; }
  };

  // Videos with text analysis but missing/outdated visual analysis (candidates for retroactive)
  const pendingVisualVideos = videos.filter((v) => isAnalyzed(v) && !hasRichVisual(v));

  const filtered = videos
    .filter((v) => {
      if (filterCreator !== "all" && v.creator !== filterCreator) return false;
      if (statusFilter === "pending" && isAnalyzed(v)) return false;
      if (statusFilter === "analyzed" && !isAnalyzed(v)) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "starred") { if (a.starred !== b.starred) return a.starred ? -1 : 1; return b.views - a.views; }
      if (sortBy === "views") return b.views - a.views;
      if (sortBy === "date-posted") return (b.datePosted || "").localeCompare(a.datePosted || "");
      if (sortBy === "date-added") return (b.dateAdded || "").localeCompare(a.dateAdded || "");
      return 0;
    });

  const selectedPending = filtered.filter((v) => selectedIds.has(v.id) && !isAnalyzed(v));
  // All selected videos (pending or already analyzed) — for re-analysis
  const selectedAll = filtered.filter((v) => selectedIds.has(v.id));

  const openModal = (video: Video, section: "analysis" | "visual" | "concepts") => {
    setModalVideo(video);
    setModalSection(section);
  };

  const toggleStar = async (id: string, currentStarred: boolean) => {
    const newStarred = !currentStarred;
    setVideos((prev) => prev.map((v) => (v.id === id ? { ...v, starred: newStarred } : v)));
    await fetch("/api/videos", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, starred: newStarred }) });
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const selectAll = () => setSelectedIds(new Set(filtered.map((v) => v.id)));
  const clearSelection = () => setSelectedIds(new Set());

  // Export a single video (modal download menu)
  const exportSingle = (video: Video, section: ExportSection) => {
    downloadMarkdown(exportFilename(video.creator || "video", section), videoToMarkdown(video, section));
  };

  // Bulk export — selected videos if any, else the current filtered set.
  // Only analyzed videos carry content worth exporting.
  const bulkTargets = (selectedIds.size > 0 ? selectedAll : filtered).filter(isAnalyzed);
  const exportBulk = (section: ExportSection) => {
    if (bulkTargets.length === 0) return;
    const scope = selectedIds.size > 0 ? "selecionados" : filterCreator !== "all" ? filterCreator : "export";
    downloadMarkdown(exportFilename(scope, section), videosToMarkdown(bulkTargets, section));
  };

  // Delete single video — optimistic, no confirm
  const deleteOne = async (id: string) => {
    setDeletingIds((prev) => new Set(prev).add(id));
    setVideos((prev) => prev.filter((v) => v.id !== id));
    setSelectedIds((prev) => { const next = new Set(prev); next.delete(id); return next; });
    await fetch(`/api/videos?id=${id}`, { method: "DELETE" });
    setDeletingIds((prev) => { const next = new Set(prev); next.delete(id); return next; });
    loadLegacyCount();
  };

  // Delete selected (bulk) — requires confirm
  const deleteSelected = async () => {
    const count = selectedIds.size;
    if (!confirm(`Apagar ${count} vídeo(s) selecionado(s)? Esta ação é irreversível.`)) return;
    setBulkDeleting(true);
    const ids = Array.from(selectedIds).join(",");
    setVideos((prev) => prev.filter((v) => !selectedIds.has(v.id)));
    setSelectedIds(new Set());
    await fetch(`/api/videos?ids=${ids}`, { method: "DELETE" });
    setBulkDeleting(false);
    loadLegacyCount();
  };

  const runAnalysis = async (ids: string[]) => {
    if (!analyzeConfig || ids.length === 0) return;
    setAnalyzing(true);
    setAnalyzeProgress(null);
    try {
      const response = await fetch("/api/pipeline/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoIds: ids, configName: analyzeConfig, skipConcepts }),
      });
      await consumeStream(response, setAnalyzeProgress);
    } catch (err) {
      setAnalyzeProgress({ status: "error", phase: "done", activeTasks: [], creatorsCompleted: 0, creatorsTotal: 0, creatorsScraped: 0, videosAnalyzed: 0, videosTotal: 0, log: [], errors: [err instanceof Error ? err.message : "Erro desconhecido"] });
    } finally {
      setAnalyzing(false);
      setSelectedIds(new Set());
      loadVideos();
    }
  };

  const runVisualAnalysis = async (ids: string[]) => {
    if (!visualAnalyzeConfig || ids.length === 0) return;
    setVisualAnalyzing(true);
    setVisualAnalyzeProgress(null);
    try {
      const response = await fetch("/api/pipeline/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoIds: ids,
          configName: visualAnalyzeConfig,
          onlyVisualAnalysis: true,
        }),
      });
      await consumeStream(response, setVisualAnalyzeProgress);
    } catch (err) {
      setVisualAnalyzeProgress({ status: "error", phase: "done", activeTasks: [], creatorsCompleted: 0, creatorsTotal: 0, creatorsScraped: 0, videosAnalyzed: 0, videosTotal: 0, log: [], errors: [err instanceof Error ? err.message : "Erro desconhecido"] });
    } finally {
      setVisualAnalyzing(false);
      loadVideos();
    }
  };

  const clearLegacyVideos = async () => {
    if (!confirm(`Limpar ${legacyCount} vídeo(s) antigo(s)?`)) return;
    setClearingLegacy(true);
    try { await fetch("/api/videos/legacy", { method: "DELETE" }); loadVideos(); loadLegacyCount(); }
    finally { setClearingLegacy(false); }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Vídeos</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          A tua biblioteca de vídeos recolhidos. Seleciona, analisa e elimina directamente.
        </p>
      </div>

      <PageBanner>
        Vídeos <strong>por analisar</strong> foram recolhidos mas ainda não passaram pela AI.
        Seleciona-os, escolhe uma <strong>Config</strong> e clica Analisar — corre Gemini (análise +
        visual opcional) e Claude (conceitos com a tua Marca).
      </PageBanner>

      {/* ── Action bar ── */}
      {(pendingVideos.length > 0 || selectedIds.size > 0) && (
        <div className="glass rounded-2xl p-4 space-y-3">
          {/* Config + options row — shown whenever there are pending OR selected videos */}
          {(pendingVideos.length > 0 || selectedIds.size > 0) && (
            <div className="flex flex-wrap items-center gap-3">
              <Select value={analyzeConfig} onValueChange={setAnalyzeConfig}>
                <SelectTrigger className="w-[220px] rounded-xl glass border-white/[0.08] h-10">
                  <SelectValue placeholder="Escolhe a Config..." />
                </SelectTrigger>
                <SelectContent>
                  {configs.map((c) => (
                    <SelectItem key={c.id} value={c.configName}>{c.configName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={skipConcepts}
                  onChange={(e) => setSkipConcepts(e.target.checked)}
                  className="accent-purple-500 h-3.5 w-3.5"
                />
                <span>Só Gemini <span className="text-white/30">(sem conceitos Claude)</span></span>
              </label>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {/* Analyze selected (ALL selected — pending or already analyzed) */}
            {selectedIds.size > 0 && (
              <Button
                onClick={() => runAnalysis(selectedAll.map((v) => v.id))}
                disabled={analyzing || !analyzeConfig}
                className="rounded-xl h-9 bg-gradient-to-r from-purple-500 to-indigo-600 border-0 gap-1.5 text-xs"
              >
                {analyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                Analisar selecionados ({selectedAll.length})
              </Button>
            )}

            {/* Analyze all pending */}
            {pendingVideos.length > 0 && (
              <Button
                variant="ghost"
                onClick={() => runAnalysis(pendingVideos.map((v) => v.id))}
                disabled={analyzing || !analyzeConfig}
                className="rounded-xl h-9 glass border-white/[0.08] text-xs"
              >
                {analyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                Analisar todos os pendentes ({pendingVideos.length})
              </Button>
            )}

            {/* Separator */}
            {selectedIds.size > 0 && (
              <div className="h-5 w-px bg-white/10" />
            )}

            {/* Bulk delete */}
            {selectedIds.size > 0 && (
              <Button
                variant="ghost"
                onClick={deleteSelected}
                disabled={bulkDeleting}
                className="rounded-xl h-9 glass border-red-500/20 text-red-400 hover:text-red-300 hover:bg-red-500/10 gap-1.5 text-xs"
              >
                {bulkDeleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                Apagar selecionados ({selectedIds.size})
              </Button>
            )}

            {configs.length === 0 && (
              <span className="text-xs text-amber-500/80">Cria uma Config em Configurações primeiro.</span>
            )}
          </div>
        </div>
      )}

      {analyzeProgress && (
        <>
          <PipelineProgressPanel
            progress={analyzeProgress}
            totalProgress={analyzeProgress.status === "completed" ? 100 : analyzeProgress.videosTotal > 0 ? (analyzeProgress.videosAnalyzed / analyzeProgress.videosTotal) * 100 : 20}
            accent="purple"
            logEndRef={logEndRef}
          />
          {analyzeProgress.tokenUsage && analyzeProgress.tokenUsage.inputTokens > 0 && (
            <div className="glass rounded-xl px-4 py-2.5 flex items-center gap-3 text-sm">
              <span className="text-muted-foreground text-xs">Claude API</span>
              <span className="font-mono font-bold text-green-400">
                ${analyzeProgress.tokenUsage.estimatedCostUsd.toFixed(4)}
              </span>
              <span className="text-muted-foreground text-xs">
                {(analyzeProgress.tokenUsage.inputTokens / 1000).toFixed(1)}k in
                {" · "}
                {(analyzeProgress.tokenUsage.outputTokens / 1000).toFixed(1)}k out
              </span>
            </div>
          )}
        </>
      )}

      {/* ── Análise Visual Retroativa ── */}
      {pendingVisualVideos.length > 0 && (
        <div className="glass rounded-2xl p-4 border border-teal-500/20 bg-teal-500/[0.03] space-y-3">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-teal-400" />
            <span className="text-sm font-medium text-teal-200">Análise Visual Retroativa</span>
            <Badge className="text-xs bg-teal-500/15 text-teal-300 border-teal-500/20">
              {pendingVisualVideos.length} vídeos sem análise visual
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground/70">
            Estes vídeos têm análise Gemini mas não têm análise visual detalhada (câmara, cortes, captions, áudio).
            Re-analisa retroativamente — sem repetir o texto Gemini nem os conceitos Claude.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Select value={visualAnalyzeConfig} onValueChange={setVisualAnalyzeConfig}>
              <SelectTrigger className="w-[220px] rounded-xl glass border-white/[0.08] h-10">
                <SelectValue placeholder="Escolhe a Config..." />
              </SelectTrigger>
              <SelectContent>
                {configs.map((c) => (
                  <SelectItem key={c.id} value={c.configName}>{c.configName}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              onClick={() => runVisualAnalysis(pendingVisualVideos.map((v) => v.id))}
              disabled={visualAnalyzing || !visualAnalyzeConfig}
              className="rounded-xl h-10 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 border-0 gap-1.5"
            >
              {visualAnalyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
              Analisar visual de todos ({pendingVisualVideos.length})
            </Button>
            {selectedIds.size > 0 && (
              <Button
                variant="ghost"
                onClick={() => {
                  const sel = Array.from(selectedIds).filter((id) =>
                    pendingVisualVideos.some((v) => v.id === id)
                  );
                  runVisualAnalysis(sel);
                }}
                disabled={visualAnalyzing || !visualAnalyzeConfig ||
                  !Array.from(selectedIds).some((id) => pendingVisualVideos.some((v) => v.id === id))}
                className="rounded-xl h-10 glass border-teal-500/20 text-teal-300 hover:text-teal-200"
              >
                Analisar selecionados s/ visual
              </Button>
            )}
          </div>
          {visualAnalyzeProgress && (
            <PipelineProgressPanel
              progress={visualAnalyzeProgress}
              totalProgress={visualAnalyzeProgress.status === "completed" ? 100 : visualAnalyzeProgress.videosTotal > 0 ? (visualAnalyzeProgress.videosAnalyzed / visualAnalyzeProgress.videosTotal) * 100 : 20}
              accent="teal"
              logEndRef={logEndRef}
            />
          )}
        </div>
      )}

      {/* ── Filters ── */}
      <div className="flex flex-wrap items-center gap-3">
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
          <SelectTrigger className="w-[180px] rounded-xl glass border-white/[0.08] h-10"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="pending">Por analisar</SelectItem>
            <SelectItem value="analyzed">Analisados</SelectItem>
          </SelectContent>
        </Select>

        <Select value={filterCreator} onValueChange={setFilterCreator}>
          <SelectTrigger className="w-[200px] rounded-xl glass border-white/[0.08] h-10"><SelectValue placeholder="Filtrar por criador" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os criadores</SelectItem>
            {uniqueCreators.map((c) => <SelectItem key={c} value={c}>@{c}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
          <SelectTrigger className="w-[180px] rounded-xl glass border-white/[0.08] h-10">
            <ArrowUpDown className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="views">Mais vistas</SelectItem>
            <SelectItem value="date-posted">Data publicação</SelectItem>
            <SelectItem value="date-added">Data adição</SelectItem>
            <SelectItem value="starred">Favoritos primeiro</SelectItem>
          </SelectContent>
        </Select>

        <Badge variant="secondary" className="rounded-lg px-3 py-1.5 text-xs bg-white/[0.05] border border-white/[0.08]">
          {filtered.length} vídeos
        </Badge>

        {/* Selection shortcuts */}
        {filtered.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={selectAll}
              className="text-xs text-muted-foreground/60 hover:text-foreground transition-colors"
            >
              Selecionar todos
            </button>
            {selectedIds.size > 0 && (
              <>
                <span className="text-white/20 text-xs">·</span>
                <button
                  type="button"
                  onClick={clearSelection}
                  className="text-xs text-muted-foreground/60 hover:text-foreground transition-colors flex items-center gap-0.5"
                >
                  <X className="h-3 w-3" /> Limpar ({selectedIds.size})
                </button>
              </>
            )}
          </div>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              disabled={bulkTargets.length === 0}
              className="ml-auto rounded-xl h-10 glass border-white/[0.08] text-muted-foreground hover:text-foreground gap-1.5 text-xs disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              {selectedIds.size > 0 ? `Exportar selecionados (${bulkTargets.length})` : `Exportar (${bulkTargets.length})`}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-[11rem]">
            <DropdownMenuLabel className="text-xs text-muted-foreground">Exportar como .md</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => exportBulk("analysis")} className="gap-2 text-sm">
              <Search className="h-3.5 w-3.5 text-purple-400" />Análise
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => exportBulk("visual")} className="gap-2 text-sm">
              <LayoutList className="h-3.5 w-3.5 text-teal-400" />Visual
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => exportBulk("concepts")} className="gap-2 text-sm">
              <Sparkles className="h-3.5 w-3.5 text-indigo-400" />Conceitos
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => exportBulk("all")} className="gap-2 text-sm font-medium">
              <Download className="h-3.5 w-3.5" />Tudo
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {legacyCount > 0 && (
          <Button
            variant="ghost"
            onClick={clearLegacyVideos}
            disabled={clearingLegacy}
            className="rounded-xl h-10 glass border-white/[0.08] text-red-400/80 hover:text-red-300 gap-1.5 text-xs"
          >
            {clearingLegacy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            Limpar antigos ({legacyCount})
          </Button>
        )}
      </div>

      {/* ── Video Grid ── */}
      <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
        {filtered.map((video) => {
          const id = video.id || video.link;
          const analyzed = isAnalyzed(video);
          const selected = selectedIds.has(video.id);
          const deleting = deletingIds.has(video.id);

          return (
            <div key={id} className={`group transition-opacity duration-200 ${deleting ? "opacity-40 pointer-events-none" : ""}`}>
              <div className={`glass rounded-2xl overflow-hidden transition-all duration-300 hover:border-white/[0.12] ${selected ? "ring-2 ring-purple-500/60" : ""}`}>
                <div className="relative">
                  {/* Selection checkbox — ALL videos */}
                  <button
                    onClick={() => toggleSelect(video.id)}
                    className={`absolute top-2 left-2 z-10 h-6 w-6 rounded-md flex items-center justify-center backdrop-blur transition-opacity ${
                      selected
                        ? "bg-purple-500/80 border border-purple-400/60 opacity-100"
                        : "bg-black/50 border border-white/20 opacity-0 group-hover:opacity-100"
                    }`}
                    aria-label="Selecionar"
                  >
                    {selected ? (
                      <CheckCircle2 className="h-4 w-4 text-white" />
                    ) : (
                      <div className="h-3.5 w-3.5 rounded-sm border border-white/50" />
                    )}
                  </button>

                  {/* Delete button — top right, hover */}
                  <button
                    onClick={(e) => { e.stopPropagation(); deleteOne(video.id); }}
                    className="absolute top-2 right-2 z-10 h-6 w-6 rounded-md flex items-center justify-center bg-black/50 border border-white/20 backdrop-blur opacity-0 group-hover:opacity-100 hover:bg-red-500/70 hover:border-red-400/60 transition-all"
                    aria-label="Apagar vídeo"
                    title="Apagar vídeo"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-white/80" />
                  </button>

                  <a
                    href={video.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="relative block aspect-[9/16] w-full bg-white/[0.02] overflow-hidden"
                  >
                    {video.thumbnail ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`/api/proxy-image?url=${encodeURIComponent(video.thumbnail)}`}
                        alt={`@${video.creator}`}
                        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <Film className="h-10 w-10 text-muted-foreground/20" />
                      </div>
                    )}
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent pt-8 pb-2.5 px-3">
                      <div className="flex items-center gap-1.5">
                        <Play className="h-4 w-4 text-white fill-white" />
                        <span className="text-[15px] font-bold text-white">{formatViews(video.views)}</span>
                      </div>
                    </div>
                  </a>
                </div>

                <div className="p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold truncate">@{video.creator}</p>
                    <button onClick={() => toggleStar(id, video.starred)} className="shrink-0 ml-1.5 transition-colors">
                      <Star className={`h-4 w-4 ${video.starred ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/40 hover:text-yellow-400/60"}`} />
                    </button>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1"><Heart className="h-3 w-3" />{formatViews(video.likes)}</span>
                    <span className="inline-flex items-center gap-1"><MessageCircle className="h-3 w-3" />{formatViews(video.comments)}</span>
                    <span className="ml-auto text-xs">{video.datePosted}</span>
                  </div>

                  {analyzed ? (
                    <>
                      {video.configName && (
                        <Badge variant="secondary" className="rounded-md text-xs bg-white/[0.05] border border-white/[0.06] text-muted-foreground">
                          {video.configName}
                        </Badge>
                      )}
                      <div className="flex gap-1.5 pt-1 flex-wrap">
                        <Button variant="ghost" size="sm" onClick={() => openModal(video, "analysis")} className="flex-1 min-w-[72px] rounded-xl text-xs h-7 gap-1 glass border-white/[0.06] text-muted-foreground hover:text-foreground">
                          <Search className="h-3 w-3" />Analysis
                        </Button>
                        {parseVisualAnalysis(video.visualAnalysis) && (
                          <Button variant="ghost" size="sm" onClick={() => openModal(video, "visual")} className="flex-1 min-w-[72px] rounded-xl text-xs h-7 gap-1 glass border-white/[0.06] text-teal-400/80 hover:text-teal-300">
                            <LayoutList className="h-3 w-3" />Visual
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" onClick={() => openModal(video, "concepts")} className="flex-1 min-w-[72px] rounded-xl text-xs h-7 gap-1 glass border-white/[0.06] text-muted-foreground hover:text-foreground">
                          <Sparkles className="h-3 w-3" />Concepts
                        </Button>
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center justify-between pt-1">
                      <Badge className="rounded-md text-xs bg-amber-500/15 text-amber-300 border border-amber-500/20">
                        Por analisar
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => runAnalysis([video.id])}
                        disabled={analyzing || !analyzeConfig}
                        className="rounded-xl text-xs h-7 gap-1 glass border-white/[0.06] text-purple-300 hover:text-purple-200"
                      >
                        <Wand2 className="h-3 w-3" />Analisar
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="glass rounded-2xl p-12 text-center">
          <Film className="mx-auto h-10 w-10 text-muted-foreground/30" />
          <h3 className="mt-4 font-semibold">Sem vídeos</h3>
          <p className="mt-1 text-sm text-muted-foreground">Vai a Recolher Vídeos para adicionar conteúdo, ou ajusta os filtros.</p>
        </div>
      )}

      {/* ── Modal ── */}
      <Dialog open={!!modalVideo} onOpenChange={(open) => { if (!open) setModalVideo(null); }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden glass-strong rounded-2xl border-white/[0.08] p-0 gap-0">
          <DialogTitle className="sr-only">
            {modalSection === "analysis" ? "Análise do vídeo" : modalSection === "visual" ? "Breakdown visual" : "Conceitos novos"}
          </DialogTitle>
          {modalVideo && (
            <>
              <div className="flex flex-col gap-4 p-5 pr-12 border-b border-white/[0.06]">
                {/* Row 1 — identity */}
                <div className="flex items-center gap-4">
                  <div className="relative h-16 w-12 shrink-0 rounded-lg overflow-hidden bg-white/[0.02]">
                    {modalVideo.thumbnail ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/api/proxy-image?url=${encodeURIComponent(modalVideo.thumbnail)}`} alt={`@${modalVideo.creator}`} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center"><Film className="h-4 w-4 text-muted-foreground/30" /></div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold truncate">@{modalVideo.creator}</p>
                      <a href={modalVideo.link} target="_blank" rel="noopener noreferrer" className="shrink-0 text-muted-foreground hover:text-purple-400 transition-colors">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                    <div className="mt-1.5 flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1"><Play className="h-3 w-3 fill-current" />{formatViews(modalVideo.views)}</span>
                      <span className="inline-flex items-center gap-1"><Heart className="h-3 w-3" />{formatViews(modalVideo.likes)}</span>
                      <span className="inline-flex items-center gap-1"><MessageCircle className="h-3 w-3" />{formatViews(modalVideo.comments)}</span>
                    </div>
                  </div>
                </div>
                {/* Row 2 — section tabs + download */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex gap-1.5 min-w-0 flex-wrap">
                    <Button variant="ghost" size="sm" onClick={() => setModalSection("analysis")} className={`rounded-xl text-xs h-8 gap-1.5 ${modalSection === "analysis" ? "bg-purple-500/15 text-purple-300 border border-purple-500/20" : "text-muted-foreground hover:text-foreground"}`}>
                      <Search className="h-3 w-3" />Analysis
                    </Button>
                    {parseVisualAnalysis(modalVideo.visualAnalysis) && (
                      <Button variant="ghost" size="sm" onClick={() => setModalSection("visual")} className={`rounded-xl text-xs h-8 gap-1.5 ${modalSection === "visual" ? "bg-teal-500/15 text-teal-300 border border-teal-500/20" : "text-muted-foreground hover:text-foreground"}`}>
                        <LayoutList className="h-3 w-3" />Visual
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" onClick={() => setModalSection("concepts")} className={`rounded-xl text-xs h-8 gap-1.5 ${modalSection === "concepts" ? "bg-indigo-500/15 text-indigo-300 border border-indigo-500/20" : "text-muted-foreground hover:text-foreground"}`}>
                      <Sparkles className="h-3 w-3" />Concepts
                    </Button>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm" className="shrink-0 rounded-xl text-xs h-8 gap-1.5 glass border border-white/[0.08] text-muted-foreground hover:text-foreground">
                        <Download className="h-3 w-3" />Download
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="min-w-[11rem]">
                      <DropdownMenuLabel className="text-xs text-muted-foreground">Exportar como .md</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => exportSingle(modalVideo, "analysis")} className="gap-2 text-sm">
                        <Search className="h-3.5 w-3.5 text-purple-400" />Análise
                      </DropdownMenuItem>
                      {parseVisualAnalysis(modalVideo.visualAnalysis) && (
                        <DropdownMenuItem onClick={() => exportSingle(modalVideo, "visual")} className="gap-2 text-sm">
                          <LayoutList className="h-3.5 w-3.5 text-teal-400" />Visual
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem onClick={() => exportSingle(modalVideo, "concepts")} className="gap-2 text-sm">
                        <Sparkles className="h-3.5 w-3.5 text-indigo-400" />Conceitos
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => exportSingle(modalVideo, "all")} className="gap-2 text-sm font-medium">
                        <Download className="h-3.5 w-3.5" />Tudo
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
              <div className="overflow-y-auto max-h-[calc(90vh-100px)] p-6">
                {modalSection === "visual" ? (
                  (() => { const visual = parseVisualAnalysis(modalVideo.visualAnalysis); return visual ? <VisualBreakdownPanel data={visual} /> : <p className="text-sm text-muted-foreground">Sem análise visual estruturada.</p>; })()
                ) : (
                  <MarkdownContent content={modalSection === "analysis" ? modalVideo.analysis : modalVideo.newConcepts} variant={modalSection === "analysis" ? "analysis" : "concepts"} />
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
