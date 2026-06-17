"use client";

import { useEffect, useState } from "react";
import { Save, RotateCcw, CheckCircle2, Clapperboard, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ProductionTemplate } from "@/lib/types";

const EMPTY_TEMPLATE: ProductionTemplate = {
  rolePrompt: "",
  scriptInstructions: "",
  filmingGuideInstructions: "",
  editingSpecInstructions: "",
  rules: "",
};

const TEMPLATE_FIELDS: { key: keyof ProductionTemplate; label: string; rows: number; hint: string }[] = [
  {
    key: "rolePrompt",
    label: "Papel do Claude (director criativo)",
    rows: 4,
    hint: "Quem é o Claude nesta tarefa, o que não deve inventar, que tom usar.",
  },
  {
    key: "scriptInstructions",
    label: "Instruções — Secção 0: Script (3 versões)",
    rows: 8,
    hint: "Estrutura interna de cada versão e regras de escrita. O output são SEMPRE 3 versões em texto puro com [pausa] — esse formato é fixo no prompt.",
  },
  {
    key: "filmingGuideInstructions",
    label: "Instruções — Secção A: Guia de Filmagem",
    rows: 8,
    hint: "O que indicar por cena: posição do corpo, enquadramento, ângulo, movimento de câmara no take, diálogo, outfit, takes. Máx 6–8 clips e tabela-checklist são fixos no prompt.",
  },
  {
    key: "editingSpecInstructions",
    label: "Instruções — Secção B: Editing Spec (elementos visuais)",
    rows: 10,
    hint: "Directrizes para os elementos visuais extra (overlays, animações, transições). Sem SFX; música só como sugestão. O formato estruturado e o catálogo de templates são fixos no prompt.",
  },
  {
    key: "rules",
    label: "Regras (aplicadas a todas as secções)",
    rows: 6,
    hint: "Restrições de ritmo, língua, CTA ladder, fidelidade ao script.",
  },
];

export function ProducaoTab() {
  const [template, setTemplate] = useState<ProductionTemplate>(EMPTY_TEMPLATE);
  const [framework, setFramework] = useState("");
  const [loading, setLoading] = useState(true);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/production/template").then((r) => r.json()),
      fetch("/api/production/framework").then((r) => r.json()),
    ]).then(([tmpl, fw]: [ProductionTemplate, { content: string }]) => {
      setTemplate(tmpl);
      setFramework(fw.content);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  function updateTemplate(field: keyof ProductionTemplate, value: string) {
    setTemplate((prev) => ({ ...prev, [field]: value }));
    setDirty(true);
    setSaved(false);
  }

  function updateFramework(value: string) {
    setFramework(value);
    setDirty(true);
    setSaved(false);
  }

  async function handleSave() {
    setSaving(true);
    await Promise.all([
      fetch("/api/production/template", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(template),
      }),
      fetch("/api/production/framework", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: framework }),
      }),
    ]);
    setSaving(false);
    setDirty(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  async function handleReset() {
    if (!confirm("Repor o template de produção para os valores por defeito?")) return;
    const res = await fetch("/api/production/template?reset=true");
    const defaults: ProductionTemplate = await res.json();
    setTemplate(defaults);
    setDirty(false);
    setSaved(false);
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Template de Produção</h2>
        <p className="mt-1 text-sm text-muted-foreground max-w-2xl">
          Define o framework estratégico e como o Claude gera os Production Briefs. Estes campos
          são injectados directamente no prompt de geração.
        </p>
      </div>

      <div className="rounded-xl border border-white/[0.08] bg-white/[0.05] px-4 py-3 text-xs space-y-1.5 text-muted-foreground">
        <p className="font-medium text-foreground/70 flex items-center gap-1.5">
          <Info className="h-3.5 w-3.5 text-amber-400/70" />
          O que o Claude recebe automaticamente
        </p>
        <p>
          <strong className="text-foreground/70">Marca</strong> (brand.json) ·{" "}
          <strong className="text-foreground/70">Framework</strong> (abaixo) ·{" "}
          <strong className="text-foreground/70">Script escolhido</strong> ·{" "}
          <strong className="text-foreground/70">Papel na Produção</strong> de cada categoria ·{" "}
          <strong className="text-foreground/70">Análises Gemini</strong> dos top vídeos ·{" "}
          <strong className="text-foreground/70">Template</strong> (abaixo).
          Edita na tab <em>Marca</em>, <em>Categorias</em> ou <em>Scripts</em> conforme o campo.
        </p>
      </div>

      {/* Framework */}
      <Card>
        <CardHeader className="pb-3 flex-row items-center gap-2">
          <span className="text-lg">🧭</span>
          <p className="text-sm font-medium">Framework Estratégico DOORS</p>
        </CardHeader>
        <CardContent className="space-y-3 border-t border-white/[0.06] pt-5">
          <p className="text-xs text-muted-foreground/70">
            Contexto estratégico da marca: modos de conteúdo, escada de CTA, as duas dores, posicionamento, tom de voz e público.
            É injectado no prompt antes do script.
          </p>
          {loading ? (
            <p className="text-xs text-muted-foreground">A carregar...</p>
          ) : (
            <Textarea
              value={framework}
              onChange={(e) => updateFramework(e.target.value)}
              rows={16}
              className="font-mono text-xs leading-relaxed"
              placeholder="# DOORS — Framework Estratégico de Conteúdo&#10;&#10;## Os 4 Modos de Conteúdo..."
            />
          )}
        </CardContent>
      </Card>

      {/* Template fields */}
      <Card>
        <CardHeader className="pb-3 flex-row items-center gap-2">
          <Clapperboard className="h-4 w-4 text-amber-400 shrink-0" />
          <p className="text-sm font-medium">Instruções para o Claude</p>
        </CardHeader>
        <CardContent className="space-y-5 border-t border-white/[0.06] pt-5">
          {loading ? (
            <p className="text-xs text-muted-foreground">A carregar...</p>
          ) : (
            <>
              {TEMPLATE_FIELDS.map(({ key, label, rows, hint }) => (
                <div key={key} className="space-y-1.5">
                  <Label className="text-xs font-medium">{label}</Label>
                  {hint && <p className="text-xs text-muted-foreground/70">{hint}</p>}
                  <Textarea
                    value={template[key]}
                    onChange={(e) => updateTemplate(key, e.target.value)}
                    rows={rows}
                    className="font-mono text-xs leading-relaxed"
                  />
                </div>
              ))}
            </>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          onClick={handleSave}
          disabled={saving || !dirty}
          className="gap-1.5 bg-amber-600 hover:bg-amber-500"
        >
          {saved ? (
            <><CheckCircle2 className="h-3.5 w-3.5" /> Guardado</>
          ) : (
            <><Save className="h-3.5 w-3.5" /> {saving ? "A guardar..." : "Guardar tudo"}</>
          )}
        </Button>
        <Button size="sm" variant="outline" onClick={handleReset} className="gap-1.5">
          <RotateCcw className="h-3.5 w-3.5" /> Repor template (mantém framework)
        </Button>
        {dirty && (
          <span className="text-xs text-amber-500/80 self-center">Alterações por guardar</span>
        )}
      </div>
    </div>
  );
}
