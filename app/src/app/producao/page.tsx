"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Clapperboard,
  Loader2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Trash2,
  CheckCircle2,
  Circle,
  ArrowRight,
  ExternalLink,
  Map,
  Video,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { InspirationSection } from "@/components/inspiration-section";
import { ScriptSection } from "@/components/producao/script-section";
import { FilmingSection } from "@/components/producao/filming-section";
import { EditingSection } from "@/components/producao/editing-section";
import type { Category, BriefDocument } from "@/lib/types";

type CategoryWithCount = Category & { creatorsCount: number };

interface Readiness {
  videos: {
    total: number;
    analyzed: number;
    withStructured: number;
    byCategory: Record<string, { total: number; analyzed: number; withStructured: number }>;
  };
  scripts: { total: number; configured: number };
  categories: { total: number; withProductionRole: number };
}

interface ContextField {
  id: string;
  group: string;
  label: string;
  status: "ok" | "partial" | "empty";
  preview: string;
  href: string;
}

type StepStatus = "done" | "partial" | "empty";

function StepCard({
  num, label, detail, status, href, linkLabel, tip,
}: {
  num: number; label: string; detail: string; status: StepStatus;
  href: string; linkLabel: string; tip: string;
}) {
  const icon =
    status === "done" ? (
      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-green-500/15 shrink-0">
        <CheckCircle2 className="h-4 w-4 text-green-400" />
      </div>
    ) : status === "partial" ? (
      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500/15 shrink-0">
        <AlertCircle className="h-4 w-4 text-amber-400" />
      </div>
    ) : (
      <div className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 shrink-0">
        <span className="text-xs font-mono text-white/30">{num}</span>
      </div>
    );

  return (
    <div className={`flex gap-4 px-4 py-4 border-b border-white/[0.04] last:border-0 ${status === "empty" ? "opacity-50" : ""}`}>
      {icon}
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-start justify-between gap-2">
          <p className={`text-sm font-medium ${status === "empty" ? "text-white/40" : ""}`}>{label}</p>
          {status !== "done" && (
            <Link href={href} className="shrink-0 flex items-center gap-1 text-xs text-amber-400/70 hover:text-amber-300 transition-colors">
              {linkLabel} <ArrowRight className="h-3 w-3" />
            </Link>
          )}
        </div>
        <p className={`text-xs ${status === "done" ? "text-green-400/70" : status === "partial" ? "text-amber-400/70" : "text-white/25"}`}>
          {detail}
        </p>
        <p className="text-xs text-muted-foreground/40 italic">{tip}</p>
      </div>
    </div>
  );
}

