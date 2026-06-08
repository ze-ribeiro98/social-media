"use client";

import { useEffect, useState } from "react";
import { Pencil, Clapperboard, CheckCircle2, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Script {
  id: string;
  title: string;
  mode: string;
  ctaLevel: string;
  hook: string;
  body: string;
  isPlaceholder: boolean;
}

const MODES = ["Educação", "Storytelling", "Entretenimento", "Comunidade"];
const CTA_LEVELS = [
  { value: "none", label: "Sem CTA" },
  { value: "soft", label: "Suave — Segue para não perder" },
  { value: "direct", label: "Directo — Comenta DOORS" },
];

const CTA_COLOR: Record<string, string> = {
  none: "bg-zinc-500/10 text-zinc-400 border-zinc-500/20",
  soft: "bg-blue-500/10 text-blue-300 border-blue-500/20",
  direct: "bg-amber-500/10 text-amber-300 border-amber-500/20",
};

const MODE_COLOR: Record<string, string> = {
  Educação: "bg-blue-500/10 text-blue-300 border-blue-500/20",
  Storytelling: "bg-purple-500/10 text-purple-300 border-purple-500/20",
  Entretenimento: "bg-orange-500/10 text-orange-300 border-orange-500/20",
  Comunidade: "bg-green-500/10 text-green-300 border-green-500/20",
};

const EMPTY_FORM = { title: "", mode: "Educação", ctaLevel: "none", hook: "", body: "" };

export function ScriptsTab() {
  const [scripts, setScripts] = useState<Script[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Script | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function load() {
    const res = await fetch("/api/production");
    const data: Script[] = await res.json();
    setScripts(data);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  function openEdit(s: Script) {
    setEditing(s);
    setForm({
      title: s.isPlaceholder ? "" : s.title,
      mode: s.mode || "Educação",
      ctaLevel: s.ctaLevel || "none",
      hook: s.isPlaceholder ? "" : s.hook,
      body: s.isPlaceholder ? "" : s.body,
    });
  }

  async function handleSave() {
    if (!editing) return;
    setSaving(true);
    await fetch("/api/production", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: editing.id, ...form }),
    });
    setSaving(false);
    setEditing(null);
    load();
  }

  const configured = scripts.filter((s) => !s.isPlaceholder).length;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-muted-foreground max-w-lg">
            Os 8 scripts seguem a{" "}
            <strong className="text-foreground">escada de CTA</strong>: V1–V2 sem produto, V3–V4 suave, V5–V6 hint, V7–V8 directo.
            Preenche o guião de cada um para poder gerar Production Briefs.
          </p>
        </div>
        <span className="text-xs text-muted-foreground shrink-0 mt-0.5">
          {configured}/8 preenchidos
        </span>
      </div>

      {/* CTA ladder reference */}
      <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3 text-xs space-y-1 text-muted-foreground">
        <p className="font-medium text-foreground/70 mb-2">Escada de CTA</p>
        <div className="grid grid-cols-2 gap-x-6 gap-y-1">
          <span><span className="text-zinc-400">V1–V2</span> — Sem CTA. "Segue — estou a construir algo."</span>
          <span><span className="text-blue-400">V3–V4</span> — Suave. "Segue para não perder o próximo."</span>
          <span><span className="text-blue-300">V5–V6</span> — Hint. "Link na bio se quiseres ser dos primeiros."</span>
          <span><span className="text-amber-300">V7–V8</span> — Directo. "Comenta DOORS — link na bio."</span>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">A carregar...</p>
      ) : (
        <div className="grid gap-3">
          {scripts.map((s) => (
            <div
              key={s.id}
              className="group flex items-start gap-4 rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3 hover:border-white/[0.12] transition-colors"
            >
              {/* Status */}
              <div className="flex flex-col items-center gap-1 pt-0.5 shrink-0">
                {s.isPlaceholder ? (
                  <Circle className="h-4 w-4 text-white/20" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-green-400" />
                )}
                <span className="text-[10px] font-mono text-muted-foreground/60 uppercase">
                  {s.id}
                </span>
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                {s.isPlaceholder ? (
                  <p className="text-sm text-white/30 italic">Sem guião — clica em Editar para preencher</p>
                ) : (
                  <>
                    <p className="text-sm font-medium truncate">{s.title}</p>
                    {s.hook && (
                      <p className="text-xs text-muted-foreground/70 italic mt-0.5 truncate">
                        Hook: &ldquo;{s.hook}&rdquo;
                      </p>
                    )}
                    {s.body && (
                      <p className="text-xs text-muted-foreground/50 mt-1 line-clamp-2">
                        {s.body}
                      </p>
                    )}
                  </>
                )}
                <div className="flex gap-1.5 mt-2">
                  {s.mode && (
                    <span
                      className={`text-[10px] border rounded px-1.5 py-0.5 ${
                        MODE_COLOR[s.mode] || "bg-white/5 text-muted-foreground border-white/10"
                      }`}
                    >
                      {s.mode}
                    </span>
                  )}
                  {s.ctaLevel && (
                    <span
                      className={`text-[10px] border rounded px-1.5 py-0.5 ${CTA_COLOR[s.ctaLevel] || "bg-white/5 text-muted-foreground border-white/10"}`}
                    >
                      {CTA_LEVELS.find((c) => c.value === s.ctaLevel)?.label || s.ctaLevel}
                    </span>
                  )}
                </div>
              </div>

              {/* Edit */}
              <Button
                size="sm"
                variant="ghost"
                className="h-7 px-2 gap-1 text-xs opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                onClick={() => openEdit(s)}
              >
                <Pencil className="h-3 w-3" />
                Editar
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* Edit dialog */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Clapperboard className="h-4 w-4 text-amber-400" />
              Editar script {editing?.id?.toUpperCase()}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Título do vídeo</Label>
              <Input
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="ex: 3 erros que custam meses de obra"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Modo</Label>
                <Select value={form.mode} onValueChange={(v) => setForm((f) => ({ ...f, mode: v }))}>
                  <SelectTrigger className="text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MODES.map((m) => (
                      <SelectItem key={m} value={m}>{m}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Nível de CTA</Label>
                <Select value={form.ctaLevel} onValueChange={(v) => setForm((f) => ({ ...f, ctaLevel: v }))}>
                  <SelectTrigger className="text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CTA_LEVELS.map((c) => (
                      <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Hook (0–3 segundos)</Label>
              <Input
                value={form.hook}
                onChange={(e) => setForm((f) => ({ ...f, hook: e.target.value }))}
                placeholder="A frase de abertura que para o scroll..."
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Guião completo</Label>
              <Textarea
                value={form.body}
                onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
                placeholder="Escreve o guião palavra a palavra, incluindo indicações de b-roll e de câmara..."
                rows={14}
                className="font-mono text-xs leading-relaxed"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button
              onClick={handleSave}
              disabled={saving || !form.title.trim() || !form.body.trim()}
              className="bg-amber-600 hover:bg-amber-500"
            >
              {saving ? "A guardar..." : "Guardar script"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
