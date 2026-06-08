"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  Trash2,
  ChevronDown,
  ChevronUp,
  Loader2,
  AlertCircle,
  Settings2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MarkdownContent } from "@/components/markdown-content";
import { PageBanner } from "@/components/page-banner";
import type { Category, Synthesis } from "@/lib/types";

type CategoryWithCount = Category & { creatorsCount: number };

export default function SintesePage() {
  const [categories, setCategories] = useState<CategoryWithCount[]>([]);
  const [syntheses, setSyntheses] = useState<Synthesis[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [videosPerCategory, setVideosPerCategory] = useState(3);
  const [source, setSource] = useState<"top_views" | "starred" | "recent">("top_views");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  async function load() {
    const [catRes, synRes] = await Promise.all([
      fetch("/api/categories"),
      fetch("/api/synthesis"),
    ]);
    const cats: CategoryWithCount[] = await catRes.json();
    const syns: Synthesis[] = await synRes.json();
    setCategories(cats.filter((c) => c.synthesisPrompt));
    setSyntheses(syns);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  function toggleCategory(name: string) {
    setSelected((prev) => {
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

  async function handleGenerate() {
    if (selected.size === 0) {
      setError("Seleciona pelo menos uma categoria.");
      return;
    }
    setGenerating(true);
    setError("");
    const res = await fetch("/api/synthesis", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categories: Array.from(selected),
        videosPerCategory,
        source,
      }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Erro ao gerar síntese.");
      setGenerating(false);
      return;
    }
    const newSynthesis: Synthesis = await res.json();
    setSyntheses((prev) => [newSynthesis, ...prev]);
    setExpanded((prev) => new Set(prev).add(newSynthesis.id));
    setGenerating(false);
  }

  async function handleDelete(id: string) {
    await fetch(`/api/synthesis?id=${id}`, { method: "DELETE" });
    setSyntheses((prev) => prev.filter((s) => s.id !== id));
  }

  return (
    <div className="max-w-4xl mx-auto px-6 py-8 space-y-8">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 to-pink-600">
          <Sparkles className="h-4 w-4 text-white" />
        </div>
        <div>
          <h1 className="text-lg font-semibold">Síntese Cross-Nicho</h1>
          <p className="text-xs text-muted-foreground">
            Combina aprendizagens de vários nichos — prompts por categoria + estrutura editável
          </p>
        </div>
      </div>

      <PageBanner>
        Relatório estratégico gerado pelo Claude a partir dos vídeos já recolhidos. Precisa de{" "}
        <strong className="text-foreground/80">Marca</strong>, categorias com synthesisPrompt, e
        criadores ligados aos vídeos. Não usa Configs do pipeline.
      </PageBanner>

      {/* Template lives in Configurações */}
      <Link
        href="/configuracoes?tab=sintese"
        className="glass rounded-2xl p-4 flex items-center gap-3 hover:border-white/[0.12] transition-colors"
      >
        <Settings2 className="h-4 w-4 text-purple-400 shrink-0" />
        <div className="flex-1">
          <p className="text-sm font-medium">Editar template da síntese</p>
          <p className="text-[11px] text-muted-foreground">
            O papel do Claude e a estrutura do relatório estão em Configurações → Síntese.
          </p>
        </div>
        <ChevronDown className="h-4 w-4 -rotate-90 text-muted-foreground" />
      </Link>

      {/* Generator panel */}
      <Card>
        <CardHeader className="pb-3">
          <p className="text-sm font-medium">Gerar nova síntese</p>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Category selector */}
          <div className="space-y-2">
            <Label className="text-xs">Categorias a incluir</Label>
            {loading ? (
              <p className="text-xs text-muted-foreground">A carregar...</p>
            ) : categories.length === 0 ? (
              <p className="text-xs text-amber-500/80">
                Nenhuma categoria com prompt de síntese. Vai a{" "}
                <a href="/configuracoes?tab=categorias" className="underline">Categorias</a> e configura o prompt.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <button
                    key={cat.name}
                    onClick={() => toggleCategory(cat.name)}
                    className={`rounded-lg border px-3 py-1.5 text-xs transition-all ${
                      selected.has(cat.name)
                        ? "border-purple-500 bg-purple-500/10 text-purple-300"
                        : "border-white/10 bg-white/[0.03] text-muted-foreground hover:border-white/20"
                    }`}
                  >
                    <span className="font-medium">{cat.displayName}</span>
                    <span className="ml-1.5 opacity-60">{cat.creatorsCount} criadores</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Options row */}
          <div className="flex flex-wrap gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Vídeos por categoria</Label>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={videosPerCategory}
                  onChange={(e) => setVideosPerCategory(Number(e.target.value))}
                  className="w-28 accent-purple-500"
                />
                <span className="text-sm font-medium w-4">{videosPerCategory}</span>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Fonte dos vídeos</Label>
              <Select value={source} onValueChange={(v) => setSource(v as typeof source)}>
                <SelectTrigger className="w-40 h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="top_views">Mais vistos</SelectItem>
                  <SelectItem value="starred">Starred</SelectItem>
                  <SelectItem value="recent">Mais recentes</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2">
              <AlertCircle className="h-3.5 w-3.5 text-red-400 shrink-0" />
              <p className="text-xs text-red-400">{error}</p>
            </div>
          )}

          <Button
            onClick={handleGenerate}
            disabled={generating || selected.size === 0}
            className="gap-2 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500"
          >
            {generating ? (
              <><Loader2 className="h-4 w-4 animate-spin" /> A gerar síntese...</>
            ) : (
              <><Sparkles className="h-4 w-4" /> Gerar Síntese</>
            )}
          </Button>
          {generating && (
            <p className="text-xs text-muted-foreground">
              O Claude está a analisar os vídeos e a combinar técnicas de diferentes nichos. Pode demorar 30-60 segundos...
            </p>
          )}
        </CardContent>
      </Card>

      {/* Past syntheses */}
      {syntheses.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm font-medium text-muted-foreground">Sínteses anteriores</p>
          {syntheses.map((syn) => {
            const isExpanded = expanded.has(syn.id);
            const cats = (() => {
              try { return JSON.parse(syn.categories) as string[]; }
              catch { return [syn.categories]; }
            })();
            return (
              <Card key={syn.id} className="group">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{syn.title}</p>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {cats.map((c) => (
                          <Badge key={c} variant="secondary" className="text-[10px]">{c}</Badge>
                        ))}
                        <Badge variant="outline" className="text-[10px]">
                          {syn.videosUsed} vídeos
                        </Badge>
                        <span className="text-[10px] text-muted-foreground self-center">
                          {new Date(syn.dateGenerated).toLocaleDateString("pt-PT")}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100 text-red-500 hover:text-red-400 transition-opacity"
                        onClick={() => handleDelete(syn.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 w-7 p-0"
                        onClick={() => toggleExpand(syn.id)}
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                {isExpanded && (
                  <CardContent className="pt-0 border-t border-white/[0.06] mt-2">
                    <div className="pt-4">
                      <MarkdownContent content={syn.output} variant="concepts" />
                    </div>
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {!loading && syntheses.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          <Sparkles className="h-10 w-10 mx-auto mb-3 opacity-20" />
          <p className="text-sm">Nenhuma síntese ainda. Seleciona categorias e gera a primeira.</p>
        </div>
      )}
    </div>
  );
}
