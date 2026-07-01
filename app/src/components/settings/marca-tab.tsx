"use client";

import { useEffect, useState } from "react";
import { Save, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import type { BrandProfile } from "@/lib/types";

const EMPTY: BrandProfile = {
  name: "",
  identity: "",
  audience: "",
  strategy: "",
};

export function MarcaTab() {
  const [form, setForm] = useState<BrandProfile>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/brand")
      .then((r) => r.json())
      .then((data: BrandProfile) => { setForm({ ...EMPTY, ...data }); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  function set(field: keyof BrandProfile, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setSaved(false);
  }

  async function handleSave() {
    setSaving(true);
    await fetch("/api/brand", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-muted-foreground text-sm">A carregar perfil...</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground max-w-lg">
          Contexto da tua marca — usado em conceitos novos (Recolher), nos Production Briefs e na Síntese.
        </p>
        <Button onClick={handleSave} disabled={saving} className="gap-2">
          {saved ? (
            <><CheckCircle2 className="h-4 w-4" /> Guardado</>
          ) : (
            <><Save className="h-4 w-4" /> {saving ? "A guardar..." : "Guardar"}</>
          )}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Marca</CardTitle>
          <CardDescription className="text-xs">
            Quatro campos que alimentam todos os prompts de geração. Escreve à vontade — quanto mais rico, melhores os outputs.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-1.5">
            <Label className="text-xs">Nome da marca</Label>
            <Input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Ex: DOORS" />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Identidade, Posicionamento &amp; Diferenciais</Label>
            <p className="text-xs text-muted-foreground/70">
              O que é a marca, a missão, como te posicionas e o que te torna único.
            </p>
            <Textarea
              value={form.identity}
              onChange={(e) => set("identity", e.target.value)}
              placeholder="Descrição, missão, posicionamento e diferenciais principais..."
              rows={8}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Público-alvo</Label>
            <Textarea
              value={form.audience}
              onChange={(e) => set("audience", e.target.value)}
              placeholder="Quem são os teus clientes ideais (procura e oferta)..."
              rows={4}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Tom de Voz, Estratégia &amp; Contexto</Label>
            <p className="text-xs text-muted-foreground/70">
              Como comunicas, o framework estratégico (modos de conteúdo, escada de CTA, dores) e qualquer contexto extra relevante.
            </p>
            <Textarea
              value={form.strategy}
              onChange={(e) => set("strategy", e.target.value)}
              placeholder="Tom de voz + framework estratégico (DOORS) + estado do produto/mercado..."
              rows={12}
              className="font-mono text-xs leading-relaxed"
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end pb-4">
        <Button onClick={handleSave} disabled={saving} size="lg" className="gap-2">
          {saved ? (
            <><CheckCircle2 className="h-4 w-4" /> Perfil guardado</>
          ) : (
            <><Save className="h-4 w-4" /> {saving ? "A guardar..." : "Guardar Perfil"}</>
          )}
        </Button>
      </div>
    </div>
  );
}
