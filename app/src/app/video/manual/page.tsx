"use client";

import { useCallback, useEffect, useState } from "react";
import { Clapperboard, Download, Film, Loader2, Trash2 } from "lucide-react";
import {
  CLIP_REGISTRY,
  defaultValuesFor,
  type ClipDef,
} from "../clip-registry";

type VisualSystem = "A" | "B" | "C";
type SpringPreset = "standard" | "soft" | "heavy";
type RenderFormat = "mov" | "mp4";

interface GeneratedClip {
  name: string;
  url: string;
  sizeBytes: number;
  createdAt: string;
}

const ACCENT = "#007AFF";

const SYSTEM_LABELS: Record<VisualSystem, string> = {
  A: "Light / iOS",
  B: "Dark",
  C: "Hero / Gradient",
};

const SPRING_LABELS: Record<SpringPreset, string> = {
  standard: "Standard Entry",
  soft: "Soft Pop",
  heavy: "Heavy Settle",
};

function formatSize(bytes: number): string {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  return `${Math.round(bytes / 1000)} KB`;
}

export default function ClipsManuaisPage() {
  const [selected, setSelected] = useState<ClipDef>(CLIP_REGISTRY[0]);
  const [values, setValues] = useState<Record<string, string | number | boolean>>(
    defaultValuesFor(CLIP_REGISTRY[0]),
  );
  const [visualSystem, setVisualSystem] = useState<VisualSystem>("A");
  const [springPreset, setSpringPreset] = useState<SpringPreset>("standard");
  const [format, setFormat] = useState<RenderFormat>("mov");
  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [clips, setClips] = useState<GeneratedClip[]>([]);
  const [justRendered, setJustRendered] = useState<string | null>(null);

  const loadClips = useCallback(async () => {
    try {
      const res = await fetch("/api/remotion/render");
      const data = await res.json();
      setClips(data.clips ?? []);
    } catch {
      // lista fica vazia
    }
  }, []);

  useEffect(() => {
    loadClips();
  }, [loadClips]);

  const selectClip = (clip: ClipDef) => {
    setSelected(clip);
    setValues(defaultValuesFor(clip));
    setRenderError(null);
  };

  const handleRender = async () => {
    setRendering(true);
    setRenderError(null);
    try {
      const inputProps = selected.buildProps(values, visualSystem, springPreset);
      const res = await fetch("/api/remotion/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          compositionId: selected.id,
          inputProps,
          format,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Render falhou");
      }
      setJustRendered(data.filename);
      await loadClips();
      setTimeout(() => setJustRendered(null), 1200);
    } catch (e) {
      setRenderError(e instanceof Error ? e.message : String(e));
    } finally {
      setRendering(false);
    }
  };

  const handleDelete = async (name: string) => {
    await fetch(`/api/remotion/render?file=${encodeURIComponent(name)}`, {
      method: "DELETE",
    });
    await loadClips();
  };

  const frostedDark: React.CSSProperties = {
    background: "rgba(20,20,22,0.85)",
    backdropFilter: "blur(24px)",
    WebkitBackdropFilter: "blur(24px)",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08), 0 4px 24px rgba(0,0,0,0.5)",
    border: "1px solid rgba(255,255,255,0.12)",
  };

  return (
    <div
      className="min-h-screen p-8"
      style={{
        background: "radial-gradient(ellipse at 50% 0%, #141416 0%, #0a0a0a 60%)",
        color: "#F5F5F7",
        fontFamily: '"Inter", -apple-system, sans-serif',
      }}
    >
      <style>{`
        @keyframes clip-form-in {
          0% { opacity: 0; transform: translateY(14px) scale(0.97); }
          70% { transform: translateY(-2px) scale(1.005); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes clip-pop-in {
          0% { opacity: 0; transform: scale(0.86); }
          65% { transform: scale(1.04); }
          100% { opacity: 1; transform: scale(1); }
        }
      `}</style>

      <header className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight" style={{ letterSpacing: -0.5 }}>
          Clips Manuais
        </h1>
        <p className="mt-1 text-sm" style={{ color: "rgba(245,245,247,0.6)" }}>
          Cria clips das 8 composições app (Visual Systems A/B/C) com formulário manual
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        {/* TIPO DE CLIP */}
        <div className="rounded-3xl p-5" style={frostedDark}>
          <h2
            className="mb-4 text-xs font-semibold uppercase tracking-widest"
            style={{ color: "rgba(245,245,247,0.45)" }}
          >
            Tipo de clip
          </h2>
          <div className="flex flex-col gap-1.5">
            {CLIP_REGISTRY.map((clip) => {
              const active = clip.id === selected.id;
              return (
                <button
                  key={clip.id}
                  onClick={() => selectClip(clip)}
                  className="rounded-2xl px-4 py-3 text-left transition-all duration-200 ease-out"
                  style={{
                    background: active ? "rgba(0,122,255,0.16)" : "transparent",
                    border: `1px solid ${active ? "rgba(0,122,255,0.45)" : "transparent"}`,
                    boxShadow: active ? "0 0 22px rgba(0,122,255,0.18)" : "none",
                  }}
                  onMouseEnter={(e) => {
                    if (!active) e.currentTarget.style.background = "rgba(0,122,255,0.08)";
                  }}
                  onMouseLeave={(e) => {
                    if (!active) e.currentTarget.style.background = "transparent";
                  }}
                >
                  <span className="block text-sm font-semibold" style={{ color: active ? ACCENT : "#F5F5F7" }}>
                    {clip.name}
                  </span>
                  <span className="mt-0.5 block text-xs" style={{ color: "rgba(245,245,247,0.5)" }}>
                    {clip.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* CONFIGURAÇÃO */}
        <div
          key={selected.id}
          className="rounded-3xl p-6"
          style={{ ...frostedDark, animation: "clip-form-in 0.45s cubic-bezier(0.22, 1, 0.36, 1)" }}
        >
          <h2
            className="mb-5 text-xs font-semibold uppercase tracking-widest"
            style={{ color: "rgba(245,245,247,0.45)" }}
          >
            Configuração — {selected.name}
          </h2>

          <div className="mb-5">
            <span className="mb-2 block text-sm font-medium">Visual System</span>
            <div className="flex gap-2">
              {(["A", "B", "C"] as VisualSystem[]).map((sys) => {
                const active = visualSystem === sys;
                return (
                  <button
                    key={sys}
                    onClick={() => setVisualSystem(sys)}
                    className="rounded-full px-4 py-2 text-sm font-semibold transition-colors duration-200 ease-out"
                    style={{
                      background: active ? ACCENT : "rgba(255,255,255,0.06)",
                      color: active ? "#FFFFFF" : "rgba(245,245,247,0.7)",
                      border: `1px solid ${active ? ACCENT : "rgba(255,255,255,0.12)"}`,
                    }}
                  >
                    {sys} · {SYSTEM_LABELS[sys]}
                  </button>
                );
              })}
            </div>
          </div>

          {selected.supportsSpringPreset && (
            <div className="mb-5">
              <span className="mb-2 block text-sm font-medium">Spring Preset</span>
              <div className="flex gap-2">
                {(Object.keys(SPRING_LABELS) as SpringPreset[]).map((preset) => {
                  const active = springPreset === preset;
                  return (
                    <button
                      key={preset}
                      onClick={() => setSpringPreset(preset)}
                      className="rounded-full px-4 py-2 text-sm font-medium transition-colors duration-200 ease-out"
                      style={{
                        background: active ? "rgba(0,122,255,0.18)" : "rgba(255,255,255,0.06)",
                        color: active ? ACCENT : "rgba(245,245,247,0.7)",
                        border: `1px solid ${active ? "rgba(0,122,255,0.5)" : "rgba(255,255,255,0.12)"}`,
                      }}
                    >
                      {SPRING_LABELS[preset]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {selected.fields.map((field) => {
              const value = values[field.key];
              const baseInput: React.CSSProperties = {
                background: "rgba(255,255,255,0.05)",
                border: "1px solid rgba(255,255,255,0.12)",
                color: "#F5F5F7",
              };
              return (
                <label
                  key={field.key}
                  className={`flex flex-col gap-1.5 ${field.type === "textarea" ? "sm:col-span-2" : ""}`}
                >
                  <span className="text-sm font-medium">{field.label}</span>
                  {field.type === "textarea" ? (
                    <textarea
                      value={String(value ?? "")}
                      onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
                      rows={3}
                      placeholder={field.placeholder}
                      className="rounded-xl px-3 py-2 text-sm outline-none focus:ring-2"
                      style={baseInput}
                    />
                  ) : field.type === "select" ? (
                    <select
                      value={String(value ?? "")}
                      onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
                      className="rounded-xl px-3 py-2 text-sm outline-none"
                      style={baseInput}
                    >
                      {field.options?.map((o) => (
                        <option key={o.value} value={o.value} style={{ color: "#1d1d1f" }}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  ) : field.type === "toggle" ? (
                    <button
                      type="button"
                      onClick={() => setValues((v) => ({ ...v, [field.key]: !v[field.key] }))}
                      className="flex h-9 w-fit items-center gap-2 rounded-full px-3 text-sm transition-colors duration-200 ease-out"
                      style={{
                        background: value ? "rgba(0,122,255,0.18)" : "rgba(255,255,255,0.06)",
                        border: `1px solid ${value ? "rgba(0,122,255,0.5)" : "rgba(255,255,255,0.12)"}`,
                        color: value ? ACCENT : "rgba(245,245,247,0.6)",
                      }}
                    >
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full transition-colors duration-200"
                        style={{ background: value ? ACCENT : "rgba(255,255,255,0.3)" }}
                      />
                      {value ? "Ligado" : "Desligado"}
                    </button>
                  ) : (
                    <input
                      type={field.type === "number" ? "number" : "text"}
                      value={String(value ?? "")}
                      onChange={(e) =>
                        setValues((v) => ({
                          ...v,
                          [field.key]: field.type === "number" ? Number(e.target.value) : e.target.value,
                        }))
                      }
                      placeholder={field.placeholder}
                      className="rounded-xl px-3 py-2 text-sm outline-none"
                      style={baseInput}
                    />
                  )}
                  {field.hint ? (
                    <span className="text-xs" style={{ color: "rgba(245,245,247,0.4)" }}>
                      {field.hint}
                    </span>
                  ) : null}
                </label>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="flex gap-2">
              {(["mov", "mp4"] as RenderFormat[]).map((f) => {
                const active = format === f;
                return (
                  <button
                    key={f}
                    onClick={() => setFormat(f)}
                    className="rounded-full px-4 py-2 text-sm font-medium transition-colors duration-200 ease-out"
                    style={{
                      background: active ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.05)",
                      border: `1px solid rgba(255,255,255,${active ? "0.3" : "0.12"})`,
                      color: active ? "#F5F5F7" : "rgba(245,245,247,0.55)",
                    }}
                  >
                    {f === "mov" ? "ProRes (.mov, transparente)" : "MP4 (preview)"}
                  </button>
                );
              })}
            </div>
            <button
              onClick={handleRender}
              disabled={rendering}
              className="ml-auto flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold transition-all duration-200 ease-out disabled:opacity-60"
              style={{
                background: ACCENT,
                color: "#FFFFFF",
                boxShadow: rendering ? "none" : "0 0 28px rgba(0,122,255,0.35)",
              }}
            >
              {rendering ? (
                <><Loader2 className="h-4 w-4 animate-spin" />A renderizar…</>
              ) : (
                <><Clapperboard className="h-4 w-4" />Renderizar Clip</>
              )}
            </button>
          </div>
          {renderError ? (
            <p className="mt-3 text-sm" style={{ color: "#FF6B6B" }}>{renderError}</p>
          ) : null}
        </div>
      </div>

      <div className="mt-6 rounded-3xl p-6" style={frostedDark}>
        <h2
          className="mb-4 text-xs font-semibold uppercase tracking-widest"
          style={{ color: "rgba(245,245,247,0.45)" }}
        >
          Clips gerados
        </h2>
        {clips.length === 0 ? (
          <p className="text-sm" style={{ color: "rgba(245,245,247,0.45)" }}>
            Ainda não há clips. Configura um clip acima e carrega em Renderizar.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {clips.map((clip) => (
              <div
                key={clip.name}
                className="flex items-center gap-3 rounded-2xl p-3"
                style={{
                  background: "rgba(255,255,255,0.04)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  animation:
                    clip.name === justRendered
                      ? "clip-pop-in 0.4s cubic-bezier(0.22, 1, 0.36, 1)"
                      : undefined,
                }}
              >
                <Film className="h-8 w-8 shrink-0" style={{ color: ACCENT }} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{clip.name}</p>
                  <p className="text-xs" style={{ color: "rgba(245,245,247,0.45)" }}>
                    {formatSize(clip.sizeBytes)}
                  </p>
                </div>
                <a
                  href={clip.url}
                  download={clip.name}
                  className="rounded-full p-2 transition-colors duration-200 hover:bg-white/10"
                  title="Descarregar"
                >
                  <Download className="h-4 w-4" />
                </a>
                <button
                  onClick={() => handleDelete(clip.name)}
                  className="rounded-full p-2 transition-colors duration-200 hover:bg-white/10"
                  title="Apagar"
                >
                  <Trash2 className="h-4 w-4" style={{ color: "rgba(245,245,247,0.5)" }} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
