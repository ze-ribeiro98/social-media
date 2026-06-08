"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Play,
  Link2,
  Loader2,
  Tag,
  CheckCircle2,
  Circle,
  AlertCircle,
  Trash2,
  Film,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { PageBanner } from "@/components/page-banner";
import { PipelineProgressPanel } from "@/components/pipeline-progress-panel";
import type { Category, PipelineProgress } from "@/lib/types";

async function consumeStream(
  response: Response,
  onProgress: (p: PipelineProgress) => void
) {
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
        try { onProgress(JSON.parse(line.slice(6))); }
        catch { /* skip */ }
      }
    }
  }
}

type CategoryWithCount = Category & { creatorsCount: number };

interface VideoStats {
  total: number;
  analyzed: number;
  withStructured: number;
  byCategory: Record<string, { total: number; analyzed: number; withStructured: number }>;
}

interface CollectState {
  status: "idle" | "running" | "done" | "error";
  progress: PipelineProgress | null;
  videosAdded?: number;
}

const DATE_PRESETS = [
  { label: "7 dias", nDays: 7 },
  { label: "30 dias", nDays: 30 },
  { label: "3 meses", nDays: 90 },
  { label: "1 ano", nDays: 365 },
  { label: "Personalizado", nDays: -1 },
];

function progressPct(p: PipelineProgress | null): number {
  if (!p) return 0;
  if (p.status === "completed") return 100;
  if (p.creatorsTotal > 0) return (p.creatorsCompleted / p.creatorsTotal) * 100;
  return p.status === "running" ? 30 : 0;
}

