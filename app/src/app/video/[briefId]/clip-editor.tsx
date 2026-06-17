"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Loader2, Save, Play, Plus, X, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { TEMPLATE_CATALOG, TEMPLATE_MAP, validateInputProps } from "@/lib/template-catalog";
import { deriveFields, type PropField, type PropGroup } from "@/lib/prop-fields";
import { CURATED_FONTS } from "@/lib/brand-fonts";
import { COMPOSITION_DEFAULTS } from "../../../../remotion/Root";

const GROUP_LABELS: Record<PropGroup, string> = {
  content: "Conteúdo",
  timing: "Timing",
  style: "Estilo",
};
const GROUP_ORDER: PropGroup[] = ["content", "timing", "style"];
import type { BriefClip, EditingElement } from "@/lib/types";

const ClipPreview = dynamic(() => import("./clip-preview"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[420px] items-center justify-center rounded-lg border border-zinc-700/50 bg-zinc-900/40 text-xs text-zinc-500">
      A carregar preview…
    </div>
  ),
});

const FORMATS = ["mov", "mp4", "webm"] as const;

function coerce(field: PropField, raw: string): unknown {
  if (field.type === "number") return raw === "" ? undefined : Number(raw);
  return raw;
}

// ── Campo individual ─────────────────────────────────────────────────────────
function FieldInput({
  field,
  value,
  onChange,
}: {
  field: PropField;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  if (field.type === "toggle") {
    return (
      <button
        type="button"
        onClick={() => onChange(!value)}
        className={`h-6 w-11 shrink-0 rounded-full transition-colors ${value ? "bg-blue-500" : "bg-zinc-700"}`}
      >
        <span className={`block h-5 w-5 rounded-full bg-white transition-transform ${value ? "translate-x-5" : "translate-x-0.5"}`} />
      </button>
    );
  }
  if (field.type === "select") {
    return (
      <select
        value={String(value ?? "")}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-zinc-700 bg-zinc-900/60 px-2.5 py-1.5 text-xs"
      >
        <option value="">—</option>
        {field.options?.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    );
  }
  if (field.type === "color") {
    return (
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={/^#[0-9a-f]{6}$/i.test(String(value ?? "")) ? String(value) : "#cfff05"}
          onChange={(e) => onChange(e.target.value)}
          className="h-8 w-10 shrink-0 cursor-pointer rounded border border-zinc-700 bg-transparent"
        />
        <Input value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} className="h-8 text-xs" placeholder="#CFFF05" />
      </div>
    );
  }
  if (field.type === "textarea") {
    return <Textarea value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} rows={2} className="text-xs" />;
  }
  if (field.type === "json") {
    return (
      <Textarea
        value={typeof value === "string" ? value : JSON.stringify(value ?? null, null, 2)}
        onChange={(e) => {
          try { onChange(JSON.parse(e.target.value)); } catch { onChange(e.target.value); }
        }}
        rows={4}
        className="font-mono text-[11px]"
      />
    );
  }
  if (field.type === "list") {
    return <ListField field={field} value={Array.isArray(value) ? value : []} onChange={onChange} />;
  }
  return (
    <Input
      type={field.type === "number" ? "number" : "text"}
      value={value === undefined || value === null ? "" : String(value)}
      onChange={(e) => onChange(coerce(field, e.target.value))}
      className="h-8 text-xs"
    />
  );
}

// ── Editor de listas (arrays) ────────────────────────────────────────────────
function ListField({
  field,
  value,
  onChange,
}: {
  field: PropField;
  value: unknown[];
  onChange: (v: unknown[]) => void;
}) {
  function update(i: number, item: unknown) {
    const next = [...value];
    next[i] = item;
    onChange(next);
  }
  function remove(i: number) {
    onChange(value.filter((_, j) => j !== i));
  }
  function add() {
    if (field.itemIsString) onChange([...value, ""]);
    else {
      const blank: Record<string, unknown> = {};
      field.itemFields?.forEach((f) => { blank[f.key] = f.type === "toggle" ? false : ""; });
      onChange([...value, blank]);
    }
  }

  return (
    <div className="space-y-2 rounded-md border border-zinc-700/50 bg-zinc-900/30 p-2">
      {value.length === 0 && <p className="text-[11px] text-zinc-600">Sem itens.</p>}
      {value.map((item, i) => (
        <div key={i} className="flex items-start gap-2 rounded border border-zinc-800 bg-zinc-900/40 p-2">
          <span className="mt-1 w-4 shrink-0 text-[11px] text-zinc-600">{i + 1}</span>
          <div className="min-w-0 flex-1 space-y-1.5">
            {field.itemIsString ? (
              <Input value={String(item ?? "")} onChange={(e) => update(i, e.target.value)} className="h-8 text-xs" />
            ) : (
              field.itemFields?.map((sub) => {
                const obj = (item ?? {}) as Record<string, unknown>;
                return (
                  <div key={sub.key} className="flex items-center gap-2">
                    <span className="w-24 shrink-0 truncate text-[11px] text-zinc-500">{sub.label}</span>
                    <div className="min-w-0 flex-1">
                      <FieldInput field={sub} value={obj[sub.key]} onChange={(v) => update(i, { ...obj, [sub.key]: v })} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <button type="button" onClick={() => remove(i)} className="mt-0.5 text-zinc-500 hover:text-red-400">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
      <button type="button" onClick={add} className="flex items-center gap-1 text-[11px] text-blue-400 hover:text-blue-300">
        <Plus className="h-3 w-3" /> Adicionar item
      </button>
    </div>
  );
}

// ── Editor principal ─────────────────────────────────────────────────────────
export function ClipEditor({
  briefId,
  element,
  clip,
  onSaved,
}: {
  briefId: string;
  element: EditingElement;
  clip?: BriefClip;
  onSaved: () => void | Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showBriefing, setShowBriefing] = useState(false);

  const initialComp = clip?.compositionId ?? (element.suggestedTemplate ?? "");
  const [compositionId, setCompositionId] = useState<string>(initialComp);
  const [format, setFormat] = useState<string>(clip?.format ?? "mov");
  const [durationSec, setDurationSec] = useState<string>(
    String(clip?.durationInFrames ? clip.durationInFrames / 30 : element.durationSec),
  );
  const [values, setValues] = useState<Record<string, unknown>>(
    (clip?.inputProps as Record<string, unknown>) ?? element.content ?? {},
  );
  const [appearance, setAppearance] = useState(element.appearance);
  const [customTsx, setCustomTsx] = useState(clip?.customTsx ?? "");

  const meta = compositionId ? TEMPLATE_MAP[compositionId] : undefined;
  const fields = useMemo(() => (meta ? deriveFields(meta.propsSchema) : []), [meta]);
  const drift = useMemo(
    () => (compositionId ? validateInputProps(compositionId, values) : null),
    [compositionId, values],
  );
  const hasVisualSystem = !!meta && "visualSystem" in meta.propsSchema;
  const hasShowBg = !!meta && "showBackground" in meta.propsSchema;

  const isCustom = !compositionId && !!customTsx;
  const durationInFrames = Math.max(15, Math.round((Number(durationSec) || 3) * 30));

  // Imagem de marca (accent/dark/light/fonte) para o preview bater com o render.
  const [brand, setBrand] = useState<Record<string, unknown>>({});
  useEffect(() => {
    fetch("/api/brand/identity")
      .then((r) => r.json())
      .then((b) => setBrand({ accent: b.primaryColor, dark: b.darkColor, light: b.lightColor, fontFamily: b.fontFamily }))
      .catch(() => {});
  }, []);
  // Ordem de merge IDÊNTICA ao render (selectComposition aplica os defaultProps
  // do Root; o render junta brandRenderProps() + clip.inputProps por cima):
  //   defaults do Root → marca → valores do clip. Assim o preview mostra
  //   exatamente o que sai no download (preenche os campos não editados com os
  //   MESMOS defaults que o render usa).
  const previewProps = useMemo(() => {
    const defaults = (compositionId ? COMPOSITION_DEFAULTS[compositionId] : undefined) ?? {};
    return { ...defaults, ...brand, ...values };
  }, [compositionId, brand, values]);

  function setVal(key: string, v: unknown) {
    setValues((prev) => ({ ...prev, [key]: v }));
  }

  async function patchClip(patch: Partial<BriefClip>) {
    if (!clip) return false;
    const res = await fetch("/api/clips", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ briefId, clipId: clip.id, patch }),
    });
    if (!res.ok) { setError((await res.json()).error || "Erro ao guardar"); return false; }
    return true;
  }

  async function saveBriefing() {
    setSaving(true); setError("");
    try {
      await fetch("/api/production/editing-spec/element", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ briefId, elementId: element.id, patch: { appearance, suggestedTemplate: compositionId || null } }),
      });
      await onSaved();
    } finally { setSaving(false); }
  }

  async function save(thenRender: boolean) {
    setSaving(true); setError("");
    try {
      const fmt = format as BriefClip["format"];
      const patch: Partial<BriefClip> = isCustom
        ? { customTsx, format: fmt, durationInFrames, status: "generated" }
        : { compositionId, inputProps: values, customTsx: undefined, format: fmt, durationInFrames, status: "generated" };
      const ok = await patchClip(patch);
      if (!ok) return;
      if (thenRender && clip) {
        const ep = isCustom ? "/api/clips/custom-render" : "/api/clips/render";
        const r = await fetch(ep, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ briefId, clipId: clip.id }),
        });
        if (!r.ok) { setError((await r.json()).error || "Erro ao renderizar"); return; }
      }
      await onSaved();
    } finally { setSaving(false); }
  }

  return (
    <div className="mt-3 grid gap-4 rounded-lg border border-zinc-700/50 bg-zinc-900/40 p-3 lg:grid-cols-2">
      {/* ── Coluna de campos ─────────────────────────────────────────────── */}
      <div className="space-y-3 text-xs">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="space-y-1 col-span-2 sm:col-span-1">
            <Label className="text-[11px] text-zinc-400">Template</Label>
            <select
              value={compositionId}
              onChange={(e) => setCompositionId(e.target.value)}
              className="w-full rounded-md border border-zinc-700 bg-zinc-900/60 px-2.5 py-1.5 text-xs"
            >
              <option value="">livre (custom TSX)</option>
              {TEMPLATE_CATALOG.map((t) => <option key={t.id} value={t.id}>{t.id}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] text-zinc-400">Formato</Label>
            <select value={format} onChange={(e) => setFormat(e.target.value)} className="w-full rounded-md border border-zinc-700 bg-zinc-900/60 px-2.5 py-1.5 text-xs">
              {FORMATS.map((f) => <option key={f} value={f}>{f === "mov" ? "mov (transparente)" : f}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] text-zinc-400">Duração (s)</Label>
            <Input value={durationSec} onChange={(e) => setDurationSec(e.target.value)} className="h-8 text-xs" />
          </div>
        </div>

        {meta && <p className="text-[11px] text-zinc-500">{meta.description}</p>}

        {(hasVisualSystem || hasShowBg) && (
          <div className="flex flex-wrap items-center gap-4">
            {hasVisualSystem && (
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-zinc-400">Sistema visual</span>
                <select value={String(values.visualSystem ?? "B")} onChange={(e) => setVal("visualSystem", e.target.value)} className="rounded-md border border-zinc-700 bg-zinc-900/60 px-2 py-1 text-xs">
                  {["A", "B", "C"].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            )}
            {hasShowBg && (
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-zinc-400">Fundo opaco</span>
                <FieldInput field={{ key: "showBackground", label: "", type: "toggle", optional: true, group: "style" }} value={values.showBackground} onChange={(v) => setVal("showBackground", v)} />
              </div>
            )}
          </div>
        )}

        {compositionId && (
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-1">
              <Label className="text-[11px] text-zinc-400">Cor de destaque</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={/^#[0-9a-f]{6}$/i.test(String(values.accent ?? brand.accent ?? "")) ? String(values.accent ?? brand.accent) : "#cfff05"}
                  onChange={(e) => setVal("accent", e.target.value)}
                  className="h-8 w-10 shrink-0 cursor-pointer rounded border border-zinc-700 bg-transparent"
                />
                <Input value={String(values.accent ?? "")} placeholder={String(brand.accent ?? "")} onChange={(e) => setVal("accent", e.target.value)} className="h-8 w-28 text-xs" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] text-zinc-400">Fonte</Label>
              <select
                value={String(values.fontFamily ?? brand.fontFamily ?? "")}
                onChange={(e) => setVal("fontFamily", e.target.value)}
                className="rounded-md border border-zinc-700 bg-zinc-900/60 px-2 py-1.5 text-xs"
              >
                {CURATED_FONTS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] text-zinc-400">Tamanho do texto</Label>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0.6}
                  max={1.4}
                  step={0.05}
                  value={Number(values.textScale ?? 1)}
                  onChange={(e) => setVal("textScale", Number(e.target.value))}
                  className="w-28"
                />
                <span className="w-8 text-[11px] text-zinc-500">{Number(values.textScale ?? 1).toFixed(2)}×</span>
              </div>
            </div>
          </div>
        )}

        {isCustom ? (
          <div className="space-y-1">
            <Label className="text-[11px] text-zinc-400">Código TSX (edita o texto/estrutura)</Label>
            <Textarea value={customTsx} onChange={(e) => setCustomTsx(e.target.value)} rows={12} className="font-mono text-[11px]" />
            <p className="text-[11px] text-zinc-600">Dica: escolhe um Template acima para um editor visual com preview.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {drift && !drift.ok && (
              <p className="rounded border border-amber-500/30 bg-amber-500/10 px-2 py-1.5 text-[11px] text-amber-400">
                ⚠ Os props deste clip não correspondem ao template (faltam: {drift.missingRequired.join(", ") || "—"}{drift.unknownKeys.length ? `; extra: ${drift.unknownKeys.join(", ")}` : ""}). Preenche os campos abaixo ou volta a &quot;Gerar props&quot;.
              </p>
            )}
            {GROUP_ORDER.map((g) => {
              const groupFields = fields.filter((f) => f.group === g);
              if (groupFields.length === 0) return null;
              return (
                <div key={g} className="space-y-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">{GROUP_LABELS[g]}</p>
                  {groupFields.map((f) => (
                    <div key={f.key} className="space-y-1">
                      <Label className="text-[11px] text-zinc-400">
                        {f.label}{f.optional ? "" : " *"}
                        {f.hint && <span className="ml-1 font-normal text-zinc-600">— {f.hint}</span>}
                      </Label>
                      <FieldInput field={f} value={values[f.key]} onChange={(v) => setVal(f.key, v)} />
                    </div>
                  ))}
                </div>
              );
            })}
            {fields.length === 0 && <p className="text-[11px] text-zinc-600">Escolhe um template para ver os campos.</p>}
          </div>
        )}

        {/* Briefing IA (secundário) */}
        <div className="border-t border-zinc-800 pt-2">
          <button type="button" onClick={() => setShowBriefing((s) => !s)} className="flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-300">
            <Sparkles className="h-3 w-3" /> {showBriefing ? "Ocultar" : "Briefing para a IA (aparência)"}
          </button>
          {showBriefing && (
            <div className="mt-2 space-y-1">
              <Textarea value={appearance} onChange={(e) => setAppearance(e.target.value)} rows={3} className="text-xs" />
              <Button size="sm" variant="outline" className="h-7 gap-1.5 text-xs" disabled={saving} onClick={saveBriefing}>
                <Save className="h-3 w-3" /> Guardar briefing
              </Button>
              <p className="text-[11px] text-zinc-600">Usado quando voltares a &quot;Gerar props&quot; com IA.</p>
            </div>
          )}
        </div>

        {error && <p className="text-red-400">{error}</p>}
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" className="h-7 gap-1.5 text-xs" disabled={saving} onClick={() => save(false)}>
            {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />} Guardar
          </Button>
          <Button size="sm" className="h-7 gap-1.5 bg-blue-600 text-xs hover:bg-blue-500" disabled={saving} onClick={() => save(true)}>
            {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />} Guardar e renderizar
          </Button>
        </div>
      </div>

      {/* ── Coluna de preview ────────────────────────────────────────────── */}
      <div className="space-y-1">
        <Label className="text-[11px] text-zinc-400">Pré-visualização ao vivo</Label>
        <ClipPreview compositionId={compositionId || undefined} inputProps={previewProps} durationInFrames={durationInFrames} outputFile={clip?.outputFile} />
        <p className="text-[11px] text-zinc-600">Fundo axadrezado = transparência (não faz parte do clip).</p>
      </div>
    </div>
  );
}
