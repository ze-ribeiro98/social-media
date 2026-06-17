"use client";

import { useEffect, useRef, useState } from "react";
import { Save, CheckCircle2, Upload, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { CURATED_FONTS, fontFamilyCss } from "@/lib/brand-fonts";

interface BrandIdentity {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  darkColor: string;
  lightColor: string;
  fontFamily: string;
  logoPath?: string;
}

const EMPTY: BrandIdentity = {
  primaryColor: "#CFFF05",
  secondaryColor: "#1E2434",
  accentColor: "#f7c204",
  darkColor: "#0F121A",
  lightColor: "#F5F5F7",
  fontFamily: "Space Grotesk",
  logoPath: "",
};

const COLOR_FIELDS: { key: keyof BrandIdentity; label: string; hint: string }[] = [
  { key: "primaryColor", label: "Cor principal (accent)", hint: "Cor dominante dos elementos" },
  { key: "secondaryColor", label: "Cor secundária", hint: "Superfícies/realces secundários" },
  { key: "accentColor", label: "Cor de ênfase", hint: "Destaque de keywords" },
  { key: "darkColor", label: "Superfície escura", hint: "Cards/fundos escuros" },
  { key: "lightColor", label: "Texto/superfície clara", hint: "Texto sobre escuro" },
];

export function ImagemMarcaTab() {
  const [form, setForm] = useState<BrandIdentity>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/brand/identity")
      .then((r) => r.json())
      .then((data: BrandIdentity) => { setForm({ ...EMPTY, ...data }); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  function set<K extends keyof BrandIdentity>(field: K, value: BrandIdentity[K]) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setSaved(false);
  }

  async function handleSave() {
    setSaving(true);
    await fetch("/api/brand/identity", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  async function handleLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/brand/logo", { method: "POST", body: fd });
    setUploading(false);
    if (res.ok) {
      const { path } = await res.json();
      set("logoPath", path);
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-muted-foreground text-sm">A carregar imagem de marca...</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground max-w-lg">
          Identidade visual da marca — cores, fonte e logótipo refletidos na geração dos clips.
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
          <CardTitle className="text-sm">Cores</CardTitle>
          <CardDescription className="text-xs">Hex — usadas em todos os elementos gráficos dos clips</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {COLOR_FIELDS.map(({ key, label, hint }) => (
            <div key={key} className="space-y-1.5">
              <Label className="text-xs">{label}</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={String(form[key] || "#000000")}
                  onChange={(e) => set(key, e.target.value)}
                  className="h-9 w-12 shrink-0 cursor-pointer rounded border border-zinc-700 bg-transparent"
                  aria-label={label}
                />
                <Input value={String(form[key] || "")} onChange={(e) => set(key, e.target.value)} placeholder="#000000" />
              </div>
              <p className="text-[11px] text-muted-foreground">{hint}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Tipografia</CardTitle>
          <CardDescription className="text-xs">Fonte usada nos clips (carregada no Remotion)</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Fonte</Label>
            <select
              value={form.fontFamily}
              onChange={(e) => set("fontFamily", e.target.value)}
              className="w-full rounded-md border border-zinc-700 bg-transparent px-3 py-2 text-sm"
            >
              {CURATED_FONTS.map((f) => (
                <option key={f.key} value={f.key}>{f.label}</option>
              ))}
            </select>
          </div>
          <p className="text-2xl" style={{ fontFamily: fontFamilyCss(form.fontFamily) }}>
            A tua casa merece melhor — 123
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Logótipo</CardTitle>
          <CardDescription className="text-xs">PNG/SVG/JPEG/WebP — a IA usa-o nos clips quando faz sentido</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {form.logoPath ? (
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={form.logoPath} alt="Logótipo" className="h-16 w-16 rounded-lg border border-zinc-700 bg-zinc-900 object-contain p-1" />
              <span className="text-xs text-muted-foreground font-mono">{form.logoPath}</span>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Nenhum logótipo carregado.</p>
          )}
          <input ref={fileRef} type="file" accept="image/png,image/svg+xml,image/jpeg,image/webp" onChange={handleLogo} className="hidden" />
          <Button variant="outline" size="sm" className="gap-2" disabled={uploading} onClick={() => fileRef.current?.click()}>
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {uploading ? "A carregar..." : "Carregar logótipo"}
          </Button>
        </CardContent>
      </Card>

      <div className="flex justify-end pb-4">
        <Button onClick={handleSave} disabled={saving} size="lg" className="gap-2">
          {saved ? (
            <><CheckCircle2 className="h-4 w-4" /> Imagem de marca guardada</>
          ) : (
            <><Save className="h-4 w-4" /> {saving ? "A guardar..." : "Guardar"}</>
          )}
        </Button>
      </div>
    </div>
  );
}
