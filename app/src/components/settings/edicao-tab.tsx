"use client";

import { useEffect, useState } from "react";
import { Save, RefreshCw, CheckCircle2, XCircle, AlertCircle, Loader2, Film } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface AppSettings {
  musicDir: string;
  sfxDir: string;
  pexelsApiKey?: string;
}

interface DoctorCheck {
  name: string;
  ok: boolean;
  value?: string;
  fix?: string;
}

interface DoctorResult {
  ok: boolean;
  checks: DoctorCheck[];
}

export function EdicaoTab() {
  const [settings, setSettings] = useState<AppSettings>({ musicDir: "", sfxDir: "", pexelsApiKey: "" });
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const [doctor, setDoctor] = useState<DoctorResult | null>(null);
  const [doctorLoading, setDoctorLoading] = useState(false);

  useEffect(() => {
    fetch("/api/edit/settings")
      .then((r) => r.json())
      .then((d) => setSettings(d))
      .catch(() => {});
  }, []);

  async function save() {
    setSaving(true);
    try {
      const r = await fetch("/api/edit/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (r.ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
      }
    } finally {
      setSaving(false);
    }
  }

  async function runDoctor() {
    setDoctorLoading(true);
    setDoctor(null);
    try {
      const r = await fetch("/api/edit/doctor");
      setDoctor(await r.json());
    } catch (e) {
      setDoctor({ ok: false, checks: [{ name: "fetch", ok: false, fix: String(e) }] });
    } finally {
      setDoctorLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Film className="h-5 w-5 text-primary" />
        <h2 className="text-xl font-semibold">Edição Completa</h2>
      </div>

      {/* Directories */}
      <Card className="glass border-0">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
            Pastas de Áudio
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="musicDir">Pasta de Música</Label>
            <Input
              id="musicDir"
              placeholder="/Users/jose/Music/Tracks"
              value={settings.musicDir}
              onChange={(e) => setSettings((s) => ({ ...s, musicDir: e.target.value }))}
              className="font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground">
              Pasta com ficheiros de música para o score. O pipeline lê metadados via ffprobe.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sfxDir">Pasta de SFX</Label>
            <Input
              id="sfxDir"
              placeholder="/Users/jose/Music/SFX"
              value={settings.sfxDir}
              onChange={(e) => setSettings((s) => ({ ...s, sfxDir: e.target.value }))}
              className="font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground">
              Pasta com efeitos sonoros. Injetada no plano de SFX em vez das libraries da skill.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pexelsApiKey">Pexels API Key (opcional)</Label>
            <Input
              id="pexelsApiKey"
              type="password"
              placeholder="API key para stock footage de B-roll"
              value={settings.pexelsApiKey ?? ""}
              onChange={(e) => setSettings((s) => ({ ...s, pexelsApiKey: e.target.value }))}
              className="font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground">
              Opcional. Usado por <code>fetch_stock.py</code> para descarregar B-roll do Pexels.
            </p>
          </div>

          <div className="flex gap-2 pt-2">
            <Button onClick={save} disabled={saving} size="sm">
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1" />
              ) : saved ? (
                <CheckCircle2 className="h-4 w-4 mr-1 text-green-400" />
              ) : (
                <Save className="h-4 w-4 mr-1" />
              )}
              {saved ? "Guardado" : "Guardar"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Doctor */}
      <Card className="glass border-0">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
              Verificação do Sistema
            </CardTitle>
            <Button onClick={runDoctor} disabled={doctorLoading} size="sm" variant="outline">
              {doctorLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5 mr-1" />
              )}
              Verificar
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {!doctor && !doctorLoading && (
            <p className="text-sm text-muted-foreground">
              Clica em "Verificar" para confirmar que todas as dependências estão instaladas.
            </p>
          )}

          {doctorLoading && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              A verificar dependências…
            </div>
          )}

          {doctor && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 mb-3">
                {doctor.ok ? (
                  <Badge className="bg-green-500/20 text-green-400 border-green-500/30">Tudo OK</Badge>
                ) : (
                  <Badge variant="destructive" className="bg-red-500/20 text-red-400 border-red-500/30">
                    {doctor.checks.filter((c) => !c.ok).length} problema(s)
                  </Badge>
                )}
              </div>

              {doctor.checks.map((check) => (
                <div
                  key={check.name}
                  className={`rounded-lg p-3 flex items-start gap-3 text-sm ${
                    check.ok ? "bg-green-500/5 border border-green-500/10" : "bg-red-500/5 border border-red-500/10"
                  }`}
                >
                  {check.ok ? (
                    <CheckCircle2 className="h-4 w-4 text-green-400 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="font-mono font-medium">{check.name}</div>
                    {check.value && (
                      <div className="text-xs text-muted-foreground mt-0.5 truncate">{check.value}</div>
                    )}
                    {!check.ok && check.fix && (
                      <div className="mt-1.5 flex items-start gap-1.5">
                        <AlertCircle className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                        <code className="text-xs text-amber-300 break-all">{check.fix}</code>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Setup instructions */}
      <Card className="glass border-0">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
            Setup Inicial
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <div className="space-y-1">
            <p className="font-medium text-foreground/80">1. Instalar dependências de sistema</p>
            <pre className="bg-black/30 rounded p-2 text-xs font-mono overflow-x-auto">
              brew install ffmpeg python@3.11
            </pre>
          </div>
          <div className="space-y-1">
            <p className="font-medium text-foreground/80">2. Criar ambiente Python + faster-whisper</p>
            <pre className="bg-black/30 rounded p-2 text-xs font-mono overflow-x-auto">
{`cd scripts/video-edit
python3 -m venv .venv
source .venv/bin/activate
pip install faster-whisper`}
            </pre>
          </div>
          <div className="space-y-1">
            <p className="font-medium text-foreground/80">3. Configurar pastas de áudio</p>
            <p>Preenche os campos acima com os paths das tuas pastas de música e SFX.</p>
          </div>
          <div className="space-y-1">
            <p className="font-medium text-foreground/80">4. Verificar</p>
            <p>Clica em "Verificar" — tudo deve ficar verde antes de usar a Edição Completa.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
