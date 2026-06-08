"use client";

import { useEffect, useState } from "react";
import { Save, RotateCcw, CheckCircle2, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { SynthesisTemplate } from "@/lib/types";

export function SinteseTab() {
  const [template, setTemplate] = useState<SynthesisTemplate>({
    rolePrompt: "",
    structureInstructions: "",
  });
  const [loading, setLoading] = useState(true);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/synthesis/template")
      .then((r) => r.json())
      .then((data) => {
        setTemplate(data.template);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  function update(field: keyof SynthesisTemplate, value: string) {
    setTemplate((prev) => ({ ...prev, [field]: value }));
    setDirty(true);
    setSaved(false);
  }

  async function handleSave() {
    setSaving(true);
    const res = await fetch("/api/synthesis/template", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(template),
    });
    setSaving(false);
    if (!res.ok) return;
    const result: SynthesisTemplate = await res.json();
    setTemplate(result);
    setDirty(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  async function handleReset() {
    if (!confirm("Repor o template de síntese para o valor por defeito?")) return;
    const res = await fetch("/api/synthesis/template", { method: "DELETE" });
    if (!res.ok) return;
    const reset: SynthesisTemplate = await res.json();
    setTemplate(reset);
    setDirty(false);
    setSaved(false);
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Template da Síntese</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Define o papel do Claude e a estrutura do relatório estratégico. Aplica-se a todas as
          sínteses geradas na página <strong className="text-foreground">Síntese</strong>.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-purple-400" />
            <CardDescription className="text-xs">
              O contexto da marca vem da tab Marca; o que extrair de cada nicho vem do prompt de cada
              Categoria.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 border-t border-white/[0.06] pt-4">
          {loading ? (
            <p className="text-xs text-muted-foreground">A carregar...</p>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label className="text-xs">Papel do Claude</Label>
                <Textarea
                  value={template.rolePrompt}
                  onChange={(e) => update("rolePrompt", e.target.value)}
                  rows={3}
                  className="font-mono text-xs"
                  placeholder="Quem é o modelo nesta tarefa..."
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Estrutura do output</Label>
                <Textarea
                  value={template.structureInstructions}
                  onChange={(e) => update("structureInstructions", e.target.value)}
                  rows={14}
                  className="font-mono text-xs leading-relaxed"
                  placeholder="## 1. Primeira secção..."
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={handleSave} disabled={saving || !dirty} className="gap-1.5">
                  {saved ? (
                    <><CheckCircle2 className="h-3.5 w-3.5" /> Guardado</>
                  ) : (
                    <><Save className="h-3.5 w-3.5" /> {saving ? "A guardar..." : "Guardar template"}</>
                  )}
                </Button>
                <Button size="sm" variant="outline" onClick={handleReset} className="gap-1.5">
                  <RotateCcw className="h-3.5 w-3.5" /> Repor defeito
                </Button>
                {dirty && (
                  <span className="text-[10px] text-amber-500/80 self-center">
                    Alterações por guardar
                  </span>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