function RecolherContent() {
  const searchParams = useSearchParams();
  const defaultTab = searchParams.get("tab") === "url" ? "url" : "categoria";

  const [categories, setCategories] = useState<CategoryWithCount[]>([]);
  const [videoStats, setVideoStats] = useState<VideoStats | null>(null);
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(new Set());
  const [statsLoading, setStatsLoading] = useState(true);
  const [showLibrary, setShowLibrary] = useState(false);

  // Global collection params (defaults for all categories)
  const [maxVideos, setMaxVideos] = useState(5);
  const [nDaysPreset, setNDaysPreset] = useState(30);
  const [customDays, setCustomDays] = useState(30);
  const [minViews, setMinViews] = useState("");
  const [minLikes, setMinLikes] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showPerCat, setShowPerCat] = useState(false);

  // Per-category overrides (empty string = inherit global)
  const [catOverrides, setCatOverrides] = useState<
    Record<string, { maxVideos: string; minViews: string; minLikes: string }>
  >({});

  function getCatOverride(catName: string) {
    return catOverrides[catName] ?? { maxVideos: "", minViews: "", minLikes: "" };
  }

  function setCatField(catName: string, field: "maxVideos" | "minViews" | "minLikes", value: string) {
    setCatOverrides((prev) => ({
      ...prev,
      [catName]: { ...getCatOverride(catName), [field]: value },
    }));
  }

  function effectiveParams(catName: string) {
    const ov = getCatOverride(catName);
    const mv = ov.maxVideos !== "" ? Number(ov.maxVideos) : maxVideos;
    const minV = ov.minViews !== "" ? Number(ov.minViews) : (minViews ? Number(minViews) : 0);
    const minL = ov.minLikes !== "" ? Number(ov.minLikes) : (minLikes ? Number(minLikes) : 0);
    return { maxVideos: mv, minViews: minV || undefined, minLikes: minL || undefined };
  }

  // URL tab
  const [urlsText, setUrlsText] = useState("");

  // Per-category collect state
  const [collectStates, setCollectStates] = useState<Record<string, CollectState>>({});
  const [isCollecting, setIsCollecting] = useState(false);

  // Single SSE progress panel (last active)
  const [liveProgress, setLiveProgress] = useState<PipelineProgress | null>(null);
  const [urlProgress, setUrlProgress] = useState<PipelineProgress | null>(null);

  // Library management
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deletingAll, setDeletingAll] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState<string | null>(null);

  const logEndRef = useRef<HTMLDivElement>(null);

  const nDays = nDaysPreset === -1 ? customDays : nDaysPreset;

  async function loadData() {
    const [catsRes, statsRes] = await Promise.all([
      fetch("/api/categories"),
      fetch("/api/videos?stats=1"),
    ]);
    setCategories(await catsRes.json());
    setVideoStats(await statsRes.json());
    setStatsLoading(false);
  }

  useEffect(() => { loadData(); }, []);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [liveProgress?.log.length]);

  function toggleCategory(name: string) {
    setSelectedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  function selectAll() {
    setSelectedCategories(new Set(categories.filter((c) => c.creatorsCount > 0).map((c) => c.name)));
  }

  function clearAll() {
    setSelectedCategories(new Set());
  }

  async function collectCategory(catName: string, params: Record<string, unknown>): Promise<void> {
    setCollectStates((prev) => ({ ...prev, [catName]: { status: "running", progress: null } }));
    const ep = effectiveParams(catName);
    try {
      const response = await fetch("/api/pipeline/collect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          maxVideos: ep.maxVideos,
          nDays,
          category: catName,
          ...(ep.minViews ? { minViews: ep.minViews } : {}),
          ...(ep.minLikes ? { minLikes: ep.minLikes } : {}),
          ...params,
        }),
      });
      let lastProgress: PipelineProgress | null = null;
      await consumeStream(response, (p) => {
        lastProgress = p;
        setLiveProgress(p);
        setCollectStates((prev) => ({ ...prev, [catName]: { status: "running", progress: p } }));
      });
      const final = lastProgress as PipelineProgress | null;
      setCollectStates((prev) => ({
        ...prev,
        [catName]: {
          status: final?.status === "error" ? "error" : "done",
          progress: final,
          videosAdded: final?.videosTotal ?? 0,
        },
      }));
    } catch (err) {
      setCollectStates((prev) => ({
        ...prev,
        [catName]: {
          status: "error",
          progress: null,
        },
      }));
    }
  }

  async function handleCollectCategories() {
    if (selectedCategories.size === 0) return;
    setIsCollecting(true);
    setCollectStates({});
    setLiveProgress(null);
    for (const catName of Array.from(selectedCategories)) {
      await collectCategory(catName, {});
    }
    setIsCollecting(false);
    await loadData();
  }

  async function handleCollectUrls() {
    const urls = urlsText.split("\n").map((u) => u.trim()).filter(Boolean);
    if (urls.length === 0) return;
    setIsCollecting(true);
    setUrlProgress(null);
    try {
      const response = await fetch("/api/pipeline/collect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ maxVideos, nDays, urls }),
      });
      await consumeStream(response, (p) => setUrlProgress(p));
    } finally {
      setIsCollecting(false);
      await loadData();
    }
  }

  async function handleDeleteCategory(catName: string) {
    if (!confirm(`Apagar todos os vídeos da categoria "${catName}"? Esta ação é irreversível.`)) return;
    setDeletingCategory(catName);
    await fetch(`/api/videos?category=${encodeURIComponent(catName)}`, { method: "DELETE" });
    setDeletingCategory(null);
    await loadData();
  }

  async function handleDeleteAll() {
    if (deleteConfirm !== "APAGAR") return;
    setDeletingAll(true);
    await fetch("/api/videos?all=true", { method: "DELETE" });
    setDeletingAll(false);
    setDeleteConfirm("");
    await loadData();
  }

  const urlCount = urlsText.split("\n").filter((u) => u.trim()).length;
  const catList = Array.from(selectedCategories);
  const collectLabel = catList.length === 0
    ? "Seleciona categorias"
    : catList.length === 1
    ? `Recolher ${categories.find((c) => c.name === catList[0])?.displayName || catList[0]}`
    : `Recolher ${catList.length} categorias`;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Recolher Vídeos</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Recolhe vídeos de concorrentes para a tua biblioteca. A análise (Gemini + Claude) faz-se
          depois na página Vídeos.
        </p>
      </div>

      <PageBanner>
        <strong>Por Categoria</strong> — recolhe os reels mais virais de todos os criadores dessa
        categoria. <strong>Por URL</strong> — adiciona reels específicos (Instagram/TikTok). Esta
        fase <strong>não usa AI</strong>: só recolhe. Depois vais a <strong>Vídeos</strong>,
        escolhes a Config e analisas.
      </PageBanner>

      <Tabs defaultValue={defaultTab}>
        <TabsList className="glass h-auto p-1 rounded-xl">
          <TabsTrigger value="categoria" className="rounded-lg gap-1.5">
            <Tag className="h-3.5 w-3.5" /> Por Categoria
          </TabsTrigger>
          <TabsTrigger value="url" className="rounded-lg gap-1.5">
            <Link2 className="h-3.5 w-3.5" /> Por URL
          </TabsTrigger>
        </TabsList>

        {/* ── Por Categoria ── */}
        <TabsContent value="categoria" className="mt-6 space-y-6">
          <div className="glass rounded-2xl p-6 space-y-6">

            {/* Category selection */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">Categorias</Label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={selectAll}
                    className="text-[11px] text-purple-400/80 hover:text-purple-300 transition-colors"
                  >
                    Selecionar todas
                  </button>
                  {selectedCategories.size > 0 && (
                    <>
                      <span className="text-white/20 text-[11px]">·</span>
                      <button
                        type="button"
                        onClick={clearAll}
                        className="text-[11px] text-muted-foreground/60 hover:text-muted-foreground transition-colors"
                      >
                        Limpar
                      </button>
                    </>
                  )}
                </div>
              </div>

              {categories.length === 0 ? (
                <p className="text-xs text-amber-500/80">
                  Sem categorias. Cria em{" "}
                  <Link href="/configuracoes?tab=categorias" className="underline">Configurações</Link>.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => {
                    const isSelected = selectedCategories.has(cat.name);
                    const stats = videoStats?.byCategory[cat.name];
                    const noCreators = cat.creatorsCount === 0;
                    return (
                      <button
                        key={cat.name}
                        type="button"
                        disabled={noCreators}
                        onClick={() => toggleCategory(cat.name)}
                        className={`rounded-xl border px-3 py-2 text-xs transition-all text-left ${
                          noCreators
                            ? "border-white/[0.04] bg-white/[0.01] text-white/20 cursor-not-allowed"
                            : isSelected
                            ? "border-purple-500 bg-purple-500/10 text-purple-200"
                            : "border-white/10 bg-white/[0.03] text-muted-foreground hover:border-white/20"
                        }`}
                      >
                        <div className="font-medium">{cat.displayName}</div>
                        <div className="mt-0.5 text-[10px] opacity-60">
                          {noCreators
                            ? "Sem criadores"
                            : `${cat.creatorsCount} criador${cat.creatorsCount !== 1 ? "es" : ""}${
                                stats && stats.total > 0 ? ` · ${stats.total} vídeos` : ""
                              }`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Date range presets */}
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">Período (vídeos publicados nos últimos)</Label>
              <div className="flex flex-wrap gap-2">
                {DATE_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setNDaysPreset(p.nDays)}
                    className={`rounded-lg border px-3 py-1.5 text-xs transition-all ${
                      nDaysPreset === p.nDays
                        ? "border-purple-500 bg-purple-500/10 text-purple-200"
                        : "border-white/10 bg-white/[0.03] text-muted-foreground hover:border-white/20"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              {nDaysPreset === -1 && (
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    value={customDays}
                    onChange={(e) => setCustomDays(Math.max(1, Math.min(365, Number(e.target.value))))}
                    min={1}
                    max={365}
                    className="w-24 h-8 text-xs rounded-lg glass border-white/[0.08]"
                  />
                  <span className="text-xs text-muted-foreground">dias</span>
                </div>
              )}
            </div>

            {/* Advanced options */}
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <ChevronDown className={`h-3 w-3 transition-transform ${showAdvanced ? "rotate-180" : ""}`} />
                Opções avançadas
              </button>

              {showAdvanced && (
                <div className="space-y-5">
                  {/* ── Global defaults ── */}
                  <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-4 space-y-4">
                    <p className="text-[11px] font-semibold text-muted-foreground/70 uppercase tracking-wide">
                      Padrão — aplica a todas as categorias
                    </p>

                    {/* Max vídeos */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs text-muted-foreground">Max vídeos por criador</Label>
                        <span className="text-sm font-semibold tabular-nums">{maxVideos}</span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={30}
                        step={1}
                        value={maxVideos}
                        onChange={(e) => setMaxVideos(Number(e.target.value))}
                        className="w-full accent-purple-500"
                      />
                      <div className="flex justify-between text-[10px] text-muted-foreground/40">
                        <span>1</span><span>5</span><span>10</span><span>20</span><span>30</span>
                      </div>
                    </div>

                    {/* Min views + Min likes */}
                    <div className="grid gap-3 sm:grid-cols-2">
                      {[
                        { label: "Mínimo de visualizações", val: minViews, set: setMinViews, ph: "Ex: 50000" },
                        { label: "Mínimo de gostos", val: minLikes, set: setMinLikes, ph: "Ex: 1000" },
                      ].map(({ label, val, set, ph }) => (
                        <div key={label} className="space-y-1">
                          <Label className="text-xs text-muted-foreground">{label}</Label>
                          <div className="relative">
                            <Input
                              type="number"
                              value={val}
                              onChange={(e) => set(e.target.value)}
                              placeholder={ph}
                              min={0}
                              className="h-8 text-xs rounded-lg glass border-white/[0.08] pr-9"
                            />
                            {val && Number(val) > 0 && (
                              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-purple-400/70 pointer-events-none">
                                {Number(val) >= 1_000_000
                                  ? (Number(val) / 1_000_000).toFixed(1) + "M"
                                  : Number(val) >= 1_000
                                  ? (Number(val) / 1_000).toFixed(0) + "K"
                                  : val}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="text-[10px] text-muted-foreground/40">Vazio = sem mínimo · Os valores abaixo por categoria sobrepõem estes.</p>
                  </div>

                  {/* ── Per-category overrides ── */}
                  {selectedCategories.size > 0 && (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => setShowPerCat((v) => !v)}
                        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                      >
                        <ChevronDown className={`h-3 w-3 transition-transform ${showPerCat ? "rotate-180" : ""}`} />
                        Personalizar por categoria
                        <span className="text-[10px] text-muted-foreground/40">(sobrepõe o padrão acima)</span>
                      </button>

                      {showPerCat && (
                        <div className="rounded-xl border border-white/[0.06] overflow-hidden">
                          {/* Header */}
                          <div className="grid grid-cols-[1fr_80px_90px_90px] gap-2 px-3 py-2 bg-white/[0.02] border-b border-white/[0.05]">
                            <span className="text-[10px] uppercase tracking-wide text-muted-foreground/50">Categoria</span>
                            <span className="text-[10px] uppercase tracking-wide text-muted-foreground/50 text-center">Max vídeos</span>
                            <span className="text-[10px] uppercase tracking-wide text-muted-foreground/50 text-center">Min views</span>
                            <span className="text-[10px] uppercase tracking-wide text-muted-foreground/50 text-center">Min gostos</span>
                          </div>

                          {/* Rows for selected categories */}
                          {categories
                            .filter((c) => selectedCategories.has(c.name))
                            .map((cat) => {
                              const ov = getCatOverride(cat.name);
                              return (
                                <div
                                  key={cat.name}
                                  className="grid grid-cols-[1fr_80px_90px_90px] gap-2 items-center px-3 py-2 border-b border-white/[0.04] last:border-0 hover:bg-white/[0.01]"
                                >
                                  <span className="text-xs truncate">{cat.displayName}</span>

                                  {/* Max vídeos */}
                                  <div className="flex items-center gap-1">
                                    <Input
                                      type="number"
                                      min={1}
                                      max={30}
                                      value={ov.maxVideos}
                                      onChange={(e) => setCatField(cat.name, "maxVideos", e.target.value)}
                                      placeholder={String(maxVideos)}
                                      className="h-7 text-xs text-center rounded-md glass border-white/[0.08] px-1 w-full"
                                    />
                                  </div>

                                  {/* Min views */}
                                  <Input
                                    type="number"
                                    min={0}
                                    value={ov.minViews}
                                    onChange={(e) => setCatField(cat.name, "minViews", e.target.value)}
                                    placeholder={minViews || "—"}
                                    className="h-7 text-xs text-center rounded-md glass border-white/[0.08] px-1"
                                  />

                                  {/* Min gostos */}
                                  <Input
                                    type="number"
                                    min={0}
                                    value={ov.minLikes}
                                    onChange={(e) => setCatField(cat.name, "minLikes", e.target.value)}
                                    placeholder={minLikes || "—"}
                                    className="h-7 text-xs text-center rounded-md glass border-white/[0.08] px-1"
                                  />
                                </div>
                              );
                            })}

                          <div className="px-3 py-2 bg-white/[0.01] border-t border-white/[0.05]">
                            <p className="text-[10px] text-muted-foreground/40">
                              Vazio = usa o padrão global acima. O período é sempre global.
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <p className="text-[10px] text-muted-foreground">
              Instagram precisa de cookies de login (configura em{" "}
              <Link href="/configuracoes?tab=criadores" className="underline">Configurações → Criadores</Link>).
              TikTok funciona sem login.
            </p>

            <Button
              onClick={handleCollectCategories}
              disabled={isCollecting || selectedCategories.size === 0}
              size="lg"
              className="w-full rounded-xl h-12 bg-gradient-to-r from-purple-500 to-indigo-600 border-0"
            >
              {isCollecting ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> A recolher...</>
              ) : (
                <><Play className="h-4 w-4" /> {collectLabel}</>
              )}
            </Button>
          </div>

          {/* Per-category progress */}
          {Object.keys(collectStates).length > 0 && (
            <div className="space-y-2">
              {Array.from(selectedCategories).map((catName) => {
                const cat = categories.find((c) => c.name === catName);
                const state = collectStates[catName];
                if (!state) return null;
                return (
                  <div
                    key={catName}
                    className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3"
                  >
                    {state.status === "running" && <Loader2 className="h-4 w-4 animate-spin text-purple-400 shrink-0" />}
                    {state.status === "done" && <CheckCircle2 className="h-4 w-4 text-green-400 shrink-0" />}
                    {state.status === "error" && <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />}
                    {state.status === "idle" && <Circle className="h-4 w-4 text-white/20 shrink-0" />}
                    <span className="text-sm flex-1">{cat?.displayName || catName}</span>
                    {state.status === "done" && (
                      <span className="text-xs text-green-400/70">
                        {state.progress?.videosTotal ?? 0} vídeos recolhidos
                      </span>
                    )}
                    {state.status === "running" && state.progress && (
                      <span className="text-xs text-muted-foreground">
                        {state.progress.creatorsCompleted}/{state.progress.creatorsTotal} criadores
                      </span>
                    )}
                    {state.status === "error" && (
                      <span className="text-xs text-red-400/70">Erro</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {liveProgress && isCollecting && (
            <PipelineProgressPanel
              progress={liveProgress}
              totalProgress={progressPct(liveProgress)}
              accent="purple"
              logEndRef={logEndRef}
            />
          )}
        </TabsContent>

        {/* ── Por URL ── */}
        <TabsContent value="url" className="mt-6 space-y-6">
          <div className="glass rounded-2xl p-6 space-y-5">
            <div>
              <Label className="text-xs text-muted-foreground">URLs (um por linha)</Label>
              <Textarea
                value={urlsText}
                onChange={(e) => setUrlsText(e.target.value)}
                placeholder={`https://www.instagram.com/reel/...\nhttps://www.tiktok.com/@user/video/...`}
                rows={8}
                className="mt-1.5 rounded-xl glass border-white/[0.08] font-mono text-xs"
              />
              {urlCount > 0 && (
                <p className="text-[10px] text-muted-foreground mt-1">{urlCount} URL(s)</p>
              )}
            </div>
            <Button
              onClick={handleCollectUrls}
              disabled={isCollecting || urlCount === 0}
              size="lg"
              className="w-full rounded-xl h-12 bg-gradient-to-r from-teal-500 to-cyan-600 border-0"
            >
              {isCollecting ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> A recolher...</>
              ) : (
                <><Link2 className="h-4 w-4" /> Recolher URLs</>
              )}
            </Button>
          </div>
          {urlProgress && (
            <PipelineProgressPanel
              progress={urlProgress}
              totalProgress={progressPct(urlProgress)}
              accent="purple"
              logEndRef={logEndRef}
            />
          )}
        </TabsContent>
      </Tabs>

      {/* ── Gestão da Biblioteca ── */}
      <div className="rounded-2xl border border-white/[0.08] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowLibrary((v) => !v)}
          className="w-full flex items-center justify-between px-5 py-4 hover:bg-white/[0.02] transition-colors"
        >
          <div className="flex items-center gap-3">
            <Film className="h-4 w-4 text-muted-foreground/60" />
            <span className="text-sm font-medium">Gestão da biblioteca</span>
            {videoStats && (
              <span className="text-xs text-muted-foreground/60">
                {videoStats.total} vídeos · {videoStats.analyzed} analisados
              </span>
            )}
          </div>
          {showLibrary ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground/40" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground/40" />
          )}
        </button>

        {showLibrary && (
          <div className="border-t border-white/[0.06] px-5 py-5 space-y-5">
            {/* Per-category table */}
            <div className="rounded-xl border border-white/[0.08] overflow-hidden">
              <div className="grid grid-cols-[1fr_auto_auto_auto_auto] text-[10px] uppercase tracking-wide text-muted-foreground/50 px-4 py-2 border-b border-white/[0.06] bg-white/[0.01]">
                <span>Categoria</span>
                <span className="text-right pr-6">Total</span>
                <span className="text-right pr-6">Analisados</span>
                <span className="text-right pr-6">Visual</span>
                <span />
              </div>
              {statsLoading ? (
                <p className="text-xs text-muted-foreground px-4 py-3">A carregar...</p>
              ) : categories.length === 0 ? (
                <p className="text-xs text-muted-foreground px-4 py-3">Nenhuma categoria.</p>
              ) : (
                categories.map((cat) => {
                  const s = videoStats?.byCategory[cat.name] ?? { total: 0, analyzed: 0, withStructured: 0 };
                  return (
                    <div
                      key={cat.name}
                      className="group grid grid-cols-[1fr_auto_auto_auto_auto] items-center px-4 py-2.5 border-b border-white/[0.04] last:border-0 hover:bg-white/[0.02]"
                    >
                      <span className="text-sm">{cat.displayName}</span>
                      <span className="text-xs text-muted-foreground pr-6 text-right">{s.total}</span>
                      <span className={`text-xs pr-6 text-right ${s.analyzed > 0 ? "text-green-400/70" : "text-muted-foreground/40"}`}>
                        {s.analyzed}
                      </span>
                      <span className={`text-xs pr-6 text-right ${s.withStructured > 0 ? "text-blue-400/70" : "text-muted-foreground/40"}`}>
                        {s.withStructured}
                      </span>
                      <div className="flex items-center justify-end">
                        {s.total > 0 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(cat.name)}
                            disabled={deletingCategory === cat.name}
                            className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 text-[11px] text-red-400/70 hover:text-red-400 px-2 py-1 rounded"
                          >
                            {deletingCategory === cat.name ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Trash2 className="h-3 w-3" />
                            )}
                            Apagar
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Delete all */}
            {videoStats && videoStats.total > 0 && (
              <div className="rounded-xl border border-red-500/10 bg-red-500/[0.03] p-4 space-y-3">
                <p className="text-xs font-medium text-red-400/80">Apagar todos os vídeos</p>
                <p className="text-xs text-muted-foreground/60">
                  Remove todos os <strong>{videoStats.total}</strong> vídeos da biblioteca. As análises serão apagadas. Esta ação é irreversível.
                </p>
                <div className="flex items-center gap-3">
                  <Input
                    value={deleteConfirm}
                    onChange={(e) => setDeleteConfirm(e.target.value)}
                    placeholder='Escreve "APAGAR" para confirmar'
                    className="h-8 text-xs w-56 border-red-500/20 bg-red-500/5"
                  />
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={deleteConfirm !== "APAGAR" || deletingAll}
                    onClick={handleDeleteAll}
                    className="gap-1.5 h-8"
                  >
                    {deletingAll ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                    Apagar tudo
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function RecolherPage() {
  return (
    <Suspense>
      <RecolherContent />
    </Suspense>
  );
}
