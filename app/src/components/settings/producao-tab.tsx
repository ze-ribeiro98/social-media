"use client";

import { useEffect, useState } from "react";
import { Save, RotateCcw, CheckCircle2, Clapperboard, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ProductionTemplate } from "@/lib/types";

const EMPTY_TEMPLATE: ProductionTemplate = {
  roleAndRules: "",
  scriptInstructions: "",
  filmingGuideInstructions: "",
};

const TEMPLATE_FIELDS: { key: keyof ProductionTemplate; label: string; rows: number; hint: string }[] = [
  {
    key: "roleAndRules",
    label: "Papel & Regras do Claude",
    rows: 8,
    hint: "Quem é o Claude nesta tarefa, o que não deve inventar, e as regras aplicadas a todas as secções (ritmo, língua, escada de CTA, fidelidade ao script).",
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
];

export function ProducaoTab() {
  const [template, setTemplate] = useState<ProductionTemplate>(EMPTY_TEMPLATE);
  const [loading, setLoading] = useState(true);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/production/template")
      .then((r) => r.json())
      .then((tmpl: ProductionTemplate) => {
        setTemplate(tmpl);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  function updateTemplate(field: keyof ProductionTemplate, value: string) {
    setTemplate((prev) => ({ ...prev, [field]: value }));
    setDirty(true);
    setSaved(false);
  }

  async function handleSave() {
    setSaving(true);
    await fetch("/api/production/template", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(template),
    });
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
          Define como o Claude gera os Production Briefs. Estes campos são injectados directamente no prompt de geração.
        </p>
      </div>

      <div className="rounded-xl border border-white/[0.08] bg-white/[0.05] px-4 py-3 text-xs space-y-1.5 text-muted-foreground">
        <p className="font-medium text-foreground/70 flex items-center gap-1.5">
          <Info className="h-3.5 w-3.5 text-amber-400/70" />
          O que o Claude recebe automaticamente
        </p>
        <p>
          <strong className="text-foreground/70">Marca</strong> (identidade, público, tom &amp; estratégia) ·{" "}
          <strong className="text-foreground/70">Script escolhido</strong> ·{" "}
          <strong className="text-foreground/70">Papel na Produção</strong> de cada categoria ·{" "}
          <strong className="text-foreground/70">Análises Gemini</strong> dos top vídeos ·{" "}
          <strong className="text-foreground/70">Template</strong> (abaixo).
          Edita na tab <em>Marca</em> ou <em>Categorias</em> conforme o campo.
        </p>
      </div>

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
            <><Save className="h-3.5 w-3.5" /> {saving ? "A guardar..." : "Guardar"}</>
          )}
        </Button>
        <Button size="sm" variant="outline" onClick={handleReset} className="gap-1.5">
          <RotateCcw className="h-3.5 w-3.5" /> Repor template
        </Button>
        {dirty && (
          <span className="text-xs text-amber-500/80 self-center">Alterações por guardar</span>
        )}
      </div>
    </div>
  );
}