function ContextRow({ field }: { field: ContextField }) {
  const dot = field.status === "ok" ? "bg-green-400" : field.status === "partial" ? "bg-amber-400" : "bg-white/20";
  return (
    <Link href={field.href} className="group flex items-start gap-3 px-4 py-2.5 hover:bg-white/[0.03] transition-colors rounded-lg cursor-pointer">
      <span className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${dot}`} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-medium text-foreground/80">{field.label}</span>
          <ExternalLink className="h-3 w-3 text-muted-foreground/30 opacity-0 group-hover:opacity-100 transition-opacity" />
        </div>
        <p className={`text-xs mt-0.5 truncate ${field.status === "empty" ? "text-white/25 italic" : "text-muted-foreground/50"}`}>
          {field.preview}
        </p>
      </div>
    </Link>
  );
}

// ── Brief row in "past briefs" list ──────────────────────────────────────────

function BriefListRow({
  doc,
  onSelect,
  onDelete,
  onToggleReady,
}: {
  doc: BriefDocument;
  onSelect: () => void;
  onDelete: () => void;
  onToggleReady: () => void;
}) {
  const cats: string[] = (() => { try { return JSON.parse(doc.categoriesUsed) as string[]; } catch { return [doc.categoriesUsed]; } })();
  const hasScriptVersions = !!doc.scriptVersions;
  const hasFinalScript = !!doc.finalScript?.text;
  const hasFilming = !!doc.filmingGuide?.current;
  const hasEditing = !!doc.editingSpec?.currentJson;
  const isLegacy = !!doc.legacy;

  return (
    <Card className={`group cursor-pointer hover:border-white/20 transition-colors ${doc.readyForVideo ? "ring-1 ring-purple-500/30" : ""}`}>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <button type="button" onClick={onSelect} className="flex-1 min-w-0 text-left">
            <div className="flex items-center gap-2">
              <p className="text-sm font-medium truncate">{doc.scriptTitle}</p>
              {doc.readyForVideo && (
                <Badge className="text-xs bg-purple-500/20 text-purple-300 border-purple-500/30 shrink-0">
                  Pronto para Vídeo
                </Badge>
              )}
              {isLegacy && (
                <Badge variant="outline" className="text-xs text-zinc-400 border-zinc-600/40 shrink-0">legado</Badge>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {cats.map((c) => <Badge key={c} variant="secondary" className="text-xs">{c}</Badge>)}
              <Badge variant="outline" className="text-xs">{doc.targetDuration}</Badge>
              <Badge variant="outline" className="text-xs">{doc.platform}</Badge>
              <span className="text-xs text-muted-foreground self-center">
                {new Date(doc.dateGenerated).toLocaleDateString("pt-PT")}
              </span>
            </div>
            {/* Progress chips */}
            {!isLegacy && (
              <div className="flex gap-1.5 mt-2 flex-wrap">
                {[
                  { label: "3 versões", done: hasScriptVersions },
                  { label: "Script Final", done: hasFinalScript },
                  { label: "Secção A", done: hasFilming },
                  { label: "Secção B", done: hasEditing },
                ].map(({ label, done }) => (
                  <span key={label} className={`flex items-center gap-1 text-xs px-1.5 py-0.5 rounded border ${done ? "border-green-500/30 bg-green-500/5 text-green-400/70" : "border-white/10 text-white/20"}`}>
                    {done ? <CheckCircle2 className="h-2.5 w-2.5" /> : <Circle className="h-2.5 w-2.5" />}
                    {label}
                  </span>
                ))}
              </div>
            )}
          </button>
          <div className="flex items-center gap-1 shrink-0">
            <Button
              size="sm"
              variant={doc.readyForVideo ? "default" : "outline"}
              className={`h-7 px-2 text-xs gap-1 transition-all ${doc.readyForVideo ? "bg-purple-600 hover:bg-purple-500 text-white" : "opacity-0 group-hover:opacity-100"}`}
              onClick={(e) => { e.stopPropagation(); onToggleReady(); }}
              title={doc.readyForVideo ? "Remover marcação" : "Marcar como Pronto para Vídeo"}
            >
              <Video className="h-3 w-3" />
              {doc.readyForVideo ? "Pronto" : "→ Clips"}
            </Button>
            <Button
              size="sm" variant="ghost"
              className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100 text-red-500 hover:text-red-400 transition-opacity"
              onClick={(e) => { e.stopPropagation(); onDelete(); }}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </CardHeader>
    </Card>
  );
}

// ── Active brief view (stepper) ───────────────────────────────────────────────

function ActiveBriefView({
  doc,
  onDocChange,
  onClose,
}: {
  doc: BriefDocument;
  onDocChange: (doc: BriefDocument) => void;
  onClose: () => void;
}) {
  const hasFinalScript = !!doc.finalScript?.text;
  const cats: string[] = (() => { try { return JSON.parse(doc.categoriesUsed) as string[]; } catch { return [doc.categoriesUsed]; } })();

  return (
    <div className="space-y-4">
      {/* Brief header */}
      <div className="glass rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold truncate">{doc.scriptTitle}</p>
          <div className="flex flex-wrap gap-1.5 mt-1">
            {cats.map((c) => <Badge key={c} variant="secondary" className="text-xs">{c}</Badge>)}
            <Badge variant="outline" className="text-xs">{doc.targetDuration}</Badge>
            <Badge variant="outline" className="text-xs">{doc.platform}</Badge>
            <Badge variant="outline" className="text-xs">{doc.mode === "do-zero" ? "Do Zero" : "Com Script"}</Badge>
            {doc.creativityLevel && (
              <Badge variant="outline" className="text-xs capitalize">{doc.creativityLevel}</Badge>
            )}
          </div>
        </div>
        <Button size="sm" variant="ghost" onClick={onClose} className="text-xs text-muted-foreground shrink-0">
          ← Todos os briefs
        </Button>
      </div>

      {/* Secção 0 */}
      <ScriptSection doc={doc} onDocChange={onDocChange} />

      {/* Secções A + B */}
      <div className={`space-y-4 transition-opacity ${hasFinalScript ? "opacity-100" : "opacity-60"}`}>
        {!hasFinalScript && (
          <p className="text-xs text-center text-muted-foreground/50 py-1">
            As secções A e B ficam disponíveis após guardar o Script Final acima.
            Depois podes gerá-las em paralelo.
          </p>
        )}
        <FilmingSection doc={doc} onDocChange={onDocChange} />
        <EditingSection doc={doc} onDocChange={onDocChange} />
      </div>

      {/* Workflow links — informative, both always accessible */}
      {hasFinalScript && (
        <div className="glass rounded-2xl px-4 py-3 space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Próximo passo</p>
          <div className="flex flex-wrap gap-2">
            <a href={`/video/${doc.id}`}>
              <Button size="sm" variant="outline" className="gap-1.5 text-xs">
                <span>🎬</span> Criar Clips (Remotion)
              </Button>
            </a>
            <a href={`/edicao/${doc.id}`}>
              <Button size="sm" variant="outline" className="gap-1.5 text-xs">
                <span>✂️</span> Edição Completa
              </Button>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function ProducaoPage() {
  const [categories, setCategories] = useState<CategoryWithCount[]>([]);
  const [briefs, setBriefs] = useState<BriefDocument[]>([]);
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [contextFields, setContextFields] = useState<ContextField[]>([]);
  const [loading, setLoading] = useState(true);
  const [contextOpen, setContextOpen] = useState(false);

  // Generator state
  const [generationMode, setGenerationMode] = useState<"com-script" | "do-zero">("com-script");
  const [scriptContent, setScriptContent] = useState("");
  const [briefHint, setBriefHint] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(new Set());
  const [platform, setPlatform] = useState<"instagram" | "tiktok" | "both">("instagram");
  const [targetDuration, setTargetDuration] = useState("60s");
  const [onlyStructured, setOnlyStructured] = useState(true);
  const [creativityLevel, setCreativityLevel] = useState<"fiel" | "equilibrado" | "criativo">("equilibrado");
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState("");

  // Active brief (stepper view)
  const [activeBriefId, setActiveBriefId] = useState<string | null>(null);
  const [activeDoc, setActiveDoc] = useState<BriefDocument | null>(null);
  const [briefsListOpen, setBriefsListOpen] = useState(true);

  async function load() {
    const [catsRes, briefsRes, readinessRes, contextRes] = await Promise.all([
      fetch("/api/categories"),
      fetch("/api/production?list=briefs"),
      fetch("/api/production?list=readiness"),
      fetch("/api/production?list=context"),
    ]);
    setCategories(await catsRes.json());
    setBriefs(await briefsRes.json());
    setReadiness(await readinessRes.json());
    setContextFields(await contextRes.json());
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function loadBrief(id: string) {
    const res = await fetch(`/api/production?brief=${id}`);
    if (res.ok) {
      const doc: BriefDocument = await res.json();
      setActiveDoc(doc);
      setBriefs((prev) => prev.map((b) => b.id === id ? doc : b));
    }
  }

  function handleDocChange(doc: BriefDocument) {
    setActiveDoc(doc);
    setBriefs((prev) => prev.map((b) => b.id === doc.id ? doc : b));
  }

  function handleSelectBrief(id: string) {
    setActiveBriefId(id);
    loadBrief(id);
    setBriefsListOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDelete(id: string) {
    if (!confirm("Apagar este brief?")) return;
    await fetch(`/api/production?id=${id}`, { method: "DELETE" });
    setBriefs((prev) => prev.filter((b) => b.id !== id));
    if (activeBriefId === id) { setActiveBriefId(null); setActiveDoc(null); }
  }

  async function handleToggleReady(id: string) {
    const res = await fetch("/api/production", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const data = await res.json();
    if (res.ok) {
      setBriefs((prev) => prev.map((b) => b.id === id ? { ...b, readyForVideo: data.readyForVideo } : b));
      if (activeDoc?.id === id) setActiveDoc((d) => d ? { ...d, readyForVideo: data.readyForVideo } : d);
    }
  }

  async function handleGenerate() {
    if (generationMode === "do-zero") {
      if (!briefHint.trim()) { setGenError("Escreve uma indicação para o vídeo."); return; }
    } else {
      if (!scriptContent.trim()) { setGenError("Cola o script base."); return; }
    }
    if (selectedCategories.size === 0) { setGenError("Seleciona pelo menos uma categoria de referência."); return; }
    setGenerating(true);
    setGenError("");
    try {
      const res = await fetch("/api/production/scripts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: generationMode,
          scriptContent: generationMode === "com-script" ? scriptContent : undefined,
          briefHint: generationMode === "do-zero" ? briefHint : undefined,
          categories: Array.from(selectedCategories),
          platform,
          targetDuration,
          onlyStructured,
          creativityLevel,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setGenError(data.error || "Erro ao gerar scripts"); return; }
      // Reload briefs and open the new brief
      await load();
      handleSelectBrief(data.id);
    } catch (e) {
      setGenError(e instanceof Error ? e.message : "Erro ao gerar scripts.");
    } finally {
      setGenerating(false);
    }
  }

  // Readiness
  const collectStep: StepStatus = !readiness ? "empty" : readiness.videos.total === 0 ? "empty" : "done";
  const videosStep: StepStatus = !readiness ? "empty" : readiness.videos.analyzed === 0 ? "empty" : readiness.videos.analyzed < readiness.videos.total ? "partial" : "done";
  const rolesStep: StepStatus = !readiness ? "empty" : readiness.categories.withProductionRole === 0 ? "empty" : readiness.categories.withProductionRole < readiness.categories.total ? "partial" : "done";
  const readySteps = [collectStep, videosStep, rolesStep].filter((s) => s === "done").length;

  const contextGroups = contextFields.reduce<Record<string, ContextField[]>>((acc, f) => {
    if (!acc[f.group]) acc[f.group] = [];
    acc[f.group].push(f);
    return acc;
  }, {});
  const contextOk = contextFields.filter((f) => f.status === "ok").length;
  const contextTotal = contextFields.length;

  function toggleCategory(name: string) {
    setSelectedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
    setGenError("");
  }

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600">
          <Clapperboard className="h-4 w-4 text-white" />
        </div>
        <div>
          <h1 className="text-lg font-semibold">Produção</h1>
          <p className="text-xs text-muted-foreground">
            Gera 3 versões de script → combina o Script Final → Guia de Filmagem + Editing Spec
          </p>
        </div>
      </div>

      {/* Active brief stepper */}
      {activeBriefId && activeDoc && (
        <ActiveBriefView
          doc={activeDoc}
          onDocChange={handleDocChange}
          onClose={() => { setActiveBriefId(null); setActiveDoc(null); setBriefsListOpen(true); }}
        />
      )}

      {/* Readiness guide (collapsible when brief is active) */}
      {!activeBriefId && (
        <>
          <div className="glass rounded-2xl overflow-hidden">
            <div className="px-4 py-3 flex items-center justify-between border-b border-white/[0.06]">
              <div className="flex items-center gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground/70">
                  Preparação
                </p>
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${readySteps === 3 ? "bg-green-500/10 text-green-400" : readySteps >= 1 ? "bg-amber-500/10 text-amber-400" : "bg-white/5 text-white/30"}`}>
                  {readySteps}/3 completos
                </span>
              </div>
            </div>
            <StepCard num={1} label="Recolher vídeos dos concorrentes"
              detail={readiness ? readiness.videos.total === 0 ? "Nenhum vídeo recolhido" : `${readiness.videos.total} vídeos em biblioteca` : "A carregar..."}
              status={collectStep} href="/recolher" linkLabel="Recolher Vídeos"
              tip="Seleciona categorias, define o período e clica Recolher. Os vídeos ficam em biblioteca sem análise." />
            <StepCard num={2} label="Analisar vídeos com Gemini + Claude"
              detail={readiness ? readiness.videos.analyzed === 0 ? "Nenhum vídeo analisado" : `${readiness.videos.analyzed}/${readiness.videos.total} analisados · ${readiness.videos.withStructured} com análise visual` : "A carregar..."}
              status={videosStep} href="/videos" linkLabel="Ir para Vídeos"
              tip="Em Vídeos: seleciona pendentes, escolhe Config com Structured Analysis e clica Analisar." />
            <StepCard num={3} label="Definir o Papel na Produção por categoria"
              detail={readiness ? `${readiness.categories.withProductionRole}/${readiness.categories.total} categorias configuradas` : "A carregar..."}
              status={rolesStep} href="/configuracoes?tab=categorias" linkLabel="Configurações → Categorias"
              tip="Em Configurações → Categorias: edita cada categoria e preenche 'Papel na Produção'." />
          </div>

          {/* Context map */}
          <div className="glass rounded-2xl overflow-hidden">
            <button type="button" onClick={() => setContextOpen((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/[0.05] transition-colors">
              <div className="flex items-center gap-2">
                <Map className="h-3.5 w-3.5 text-muted-foreground/50" />
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground/70">
                  Mapa de contexto — o que vai para o prompt
                </span>
                {!loading && (
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${contextOk === contextTotal ? "bg-green-500/10 text-green-400" : contextOk > contextTotal / 2 ? "bg-amber-500/10 text-amber-400" : "bg-white/5 text-white/30"}`}>
                    {contextOk}/{contextTotal} campos preenchidos
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted-foreground/40">{contextOpen ? "comprimir" : "expandir"}</span>
                {contextOpen ? <ChevronUp className="h-3.5 w-3.5 text-muted-foreground/40" /> : <ChevronDown className="h-3.5 w-3.5 text-muted-foreground/40" />}
              </div>
            </button>
            {contextOpen && (
              <div className="border-t border-white/[0.06]">
                {loading ? (
                  <p className="text-xs text-muted-foreground px-4 py-4">A carregar...</p>
                ) : (
                  <div className="divide-y divide-white/[0.04]">
                    {Object.entries(contextGroups).map(([group, fields]) => {
                      const groupOk = fields.filter((f) => f.status === "ok").length;
                      return (
                        <div key={group}>
                          <div className="flex items-center justify-between px-4 py-2 bg-white/[0.04]">
                            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/50">{group}</span>
                            <span className={`text-xs ${groupOk === fields.length ? "text-green-400/50" : "text-amber-400/50"}`}>{groupOk}/{fields.length}</span>
                          </div>
                          {fields.map((field) => <ContextRow key={field.id} field={field} />)}
                        </div>
                      );
                    })}
                  </div>
                )}
                <div className="px-4 py-3 border-t border-white/[0.06] bg-white/[0.03]">
                  <p className="text-xs text-muted-foreground/40">
                    Clica em qualquer campo para ir directamente à edição em Configurações.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Inspiration */}
          <InspirationSection />

          {/* Generator */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-400/70" />
                <p className="text-sm font-medium">Novo brief — gerar 3 versões de script</p>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">

              {/* Mode toggle */}
              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Modo</Label>
                <div className="flex rounded-lg border border-white/[0.08] overflow-hidden w-fit">
                  {(["com-script", "do-zero"] as const).map((m) => (
                    <button key={m} type="button" onClick={() => { setGenerationMode(m); setGenError(""); }}
                      className={`px-4 py-2 text-xs font-medium transition-colors border-r border-white/[0.06] last:border-r-0 ${generationMode === m ? "bg-amber-500/20 text-amber-300" : "text-muted-foreground hover:text-foreground hover:bg-white/[0.03]"}`}>
                      {m === "com-script" ? "Com Script" : "Do Zero"}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground/50">
                  {generationMode === "com-script"
                    ? "Pega num script base (existente ou colado) e adapta-o em 3 versões distintas."
                    : "Cria 3 versões originais a partir de uma indicação — sem script de base."}
                </p>
              </div>

              {generationMode === "com-script" && (
                <div className="space-y-1.5">
                  <Label className="text-xs">Script base</Label>
                  <Textarea
                    placeholder="Cola aqui o guião completo do vídeo..."
                    rows={6}
                    value={scriptContent}
                    onChange={(e) => setScriptContent(e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
              )}

              {generationMode === "do-zero" && (
                <div className="space-y-1.5">
                  <Label className="text-xs">Indicação do vídeo</Label>
                  <Textarea
                    placeholder="Ex: Os 3 erros mais comuns ao remodelar uma cozinha e como evitá-los…"
                    rows={3}
                    value={briefHint}
                    onChange={(e) => setBriefHint(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground/50">
                    Descreve o tema ou gancho. O Claude cria 3 versões de raiz com base nos vídeos virais.
                  </p>
                </div>
              )}

              {/* Categories */}
              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Categorias de referência
                </Label>
                {loading ? (
                  <p className="text-xs text-muted-foreground">A carregar...</p>
                ) : categories.length === 0 ? (
                  <p className="text-xs text-amber-500/80">
                    Nenhuma categoria. <Link href="/configuracoes?tab=categorias" className="underline">Vai a Categorias</Link>.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {categories.map((cat) => {
                      const stats = readiness?.videos.byCategory[cat.name];
                      const hasAnalyzed = (stats?.analyzed ?? 0) > 0;
                      return (
                        <button key={cat.name} onClick={() => toggleCategory(cat.name)}
                          className={`rounded-lg border px-3 py-2 text-xs transition-all text-left ${selectedCategories.has(cat.name) ? "border-amber-500 bg-amber-500/10 text-amber-200" : "border-white/10 bg-white/[0.03] text-muted-foreground hover:border-white/20"}`}>
                          <div className="font-medium">{cat.displayName}</div>
                          <div className={`mt-0.5 text-xs ${hasAnalyzed ? "text-green-400/60" : "text-white/25"}`}>
                            {stats ? stats.analyzed === 0 ? "Sem vídeos analisados" : `${stats.analyzed} analisados · ${stats.withStructured} visual` : ""}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Options */}
              <div className="flex flex-wrap gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">Plataforma</Label>
                  <Select value={platform} onValueChange={(v) => setPlatform(v as typeof platform)}>
                    <SelectTrigger className="w-44 h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="instagram">Instagram Reels</SelectItem>
                      <SelectItem value="tiktok">TikTok</SelectItem>
                      <SelectItem value="both">Ambas</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Duração alvo</Label>
                  <Select value={targetDuration} onValueChange={setTargetDuration}>
                    <SelectTrigger className="w-32 h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="30s">30 segundos</SelectItem>
                      <SelectItem value="60s">60 segundos</SelectItem>
                      <SelectItem value="90s">90 segundos</SelectItem>
                      <SelectItem value="2-3min">2–3 minutos</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Só análise visual</Label>
                  <div className="flex items-center gap-2 h-8">
                    <button type="button" role="switch" aria-checked={onlyStructured}
                      onClick={() => setOnlyStructured((v) => !v)}
                      className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${onlyStructured ? "bg-amber-500" : "bg-white/10"}`}>
                      <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ${onlyStructured ? "translate-x-4" : "translate-x-0"}`} />
                    </button>
                    <span className="text-xs text-muted-foreground">{onlyStructured ? "Activo" : "Desligado"}</span>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Criatividade</Label>
                  <div className="flex rounded-lg border border-white/[0.08] overflow-hidden h-8">
                    {(["fiel", "equilibrado", "criativo"] as const).map((level) => (
                      <button key={level} type="button" onClick={() => setCreativityLevel(level)}
                        className={`flex-1 text-xs font-medium px-3 transition-colors border-r border-white/[0.06] last:border-r-0 ${creativityLevel === level ? "bg-amber-500/20 text-amber-300" : "text-muted-foreground hover:text-foreground hover:bg-white/[0.03]"}`}>
                        {level === "fiel" ? "Fiel" : level === "equilibrado" ? "Equilibrado" : "Criativo"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {genError && (
                <div className="flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2">
                  <AlertCircle className="h-3.5 w-3.5 text-red-400 shrink-0" />
                  <p className="text-xs text-red-400">{genError}</p>
                </div>
              )}

              <div className="flex items-center gap-3">
                <Button onClick={handleGenerate} disabled={generating}
                  className="gap-2 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500">
                  {generating ? (
                    <><Loader2 className="h-4 w-4 animate-spin" /> A gerar 3 versões...</>
                  ) : (
                    <><Sparkles className="h-4 w-4" /> Gerar 3 Versões de Script</>
                  )}
                </Button>
                {generating && <p className="text-xs text-muted-foreground">30–60 segundos...</p>}
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Past briefs */}
      {briefs.length > 0 && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setBriefsListOpen((v) => !v)}
            className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            {briefsListOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            Briefs anteriores
            <span className="text-xs text-muted-foreground/50">({briefs.length})</span>
          </button>

          {briefsListOpen && (
            <div className="space-y-2">
              {briefs.map((brief) => (
                <BriefListRow
                  key={brief.id}
                  doc={brief}
                  onSelect={() => handleSelectBrief(brief.id)}
                  onDelete={() => handleDelete(brief.id)}
                  onToggleReady={() => handleToggleReady(brief.id)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {!loading && briefs.length === 0 && !activeBriefId && (
        <div className="text-center py-12 text-muted-foreground">
          <Clapperboard className="h-10 w-10 mx-auto mb-3 opacity-20" />
          <p className="text-sm">Nenhum brief ainda. Configura o gerador acima e clica em "Gerar 3 Versões".</p>
        </div>
      )}
    </div>
  );
}
