"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Clapperboard,
  Loader2,
  AlertCircle,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Trash2,
  CheckCircle2,
  Circle,
  ArrowRight,
  ExternalLink,
  Map,
  Wand2,
  Video,
  GitBranch,
  RefreshCw,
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
import { MarkdownContent } from "@/components/markdown-content";
import type { Category, ProductionBrief, ProductionRefinement } from "@/lib/types";

type BriefWithRefinements = ProductionBrief & { refinements: ProductionRefinement[] };

type CategoryWithCount = Category & { creatorsCount: number };

interface Script {
  id: string;
  title: string;
  mode: string;
  ctaLevel: string;
  hook: string;
  body: string;
  isPlaceholder: boolean;
}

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

const CTA_LABEL: Record<string, string> = {
  none: "Sem CTA",
  soft: "CTA suave",
  direct: "CTA directo",
};

const MODE_COLOR: Record<string, string> = {
  Educação: "bg-blue-500/10 text-blue-300 border-blue-500/20",
  Storytelling: "bg-purple-500/10 text-purple-300 border-purple-500/20",
  Entretenimento: "bg-orange-500/10 text-orange-300 border-orange-500/20",
  Comunidade: "bg-green-500/10 text-green-300 border-green-500/20",
};

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  async function handleCopy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <Button size="sm" variant="outline" onClick={handleCopy} className="gap-1.5 h-8 text-xs">
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? "Copiado!" : label}
    </Button>
  );
}

type StepStatus = "done" | "partial" | "empty";

// ─── Readiness step rows ──────────────────────────────────────────────────────

function StepCard({
  num,
  label,
  detail,
  subDetail,
  status,
  href,
  linkLabel,
  tip,
}: {
  num: number;
  label: string;
  detail: string;
  subDetail?: string;
  status: StepStatus;
  href: string;
  linkLabel: string;
  tip: string;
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
            <Link
              href={href}
              className="shrink-0 flex items-center gap-1 text-xs text-amber-400/70 hover:text-amber-300 transition-colors"
            >
              {linkLabel} <ArrowRight className="h-3 w-3" />
            </Link>
          )}
        </div>
        <p className={`text-xs ${status === "done" ? "text-green-400/70" : status === "partial" ? "text-amber-400/70" : "text-white/25"}`}>
          {detail}
        </p>
        {subDetail && status !== "empty" && (
          <p className="text-xs text-muted-foreground/50">{subDetail}</p>
        )}
        <p className="text-xs text-muted-foreground/40 italic">{tip}</p>
      </div>
    </div>
  );
}

// ─── Context map field row ────────────────────────────────────────────────────

