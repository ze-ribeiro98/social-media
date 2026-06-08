"use client";

import { Badge } from "@/components/ui/badge";
import { ChevronDown } from "lucide-react";
import type { VisualAnalysis } from "@/lib/types";

export function parseVisualAnalysis(raw?: string): VisualAnalysis | null {
  if (!raw?.trim()) return null;
  try {
    return JSON.parse(raw) as VisualAnalysis;
  } catch {
    return null;
  }
}

function Section({ title, color, children }: { title: string; color: string; children: React.ReactNode }) {
  return (
    <details className={`rounded-xl border group ${color}`}>
      <summary className="flex items-center gap-2 px-4 py-3 cursor-pointer text-sm font-medium list-none">
        <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180 shrink-0" />
        {title}
      </summary>
      <div className="px-4 pb-4 border-t border-white/[0.04] pt-3 space-y-2">
        {children}
      </div>
    </details>
  );
}

function Ts({ ts }: { ts: string }) {
  return <span className="font-mono text-[11px] text-purple-300/80 shrink-0">{ts}</span>;
}

export function VisualBreakdownPanel({ data }: { data: VisualAnalysis }) {
  const isRich = !!(data.camera_shots || data.cuts || data.audio || data.audio_moments);

  return (
    <div className="space-y-3">

      {/* HOOK */}
      {data.hook && (
        <div className="rounded-xl bg-purple-500/5 border border-purple-500/15 p-4 space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-xs font-semibold text-purple-300 uppercase tracking-wider">Hook</p>
            {data.hook.timestamp && (
              <Badge variant="secondary" className="text-[10px] font-mono">{data.hook.timestamp}</Badge>
            )}
            {data.hook.hook_type && (
              <Badge className="text-[10px] bg-purple-500/20 text-purple-200 border-purple-500/30">
                {data.hook.hook_type.replace(/_/g, " ")}
              </Badge>
            )}
          </div>
          {(data.hook.visual_description || data.hook.visual) && (
            <p className="text-sm">
              <span className="text-muted-foreground">Visual: </span>
              {data.hook.visual_description || data.hook.visual}
            </p>
          )}
          {data.hook.text_on_screen && (
            <p className="text-sm">
              <span className="text-muted-foreground">On-screen: </span>
              {data.hook.text_on_screen}
            </p>
          )}
          {data.hook.audio_opening && (
            <p className="text-sm">
              <span className="text-muted-foreground">Audio: </span>
              {data.hook.audio_opening}
            </p>
          )}
        </div>
      )}

      {/* PACING BADGES */}
      <div className="flex flex-wrap gap-2">
        {data.pacing_info ? (
          <>
            <Badge variant="secondary" className="rounded-md capitalize">
              {data.pacing_info.overall_pace} pace
            </Badge>
            <Badge variant="secondary" className="rounded-md font-mono">
              ~{data.pacing_info.estimated_cuts_per_minute} cuts/min
            </Badge>
          </>
        ) : data.pacing ? (
          <Badge variant="secondary" className="rounded-md capitalize">Pacing: {data.pacing}</Badge>
        ) : null}
        {data.format?.type && (
          <Badge variant="secondary" className="rounded-md capitalize">{data.format.type.replace(/_/g, " ")}</Badge>
        )}
        {data.format?.duration_seconds != null && data.format.duration_seconds > 0 && (
          <Badge variant="secondary" className="rounded-md font-mono">{data.format.duration_seconds}s</Badge>
        )}
      </div>

      {/* PACING DESCRIPTION */}
      {data.pacing_info?.rhythm_description && (
        <p className="text-xs text-muted-foreground leading-relaxed px-1">{data.pacing_info.rhythm_description}</p>
      )}

      {/* CAMERA SHOTS */}
      {data.camera_shots && data.camera_shots.length > 0 && (
        <Section title={`Câmara e Planos (${data.camera_shots.length})`} color="bg-white/[0.02] border-white/[0.06]">
          {data.camera_shots.map((s, i) => (
            <div key={i} className="flex flex-wrap gap-2 items-start text-sm py-1 border-b border-white/[0.04] last:border-0">
              <Ts ts={s.timestamp} />
              <Badge variant="outline" className="text-[10px] capitalize">{s.shot_type}</Badge>
              <Badge variant="outline" className="text-[10px]">{s.movement}</Badge>
              <span className="text-muted-foreground text-xs flex-1">{s.framing}{s.movement_detail ? ` — ${s.movement_detail}` : ""}</span>
            </div>
          ))}
        </Section>
      )}

      {/* CUTS */}
      {data.cuts && data.cuts.length > 0 && (
        <Section title={`Cortes (${data.cuts.length})`} color="bg-white/[0.02] border-white/[0.06]">
          {data.cuts.map((c, i) => (
            <div key={i} className="text-sm py-1.5 border-b border-white/[0.04] last:border-0 space-y-0.5">
              <div className="flex gap-2 items-center flex-wrap">
                <Ts ts={c.timestamp} />
                <Badge variant="outline" className="text-[10px] capitalize">{c.cut_type}</Badge>
                <span className="text-xs text-muted-foreground">{c.from_scene} → {c.to_scene}</span>
              </div>
              <p className="text-[11px] text-amber-300/70 pl-14">{c.reason}</p>
            </div>
          ))}
        </Section>
      )}

      {/* CAPTIONS */}
      {data.captions && data.captions.length > 0 && (
        <Section title={`Captions e Texto (${data.captions.length})`} color="bg-teal-500/[0.03] border-teal-500/10">
          {data.captions.map((c, i) => (
            <div key={i} className="text-sm py-1.5 border-b border-white/[0.04] last:border-0 space-y-1">
              <div className="flex gap-2 items-start flex-wrap">
                <Ts ts={c.timestamp} />
                <span className="font-medium text-xs">&ldquo;{c.text}&rdquo;</span>
              </div>
              <div className="flex flex-wrap gap-1.5 pl-14">
                {c.style?.style_type && <Badge variant="secondary" className="text-[10px]">{c.style.style_type}</Badge>}
                {c.style?.weight && <Badge variant="secondary" className="text-[10px]">{c.style.weight}</Badge>}
                {c.animation && <Badge variant="outline" className="text-[10px] text-teal-300/80">{c.animation}</Badge>}
                {c.position && <Badge variant="outline" className="text-[10px]">{c.position}</Badge>}
              </div>
              {(c.style?.color || c.style?.background) && (
                <p className="text-[11px] text-muted-foreground pl-14">
                  {c.style.color}{c.style.background && c.style.background !== "none" ? ` · bg: ${c.style.background}` : ""}
                </p>
              )}
            </div>
          ))}
        </Section>
      )}

      {/* ON-SCREEN ELEMENTS */}
      {data.on_screen_elements && data.on_screen_elements.length > 0 && (
        <Section title={`Elementos Visuais (${data.on_screen_elements.length})`} color="bg-white/[0.02] border-white/[0.06]">
          {data.on_screen_elements.map((el, i) => (
            <div key={i} className="flex flex-wrap gap-2 items-start text-sm py-1 border-b border-white/[0.04] last:border-0">
              <Ts ts={el.timestamp} />
              <Badge variant="outline" className="text-[10px]">{el.type}</Badge>
              <span className="text-muted-foreground text-xs flex-1">{el.description}</span>
              {el.purpose && <span className="text-[11px] text-amber-300/70 w-full pl-14">{el.purpose}</span>}
            </div>
          ))}
        </Section>
      )}

      {/* AUDIO */}
      {data.audio && (
        <div className="rounded-xl bg-indigo-500/[0.04] border border-indigo-500/15 p-4 space-y-2">
          <p className="text-xs font-semibold text-indigo-300 uppercase tracking-wider">Áudio</p>
          <div className="flex flex-wrap gap-2">
            {data.audio.music_genre && <Badge className="text-[10px] bg-indigo-500/15 text-indigo-200 border-indigo-500/20">{data.audio.music_genre}</Badge>}
            {data.audio.music_mood && <Badge variant="secondary" className="text-[10px]">{data.audio.music_mood}</Badge>}
            {data.audio.tempo_feel && <Badge variant="secondary" className="text-[10px]">{data.audio.tempo_feel}</Badge>}
            {data.audio.energy_level && <Badge variant="secondary" className="text-[10px]">{data.audio.energy_level} energy</Badge>}
            {data.audio.has_voiceover && <Badge variant="outline" className="text-[10px] text-green-400/80">voiceover</Badge>}
            {data.audio.has_sfx && <Badge variant="outline" className="text-[10px] text-yellow-400/80">SFX</Badge>}
          </div>
        </div>
      )}

      {/* AUDIO MOMENTS */}
      {data.audio_moments && data.audio_moments.length > 0 && (
        <Section title={`Momentos de Áudio (${data.audio_moments.length})`} color="bg-indigo-500/[0.02] border-indigo-500/10">
          {data.audio_moments.map((m, i) => (
            <div key={i} className="text-sm py-1.5 border-b border-white/[0.04] last:border-0 space-y-0.5">
              <div className="flex gap-2 items-center flex-wrap">
                <Ts ts={m.timestamp} />
                <Badge variant="outline" className="text-[10px] text-indigo-300/80">{m.type}</Badge>
                <span className="text-xs text-muted-foreground">{m.description}</span>
              </div>
              <p className="text-[11px] text-amber-300/70 pl-14">{m.reason}</p>
            </div>
          ))}
        </Section>
      )}

      {/* VISUAL STYLE */}
      {data.visual_style && (
        <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-4 space-y-1.5">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Estilo Visual</p>
          <p className="text-xs text-muted-foreground"><span className="text-foreground/60">Paleta: </span>{data.visual_style.color_palette}</p>
          <p className="text-xs text-muted-foreground"><span className="text-foreground/60">Luz: </span>{data.visual_style.lighting}</p>
          <p className="text-xs text-muted-foreground"><span className="text-foreground/60">Estética: </span>{data.visual_style.aesthetic}</p>
        </div>
      )}

      {/* LEGACY FIELDS (old schema compat) */}
      {!isRich && data.transitions && data.transitions.length > 0 && (
        <details className="rounded-xl bg-white/[0.03] border border-white/[0.06] group">
          <summary className="flex items-center gap-2 px-4 py-3 cursor-pointer text-sm font-medium list-none">
            <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" />
            Transitions ({data.transitions.length})
          </summary>
          <ul className="px-4 pb-4 space-y-2 border-t border-white/[0.04]">
            {data.transitions.map((t, i) => (
              <li key={i} className="text-sm flex flex-wrap gap-2 items-baseline">
                <span className="font-mono text-[11px] text-purple-300/80">{t.timestamp}</span>
                <Badge variant="outline" className="text-[10px] capitalize">{t.type}</Badge>
                <span className="text-muted-foreground">{t.effect}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {!isRich && data.retention_mechanisms && data.retention_mechanisms.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Retention</p>
          <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1">
            {data.retention_mechanisms.map((m, i) => <li key={i}>{m}</li>)}
          </ul>
        </div>
      )}
      {!isRich && data.reward && (
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Reward</p>
          <p className="text-sm text-muted-foreground">{data.reward}</p>
        </div>
      )}
      {!isRich && data.script_summary && (
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Script summary</p>
          <p className="text-sm text-muted-foreground leading-relaxed">{data.script_summary}</p>
        </div>
      )}
      {!isRich && data.concept && (
        <p className="text-sm text-muted-foreground leading-relaxed">{data.concept}</p>
      )}
    </div>
  );
}
