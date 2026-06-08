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
  shortDescription: "",
  mission: "",
  positioning: "",
  targetAudience: "",
  differentials: "",
  toneOfVoice: "",
  extraContext: "",
};

export function MarcaTab() {
  const [form, setForm] = useState<BrandProfile>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/brand")
      .then((r) => r.json())
      .then((data: BrandProfile) => { setForm(data); setLoading(false); })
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
          Contexto da tua marca — usado em conceitos novos (Recolher) e na Síntese.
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
          <CardTitle className="text-sm">Identidade</CardTitle>
          <CardDescription className="text-xs">
            O essencial da marca — aparece em todos os prompts de geração de conceitos
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs">Nome da marca</Label>
            <Input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Ex: DOORS" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Descrição curta</Label>
            <Textarea
              value={form.shortDescription}
              onChange={(e) => set("shortDescription", e.target.value)}
              placeholder="1-2 frases que descrevem o que é a marca"
              rows={3}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Missão</Label>
            <Textarea
              value={form.mission}
              onChange={(e) => set("mission", e.target.value)}
              placeholder="O propósito da empresa"
              rows={2}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Posicionamento e Audiência</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs">Posicionamento</Label>
            <Textarea
              value={form.positioning}
              onChange={(e) => set("positioning", e.target.value)}
              placeholder="Como te diferencias da concorrência"
              rows={3}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Público-alvo</Label>
            <Textarea
              value={form.targetAudience}
              onChange={(e) => set("targetAudience", e.target.value)}
              placeholder="Quem são os teus clientes ideais"
              rows={2}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Diferenciais principais</Label>
            <Textarea
              value={form.differentials}
              onChange={(e) => set("differentials", e.target.value)}
              placeholder="O que te torna único — lista os 3-5 diferenciais mais importantes"
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Tom de Voz e Contexto Adicional</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs">Tom de voz</Label>
            <Textarea
              value={form.toneOfVoice}
              onChange={(e) => set("toneOfVoice", e.target.value)}
              placeholder="Como comunicas — ex: sério mas próximo, em português, sem jargão..."
              rows={2}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Contexto adicional</Label>
            <Textarea
              value={form.extraContext}
              onChange={(e) => set("extraContext", e.target.value)}
              placeholder="Qualquer informação extra relevante para os outputs — estado do produto, mercado, contexto estratégico..."
              rows={5}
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