function ContextRow({ field }: { field: ContextField }) {
  const dot =
    field.status === "ok" ? "bg-green-400" :
    field.status === "partial" ? "bg-amber-400" :
    "bg-white/20";

  return (
    <Link
      href={field.href}
      className="group flex items-start gap-3 px-4 py-2.5 hover:bg-white/[0.03] transition-colors rounded-lg cursor-pointer"
    >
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

// ─── Main page ────────────────────────────────────────────────────────────────

export default function ProducaoPage() {
  const [scripts, setScripts] = useState<Script[]>([]);
  const [categories, setCategories] = useState<CategoryWithCount[]>([]);
  const [briefs, setBriefs] = useState<BriefWithRefinements[]>([]);
  const [briefVersions, setBriefVersions] = useState<Record<string, number>>({});
  const [briefRefineInput, setBriefRefineInput] = useState<Record<string, string>>({});
  const [briefRefining, setBriefRefining] = useState<Record<string, boolean>>({});
  const [briefRefineError, setBriefRefineError] = useState<Record<string, string>>({});
  const [briefRegenInput, setBriefRegenInput] = useState<Record<string, string>>({});
  const [briefRegen, setBriefRegen] = useState<Record<string, boolean>>({});
  const [briefRegenError, setBriefRegenError] = useState<Record<string, string>>({});
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [contextFields, setContextFields] = useState<ContextField[]>([]);
  const [loading, setLoading] = useState(true);
  const [contextOpen, setContextOpen] = useState(false);

  const [generationMode, setGenerationMode] = useState<"script" | "scratch">("script");
  const [briefHint, setBriefHint] = useState("");
  const [selectedScript, setSelectedScript] = useState<string>("custom");
  const [customScript, setCustomScript] = useState("");
  const [editableScript, setEditableScript] = useState("");
  const [savingScript, setSavingScript] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(new Set());
  const [platform, setPlatform] = useState<"instagram" | "tiktok" | "both">("instagram");
  const [targetDuration, setTargetDuration] = useState("60s");
  const [onlyStructured, setOnlyStructured] = useState(true);
  const [creativityLevel, setCreativityLevel] = useState<"fiel" | "equilibrado" | "criativo">("equilibrado");

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ scriptReescrito?: string; filmingGuide: string; editingSpec: string; videosUsed: number } | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [refinementInput, setRefinementInput] = useState("");
  const [refining, setRefining] = useState(false);
  const [refineError, setRefineError] = useState("");

  async function load() {
    const [scriptsRes, catsRes, briefsRes, readinessRes, contextRes] = await Promise.all([
      fetch("/api/production"),
      fetch("/api/categories"),
      fetch("/api/production?list=briefs"),
      fetch("/api/production?list=readiness"),
      fetch("/api/production?list=context"),
    ]);
    setScripts(await scriptsRes.json());
    setCategories(await catsRes.json());
    setBriefs(await briefsRes.json());
    setReadiness(await readinessRes.json());
    setContextFields(await contextRes.json());
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  const activeScript = scripts.find((s) => s.id === selectedScript);

  useEffect(() => {
    if (selectedScript !== "custom" && activeScript && !activeScript.isPlaceholder) {
      setEditableScript(activeScript.body);
    } else {
      setEditableScript("");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedScript]);

  const scriptContent = selectedScript === "custom" ? customScript : editableScript;
  const scriptTitle =
    selectedScript === "custom" ? "Script Personalizado" : activeScript?.title || selectedScript.toUpperCase();
  const isScriptModified =
    selectedScript !== "custom" && activeScript && !activeScript.isPlaceholder && editableScript !== activeScript.body;

  // Readiness
  const collectStep: StepStatus = !readiness ? "empty" : readiness.videos.total === 0 ? "empty" : "done";
  const videosStep: StepStatus = !readiness ? "empty"
    : readiness.videos.analyzed === 0 ? "empty"
    : readiness.videos.analyzed < readiness.videos.total ? "partial"
    : "done";
  const scriptsStep: StepStatus = !readiness ? "empty"
    : readiness.scripts.configured === 0 ? "empty"
    : readiness.scripts.configured < readiness.scripts.total ? "partial"
    : "done";
  const rolesStep: StepStatus = !readiness ? "empty"
    : readiness.categories.withProductionRole === 0 ? "empty"
    : readiness.categories.withProductionRole < readiness.categories.total ? "partial"
    : "done";

  const readySteps = [collectStep, videosStep, scriptsStep, rolesStep].filter((s) => s === "done").length;

  // Context map — group by group field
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
    setError("");
  }

  function toggleExpand(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleSaveScript() {
    if (!activeScript || selectedScript === "custom") return;
    setSavingScript(true);
    await fetch("/api/production", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: selectedScript,
        title: activeScript.title,
        mode: activeScript.mode,
        ctaLevel: activeScript.ctaLevel,
        hook: activeScript.hook,
        body: editableScript,
      }),
    });
    await load();
    setSavingScript(false);
  }

  async function handleGenerate() {
    if (generationMode === "scratch") {
      if (!briefHint.trim()) { setError("Escreve uma indicação para o vídeo."); return; }
    } else {
      if (!scriptContent.trim()) { setError("Seleciona um script ou cola um script personalizado."); return; }
    }
    if (selectedCategories.size === 0) { setError("Seleciona pelo menos uma categoria de referência."); return; }
    setGenerating(true);
    setError("");
    setResult(null);
    const payload =
      generationMode === "scratch"
        ? { mode: "scratch", briefHint, categories: Array.from(selectedCategories), platform, targetDuration, onlyStructured, creativityLevel }
        : { mode: "script", scriptContent, scriptTitle, categories: Array.from(selectedCategories), platform, targetDuration, onlyStructured, creativityLevel };
    try {
      const res = await fetch("/api/production", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError((data as { error?: string }).error || `Erro ${res.status} ao gerar production brief.`);
        return;
      }
      setResult({ scriptReescrito: data.scriptReescrito, filmingGuide: data.filmingGuide, editingSpec: data.editingSpec, videosUsed: data.videosUsed });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao gerar production brief.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleDelete(id: string) {
    await fetch(`/api/production?id=${id}`, { method: "DELETE" });
    setBriefs((prev) => prev.filter((b) => b.id !== id));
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
    }
  }

  async function handleHistoryRefine(brief: BriefWithRefinements) {
    const input = briefRefineInput[brief.id]?.trim();
    if (!input) return;
    const versionIdx = briefVersions[brief.id] ?? -1;
    const source = versionIdx >= 0 ? brief.refinements.find((r) => r.version === versionIdx + 1) ?? brief : brief;
    setBriefRefining((p) => ({ ...p, [brief.id]: true }));
    setBriefRefineError((p) => ({ ...p, [brief.id]: "" }));
    try {
      const res = await fetch("/api/production/refine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          briefId: brief.id,
          scriptReescrito: source.scriptReescrito,
          filmingGuide: source.filmingGuide,
          editingSpec: source.editingSpec,
          instructions: input,
          scriptTitle: brief.scriptTitle,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setBriefRefineError((p) => ({ ...p, [brief.id]: data.error || "Erro" })); return; }
      setBriefs((prev) => prev.map((b) => {
        if (b.id !== brief.id) return b;
        const newRef: ProductionRefinement = {
          id: data.refinementId,
          briefId: brief.id,
          version: data.version,
          timestamp: new Date().toISOString(),
          userPrompt: input,
          scriptReescrito: data.scriptReescrito,
          filmingGuide: data.filmingGuide,
          editingSpec: data.editingSpec,
        };
        return { ...b, refinements: [...b.refinements, newRef] };
      }));
      setBriefVersions((p) => ({ ...p, [brief.id]: (brief.refinements.length) }));
      setBriefRefineInput((p) => ({ ...p, [brief.id]: "" }));
    } catch (e) {
      setBriefRefineError((p) => ({ ...p, [brief.id]: e instanceof Error ? e.message : "Erro" }));
    } finally {
      setBriefRefining((p) => ({ ...p, [brief.id]: false }));
    }
  }

  async function handleRegenBrief(brief: BriefWithRefinements) {
    const versionIdx = briefVersions[brief.id] ?? -1;
    const source = versionIdx >= 0 ? (brief.refinements.sort((a, b) => a.version - b.version)[versionIdx] ?? brief) : brief;
    const cats: string[] = (() => { try { return JSON.parse(brief.categoriesUsed) as string[]; } catch { return [brief.categoriesUsed]; } })();
    setBriefRegen((p) => ({ ...p, [brief.id]: true }));
    setBriefRegenError((p) => ({ ...p, [brief.id]: "" }));
    try {
      const res = await fetch("/api/production/regen-brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          briefId: brief.id,
          scriptReescrito: source.scriptReescrito ?? "",
          filmingGuide: source.filmingGuide ?? "",
          userHint: briefRegenInput[brief.id]?.trim() || undefined,
          categories: cats,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setBriefRegenError((p) => ({ ...p, [brief.id]: data.error || "Erro" })); return; }
      // The API already saved the refinement; reload briefs list
      const freshRes = await fetch("/api/production?list=briefs");
      const freshBriefs = await freshRes.json() as BriefWithRefinements[];
      setBriefs(freshBriefs);
      const updatedBrief = freshBriefs.find(b => b.id === brief.id);
      if (updatedBrief) {
        setBriefVersions((p) => ({ ...p, [brief.id]: updatedBrief.refinements.length - 1 }));
      }
      setBriefRegenInput((p) => ({ ...p, [brief.id]: "" }));
    } catch (e) {
      setBriefRegenError((p) => ({ ...p, [brief.id]: e instanceof Error ? e.message : "Erro" }));
    } finally {
      setBriefRegen((p) => ({ ...p, [brief.id]: false }));
    }
  }

  async function handleRefine() {
    if (!result || !refinementInput.trim()) return;
    setRefining(true);
    setRefineError("");
    try {
      const res = await fetch("/api/production/refine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scriptReescrito: result.scriptReescrito ?? "",
          filmingGuide: result.filmingGuide,
          editingSpec: result.editingSpec,
          instructions: refinementInput,
          scriptTitle,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRefineError(data.error || "Erro ao refinar brief.");
        return;
      }
      setResult({ ...result, scriptReescrito: data.scriptReescrito, filmingGuide: data.filmingGuide, editingSpec: data.editingSpec });
      setRefinementInput("");
    } catch (e) {
      setRefineError(e instanceof Error ? e.message : "Erro ao refinar brief.");
    } finally {
      setRefining(false);
    }
  }

  return (
    <div className="space-y-6">

      {/* ── Header ── */}
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600">
          <Clapperboard className="h-4 w-4 text-white" />
        </div>
        <div>
          <h1 className="text-lg font-semibold">Produção</h1>
          <p className="text-xs text-muted-foreground">
            Gera Filming Guide + Editing Spec a partir do script e das análises dos vídeos concorrentes
          </p>
        </div>
      </div>

      {/* ── Guia de preparação ── */}
      <div className="glass rounded-2xl overflow-hidden">
        <div className="px-4 py-3 flex items-center justify-between border-b border-white/[0.06]">
          <div className="flex items-center gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground/70">
              Guia de preparação
            </p>
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
              readySteps === 4 ? "bg-green-500/10 text-green-400" :
              readySteps >= 2 ? "bg-amber-500/10 text-amber-400" :
              "bg-white/5 text-white/30"
            }`}>
              {readySteps}/4 completos
            </span>
          </div>
        </div>

        <StepCard
          num={1}
          label="Recolher vídeos dos concorrentes"
          detail={readiness
            ? readiness.videos.total === 0
              ? "Nenhum vídeo recolhido ainda"
              : `${readiness.videos.total} vídeos em biblioteca`
            : "A carregar..."}
          subDetail="Vídeos recolhidos por categoria, sem AI — apenas metadados e links"
          status={collectStep}
          href="/recolher"
          linkLabel="Recolher Vídeos"
          tip="Em Recolher Vídeos: seleciona categorias, define o período (ex: últimos 30 dias) e clica Recolher. Os vídeos ficam em biblioteca sem análise."
        />

        <StepCard
          num={2}
          label="Analisar vídeos com Gemini + Claude"
          detail={readiness
            ? readiness.videos.analyzed === 0
              ? "Nenhum vídeo analisado — vai a Vídeos e analisa"
              : `${readiness.videos.analyzed}/${readiness.videos.total} analisados · ${readiness.videos.withStructured} com análise visual`
            : "A carregar..."}
          subDetail={readiness && readiness.videos.analyzed > 0
            ? `A análise visual estruturada (${readiness.videos.withStructured} vídeos) enriquece o Editing Spec com timestamps de hook, cortes e pacing exactos`
            : undefined}
          status={videosStep}
          href="/videos"
          linkLabel="Ir para Vídeos"
          tip="Em Vídeos: seleciona os pendentes, escolhe uma Config com Structured Analysis activo e clica Analisar. A análise visual é opcional mas recomendada — o Editing Spec fica muito mais específico."
        />

        <StepCard
          num={3}
          label="Preencher os scripts V1–V8"
          detail={readiness
            ? `${readiness.scripts.configured}/${readiness.scripts.total} scripts preenchidos`
            : "A carregar..."}
          subDetail="Os scripts seguem a escada de CTA: V1–V2 sem produto, V3–V4 suave, V5–V6 hint, V7–V8 directo"
          status={scriptsStep}
          href="/configuracoes?tab=scripts"
          linkLabel="Configurações → Scripts"
          tip="Em Configurações → Scripts: preenche título, modo, CTA e guião completo para cada Vx. O guião é injectado directamente no prompt — o Claude adapta o formato mas nunca altera o conteúdo."
        />

        <StepCard
          num={4}
          label="Definir o Papel na Produção de cada categoria"
          detail={readiness
            ? `${readiness.categories.withProductionRole}/${readiness.categories.total} categorias configuradas`
            : "A carregar..."}
          subDetail="O Papel na Produção diz ao Claude o que extrair de cada categoria: ritmos, formatos, padrões visuais"
          status={rolesStep}
          href="/configuracoes?tab=categorias"
          linkLabel="Configurações → Categorias"
          tip="Em Configurações → Categorias: edita cada categoria e preenche 'Papel na Produção'. Ex: 'Renovação — extrair timing de reveal before/after, frequência de cortes, uso de silêncio vs música'."
        />

        {!loading && readySteps < 4 && (
          <div className="px-4 py-3 bg-amber-500/[0.04] border-t border-amber-500/10">
            <p className="text-xs text-amber-300/60">
              {collectStep === "empty"
                ? "Começa pelo passo 1 — sem vídeos recolhidos não há referências para o brief."
                : videosStep === "empty"
                ? "Com vídeos recolhidos, o próximo passo é analisá-los (passo 2) — sem análise não há conteúdo para o brief."
                : scriptsStep === "empty"
                ? "Preenche pelo menos um script (passo 3) para que o Claude saiba o conteúdo a adaptar."
                : "Podes gerar agora — os campos em falta ficam como placeholders no brief."}
            </p>
          </div>
        )}
      </div>

      {/* ── Mapa de contexto ── */}
      <div className="glass rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setContextOpen((v) => !v)}
          className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/[0.05] transition-colors"
        >
          <div className="flex items-center gap-2">
            <Map className="h-3.5 w-3.5 text-muted-foreground/50" />
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground/70">
              Mapa de contexto — o que vai para o prompt
            </span>
            {!loading && (
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                contextOk === contextTotal ? "bg-green-500/10 text-green-400" :
                contextOk > contextTotal / 2 ? "bg-amber-500/10 text-amber-400" :
                "bg-white/5 text-white/30"
              }`}>
                {contextOk}/{contextTotal} campos preenchidos
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground/40">
              {contextOpen ? "comprimir" : "expandir"}
            </span>
            {contextOpen ? (
              <ChevronUp className="h-3.5 w-3.5 text-muted-foreground/40" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground/40" />
            )}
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
                        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/50">
                          {group}
                        </span>
                        <span className={`text-xs ${groupOk === fields.length ? "text-green-400/50" : "text-amber-400/50"}`}>
                          {groupOk}/{fields.length}
                        </span>
                      </div>
                      {fields.map((field) => (
                        <ContextRow key={field.id} field={field} />
                      ))}
                    </div>
                  );
                })}
              </div>
            )}
            <div className="px-4 py-3 border-t border-white/[0.06] bg-white/[0.03]">
              <p className="text-xs text-muted-foreground/40">
                Clica em qualquer campo para ir directamente à sua edição em Configurações.
                Os campos ● verde estão preenchidos · ● âmbar estão parcialmente preenchidos · ● cinza estão vazios.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* ── Generator ── */}
      <Card>
        <CardHeader className="pb-3">
          <p className="text-sm font-medium">Configurar brief</p>
        </CardHeader>
        <CardContent className="space-y-6">

          {/* Mode toggle */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Modo de geração</Label>
            <div className="flex rounded-lg border border-white/[0.08] overflow-hidden w-fit">
              {(["script", "scratch"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => { setGenerationMode(m); setError(""); }}
                  className={`px-4 py-2 text-xs font-medium transition-colors border-r border-white/[0.06] last:border-r-0 ${
                    generationMode === m
                      ? "bg-amber-500/20 text-amber-300"
                      : "text-muted-foreground hover:text-foreground hover:bg-white/[0.03]"
                  }`}
                >
                  {m === "script" ? "Com Script" : "Do Zero"}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground/50">
              {generationMode === "script"
                ? "Adapta um script existente (V1–V8) com base nos vídeos virais de referência."
                : "Cria um script original de raiz — dá apenas uma indicação do tema e o Claude faz o resto."}
            </p>
          </div>

          {/* Script (mode: script) */}
          {generationMode === "script" && (
          <div className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Script base</Label>
            <Select value={selectedScript} onValueChange={setSelectedScript}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Seleciona um script..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="custom">Personalizado (colar abaixo)</SelectItem>
                {scripts.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    <span className="font-medium">{s.id.toUpperCase()}</span>
                    {!s.isPlaceholder && s.title && <span className="ml-2 text-muted-foreground">— {s.title}</span>}
                    {s.isPlaceholder && <span className="ml-2 text-white/25">(por preencher)</span>}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {selectedScript !== "custom" && activeScript && !activeScript.isPlaceholder && (
              <div className="rounded-xl border border-white/[0.10] bg-white/[0.05] p-4 space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex flex-wrap gap-2">
                    {activeScript.mode && (
                      <span className={`text-xs border rounded-md px-2 py-0.5 ${MODE_COLOR[activeScript.mode] || "bg-white/5 text-muted-foreground border-white/10"}`}>
                        {activeScript.mode}
                      </span>
                    )}
                    {activeScript.ctaLevel && (
                      <span className="text-xs border border-white/10 bg-white/5 text-muted-foreground rounded-md px-2 py-0.5">
                        {CTA_LABEL[activeScript.ctaLevel] || activeScript.ctaLevel}
                      </span>
                    )}
                    {isScriptModified && (
                      <span className="text-xs border border-amber-500/30 bg-amber-500/10 text-amber-400 rounded-md px-2 py-0.5">
                        Modificado
                      </span>
                    )}
                  </div>
                  {isScriptModified && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={handleSaveScript}
                      disabled={savingScript}
                      className="h-6 text-xs px-2 rounded-lg glass border-white/[0.08] text-amber-400 hover:text-amber-300 gap-1"
                    >
                      {savingScript ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                      Guardar
                    </Button>
                  )}
                </div>
                {activeScript.hook && (
                  <p className="text-xs text-muted-foreground italic">Hook: &ldquo;{activeScript.hook}&rdquo;</p>
                )}
                <Textarea
                  rows={8}
                  value={editableScript}
                  onChange={(e) => setEditableScript(e.target.value)}
                  className="font-mono text-xs resize-y"
                />
              </div>
            )}

            {selectedScript !== "custom" && activeScript?.isPlaceholder && (
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-4 flex items-center gap-3">
                <AlertCircle className="h-4 w-4 text-amber-400/60 shrink-0" />
                <p className="text-xs text-white/40 flex-1">Este script ainda não foi preenchido.</p>
                <Link href="/configuracoes?tab=scripts" className="text-xs text-amber-400/70 hover:text-amber-300 flex items-center gap-1">
                  Preencher <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            )}

            {selectedScript === "custom" && (
              <Textarea
                placeholder="Cola aqui o guião completo do vídeo..."
                rows={8}
                value={customScript}
                onChange={(e) => setCustomScript(e.target.value)}
                className="font-mono text-xs"
              />
            )}
          </div>
          )}

          {/* Brief hint (mode: scratch) */}
          {generationMode === "scratch" && (
          <div className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Indicação do vídeo</Label>
            <Textarea
              placeholder="Ex: Os 3 erros mais comuns ao remodelar uma cozinha e como evitá-los…"
              rows={3}
              value={briefHint}
              onChange={(e) => setBriefHint(e.target.value)}
              className="text-sm"
            />
            <p className="text-xs text-muted-foreground/50">
              Descreve o tema, a intenção ou o gancho do vídeo. Não precisas de script — o Claude cria tudo de raiz com base nos vídeos virais das categorias que seleccionares.
            </p>
          </div>
          )}

          {/* Categories */}
          <div className="space-y-3">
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
                    <button
                      key={cat.name}
                      onClick={() => toggleCategory(cat.name)}
                      className={`rounded-lg border px-3 py-2 text-xs transition-all text-left ${
                        selectedCategories.has(cat.name)
                          ? "border-amber-500 bg-amber-500/10 text-amber-200"
                          : "border-white/10 bg-white/[0.03] text-muted-foreground hover:border-white/20"
                      }`}
                    >
                      <div className="font-medium">{cat.displayName}</div>
                      <div className={`mt-0.5 text-xs ${hasAnalyzed ? "text-green-400/60" : "text-white/25"}`}>
                        {stats
                          ? stats.analyzed === 0 ? "Sem vídeos analisados"
                          : `${stats.analyzed} analisados · ${stats.withStructured} visual`
                          : ""}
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
              <Label className="text-xs">Requer análise visual</Label>
              <div className="flex items-center gap-2 h-8">
                <button
                  type="button"
                  role="switch"
                  aria-checked={onlyStructured}
                  onClick={() => setOnlyStructured((v) => !v)}
                  className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${onlyStructured ? "bg-amber-500" : "bg-white/10"}`}
                >
                  <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ${onlyStructured ? "translate-x-4" : "translate-x-0"}`} />
                </button>
                <span className="text-xs text-muted-foreground">{onlyStructured ? "Activo" : "Desligado"}</span>
              </div>
              <p className="text-xs text-muted-foreground/50">
                {onlyStructured
                  ? "Usa apenas vídeos com análise visual (hooks, cortes, pacing). A análise de texto Gemini é sempre incluída para todos."
                  : "Usa todos os vídeos analisados, mesmo sem análise visual — Editing Spec menos detalhado."}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Criatividade</Label>
              <div className="flex rounded-lg border border-white/[0.08] overflow-hidden h-8">
                {(["fiel", "equilibrado", "criativo"] as const).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setCreativityLevel(level)}
                    className={`flex-1 text-xs font-medium transition-colors border-r border-white/[0.06] last:border-r-0 ${
                      creativityLevel === level
                        ? "bg-amber-500/20 text-amber-300"
                        : "text-muted-foreground hover:text-foreground hover:bg-white/[0.03]"
                    }`}
                  >
                    {level === "fiel" ? "Fiel" : level === "equilibrado" ? "Equilibrado" : "Criativo"}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground/50">
                {generationMode === "scratch"
                  ? creativityLevel === "fiel"
                    ? "Segue de perto a estrutura mais usada nos vídeos de referência"
                    : creativityLevel === "criativo"
                    ? "Máxima liberdade — só o tema é fixo; hook, ritmo e estrutura são completamente originais"
                    : "Adopta padrões dos vídeos virais mas adapta-os naturalmente ao tema"
                  : creativityLevel === "fiel"
                  ? "Script quase inalterado — só adapta regras técnicas e timings"
                  : creativityLevel === "criativo"
                  ? "Reescreve tudo — hook, falas, ritmo, estrutura — inspirado nos criadores virais"
                  : "Reescreve as falas e o flow adoptando a linguagem natural dos vídeos de referência, mantendo o tema e CTA"}
              </p>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2">
              <AlertCircle className="h-3.5 w-3.5 text-red-400 shrink-0" />
              <p className="text-xs text-red-400">{error}</p>
            </div>
          )}

          <div className="flex items-center gap-3">
            <Button
              onClick={handleGenerate}
              disabled={generating}
              className="gap-2 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500"
            >
              {generating ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> A gerar...</>
              ) : (
                <><Clapperboard className="h-4 w-4" /> Gerar Production Brief</>
              )}
            </Button>
            {generating && <p className="text-xs text-muted-foreground">30–60 segundos...</p>}
          </div>
        </CardContent>
      </Card>

      {/* ── Result ── */}
      {result && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">Production Brief gerado</p>
            <CopyButton text={[result.scriptReescrito, result.filmingGuide, result.editingSpec].filter(Boolean).join("\n\n")} label="Copiar Tudo" />
          </div>

          {/* SECÇÃO 0 — Script Reescrito */}
          {result.scriptReescrito && (
            <div className="rounded-2xl border border-indigo-500/25 bg-indigo-950/20">
              <div className="flex items-center justify-between px-4 py-3 border-b border-indigo-500/10">
                <span className="text-xs font-semibold uppercase tracking-wide text-indigo-300">Secção 0 — Script Reescrito</span>
                <CopyButton text={result.scriptReescrito} label="Copiar Script" />
              </div>
              <div className="p-4"><MarkdownContent content={result.scriptReescrito} variant="concepts" /></div>
            </div>
          )}

          <div className="rounded-2xl border border-amber-500/20 bg-amber-950/20">
            <div className="flex items-center justify-between px-4 py-3 border-b border-amber-500/10">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-amber-300">Secção A — Filming Guide</span>
                <Badge variant="outline" className="text-xs border-amber-500/30 text-amber-400/70">{result.videosUsed} vídeos</Badge>
              </div>
              <CopyButton text={result.filmingGuide} label="Copiar A" />
            </div>
            <div className="p-4"><MarkdownContent content={result.filmingGuide} variant="concepts" /></div>
          </div>
          <div className="rounded-2xl border border-zinc-600/30 bg-zinc-900/50">
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-600/20">
              <span className="text-xs font-semibold uppercase tracking-wide text-zinc-300">Secção B — Editing Spec</span>
              <CopyButton text={result.editingSpec} label="Copiar B" />
            </div>
            <div className="p-4">
              <pre className="text-xs text-zinc-200 whitespace-pre-wrap font-mono leading-relaxed">{result.editingSpec}</pre>
            </div>
          </div>

          {/* Refinamento via chat */}
          <div className="glass rounded-2xl p-4 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground/70">
              Refinar com Claude
            </p>
            <Textarea
              placeholder="Ex: Torna o hook mais directo e agressivo. Remove as indicações de b-roll da cena 2. A linguagem do bloco A está ainda demasiado formal — reescreve com mais coloquialismo."
              rows={3}
              value={refinementInput}
              onChange={(e) => setRefinementInput(e.target.value)}
              className="font-mono text-xs"
            />
            <Button
              onClick={handleRefine}
              disabled={refining || !refinementInput.trim()}
              className="gap-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 border-0"
            >
              {refining ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> A refinar...</>
              ) : (
                <><Wand2 className="h-4 w-4" /> Refinar Brief</>
              )}
            </Button>
            {refineError && (
              <div className="flex items-start gap-2 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2">
                <AlertCircle className="h-3.5 w-3.5 text-red-400 shrink-0 mt-0.5" />
                <p className="text-xs text-red-400 break-all">{refineError}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Past briefs ── */}
      {briefs.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm font-medium text-muted-foreground">Briefs anteriores</p>
          {briefs.map((brief) => {
            const isExp = expanded.has(brief.id);
            const cats = (() => { try { return JSON.parse(brief.categoriesUsed) as string[]; } catch { return [brief.categoriesUsed]; } })();
            const sortedRefs = [...brief.refinements].sort((a, b) => a.version - b.version);
            const activeVerIdx = briefVersions[brief.id] ?? -1; // -1 = original
            const activeSource: { scriptReescrito: string; filmingGuide: string; editingSpec: string; userPrompt?: string } =
              activeVerIdx >= 0
                ? (sortedRefs[activeVerIdx] ?? brief)
                : brief;

            return (
              <Card key={brief.id} className={`group ${brief.readyForVideo ? "ring-1 ring-purple-500/30" : ""}`}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium truncate">{brief.scriptTitle}</p>
                        {brief.readyForVideo && (
                          <Badge className="text-xs bg-purple-500/20 text-purple-300 border-purple-500/30 shrink-0">
                            Pronto para Vídeo
                          </Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {cats.map((c) => <Badge key={c} variant="secondary" className="text-xs">{c}</Badge>)}
                        <Badge variant="outline" className="text-xs">{brief.targetDuration}</Badge>
                        <Badge variant="outline" className="text-xs">{brief.platform}</Badge>
                        <Badge variant="outline" className="text-xs">{brief.videosUsed} vídeos</Badge>
                        <span className="text-xs text-muted-foreground self-center">{new Date(brief.dateGenerated).toLocaleDateString("pt-PT")}</span>
                        {sortedRefs.length > 0 && (
                          <Badge variant="outline" className="text-xs gap-1">
                            <GitBranch className="h-2.5 w-2.5" />{sortedRefs.length} versão{sortedRefs.length > 1 ? "ões" : ""}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        size="sm"
                        variant={brief.readyForVideo ? "default" : "outline"}
                        className={`h-7 px-2 text-xs gap-1 transition-all ${brief.readyForVideo ? "bg-purple-600 hover:bg-purple-500 text-white" : "opacity-0 group-hover:opacity-100"}`}
                        onClick={() => handleToggleReady(brief.id)}
                        title={brief.readyForVideo ? "Remover do Editor" : "Marcar como Pronto para Vídeo"}
                      >
                        <Video className="h-3 w-3" />
                        {brief.readyForVideo ? "No Editor" : "→ Editor"}
                      </Button>
                      <Button size="sm" variant="ghost" className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100 text-red-500 hover:text-red-400 transition-opacity" onClick={() => handleDelete(brief.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => toggleExpand(brief.id)}>
                        {isExp ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                {isExp && (
                  <CardContent className="pt-0 border-t border-white/[0.06] mt-2 space-y-4 overflow-visible">
                    {/* Version tabs */}
                    {sortedRefs.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-3">
                        <button
                          onClick={() => setBriefVersions((p) => ({ ...p, [brief.id]: -1 }))}
                          className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${activeVerIdx === -1 ? "bg-white/10 text-white" : "text-muted-foreground hover:text-foreground hover:bg-white/[0.04]"}`}
                        >
                          v0 original
                        </button>
                        {sortedRefs.map((ref, i) => (
                          <button
                            key={ref.id}
                            onClick={() => setBriefVersions((p) => ({ ...p, [brief.id]: i }))}
                            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors max-w-[160px] truncate ${activeVerIdx === i ? "bg-purple-500/20 text-purple-300" : "text-muted-foreground hover:text-foreground hover:bg-white/[0.04]"}`}
                            title={ref.userPrompt}
                          >
                            v{ref.version} &ldquo;{ref.userPrompt.slice(0, 20)}&rdquo;
                          </button>
                        ))}
                      </div>
                    )}
                    {/* Prompt used for this version */}
                    {activeVerIdx >= 0 && sortedRefs[activeVerIdx]?.userPrompt && (
                      <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2">
                        <p className="text-xs text-muted-foreground/60 uppercase tracking-wider mb-1">Prompt usado nesta versão</p>
                        <p className="text-xs text-muted-foreground italic">&ldquo;{sortedRefs[activeVerIdx].userPrompt}&rdquo;</p>
                      </div>
                    )}
                    {/* Content sections */}
                    {activeSource.scriptReescrito && (
                      <div className="rounded-xl border border-indigo-500/25 bg-indigo-950/20 mt-4">
                        <div className="flex items-center justify-between px-4 py-3 border-b border-indigo-500/10">
                          <span className="text-xs font-semibold uppercase tracking-wide text-indigo-300">Secção 0 — Script Reescrito</span>
                          <CopyButton text={activeSource.scriptReescrito} label="Copiar Script" />
                        </div>
                        <div className="p-4">
                          <MarkdownContent content={activeSource.scriptReescrito} variant="concepts" />
                        </div>
                      </div>
                    )}
                    <div className="rounded-xl border border-amber-500/20 bg-amber-950/20">
                      <div className="flex items-center justify-between px-4 py-3 border-b border-amber-500/10">
                        <span className="text-xs font-semibold uppercase tracking-wide text-amber-300">Secção A — Filming Guide</span>
                        <CopyButton text={activeSource.filmingGuide} label="Copiar A" />
                      </div>
                      <div className="p-4">
                        <MarkdownContent content={activeSource.filmingGuide} variant="concepts" />
                      </div>
                    </div>
                    <div className="rounded-xl border border-zinc-600/30 bg-zinc-900/50">
                      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-600/20">
                        <span className="text-xs font-semibold uppercase tracking-wide text-zinc-300">Secção B — Editing Spec</span>
                        <CopyButton text={activeSource.editingSpec} label="Copiar B" />
                      </div>
                      <div className="p-4">
                        <pre className="text-xs text-zinc-200 whitespace-pre-wrap font-mono leading-relaxed">{activeSource.editingSpec}</pre>
                      </div>
                    </div>
                    {/* History refine */}
                    <div className="rounded-xl border border-white/[0.06] p-4 space-y-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Refinar esta versão</p>
                      <Textarea
                        value={briefRefineInput[brief.id] ?? ""}
                        onChange={(e) => setBriefRefineInput((p) => ({ ...p, [brief.id]: e.target.value }))}
                        placeholder={`Ex: "Torna o hook mais agressivo", "Reduz para máximo 4 clips"...`}
                        className="text-sm resize-none h-16 bg-white/[0.03] border-white/[0.06]"
                      />
                      {briefRefineError[brief.id] && (
                        <p className="text-xs text-red-400">{briefRefineError[brief.id]}</p>
                      )}
                      <Button
                        size="sm"
                        className="gap-1.5"
                        disabled={briefRefining[brief.id] || !briefRefineInput[brief.id]?.trim()}
                        onClick={() => handleHistoryRefine(brief)}
                      >
                        {briefRefining[brief.id] ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> A refinar…</> : <><Wand2 className="h-3.5 w-3.5" /> Refinar Brief</>}
                      </Button>
                    </div>

                    {/* Regenerar Creative Brief */}
                    <div className="rounded-xl border border-purple-500/20 bg-purple-950/20 p-4 space-y-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-purple-300">Regenerar Creative Brief</p>
                        <p className="text-xs text-muted-foreground/60 mt-0.5">
                          Gera um novo Creative Brief leve (script + marca + padrões visuais) no formato HyperFrames. Mantém o script e o Filming Guide.
                        </p>
                      </div>
                      <Textarea
                        value={briefRegenInput[brief.id] ?? ""}
                        onChange={(e) => setBriefRegenInput((p) => ({ ...p, [brief.id]: e.target.value }))}
                        placeholder={`Foco adicional (opcional): ex. "mais ênfase no ritmo de cortes", "tom mais urgente"...`}
                        className="text-sm resize-none h-16 bg-white/[0.03] border-white/[0.06]"
                      />
                      {briefRegenError[brief.id] && (
                        <p className="text-xs text-red-400">{briefRegenError[brief.id]}</p>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1.5 border-purple-500/30 text-purple-300 hover:bg-purple-500/10"
                        disabled={briefRegen[brief.id]}
                        onClick={() => handleRegenBrief(brief)}
                      >
                        {briefRegen[brief.id] ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> A regenerar…</> : <><RefreshCw className="h-3.5 w-3.5" /> Regenerar Creative Brief</>}
                      </Button>
                    </div>
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {!loading && briefs.length === 0 && !result && (
        <div className="text-center py-12 text-muted-foreground">
          <Clapperboard className="h-10 w-10 mx-auto mb-3 opacity-20" />
          <p className="text-sm">Nenhum brief ainda. Completa os passos acima e gera o primeiro.</p>
        </div>
      )}
    </div>
  );
}
