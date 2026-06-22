import type { Video, VisualAnalysis } from "@/lib/types";
import { parseVisualAnalysis } from "@/components/visual-breakdown";

export type ExportSection = "analysis" | "visual" | "concepts" | "all";

const SECTION_LABEL: Record<ExportSection, string> = {
  analysis: "Análise",
  visual: "Visual",
  concepts: "Conceitos",
  all: "Tudo",
};

/** Extract the reel/video short code from an Instagram or TikTok URL. */
export function extractReelCode(link: string): string {
  if (!link) return "";
  try {
    const path = new URL(link).pathname.replace(/\/+$/, "");
    const segments = path.split("/").filter(Boolean);
    return segments[segments.length - 1] || "";
  } catch {
    const cleaned = link.replace(/[?#].*$/, "").replace(/\/+$/, "");
    const segments = cleaned.split("/").filter(Boolean);
    return segments[segments.length - 1] || "";
  }
}

/** Human title for a video — derived, since Video has no title/caption field. */
export function videoTitle(v: Video): string {
  const code = extractReelCode(v.link);
  return `@${v.creator} — ${v.datePosted || "sem data"} — reel ${code || "?"}`;
}

function formatCount(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, "") + "K";
  return String(n ?? 0);
}

/** Slugify a string for safe filenames. */
function slug(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "export";
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function exportFilename(scope: string, section: ExportSection): string {
  return `${slug(scope)}-${section === "all" ? "tudo" : section}-${today()}.md`;
}

/** Convert structured Gemini visual analysis JSON into readable markdown. */
export function visualAnalysisToMarkdown(va: VisualAnalysis): string {
  const out: string[] = [];

  const h = va.hook;
  if (h) {
    out.push("**Hook**");
    const lines: string[] = [];
    if (h.timestamp) lines.push(`- Timestamp: ${h.timestamp}`);
    if (h.hook_type) lines.push(`- Tipo: ${h.hook_type}`);
    const visual = h.visual_description || h.visual;
    if (visual) lines.push(`- Visual: ${visual}`);
    if (h.text_on_screen) lines.push(`- Texto no ecrã: ${h.text_on_screen}`);
    if (h.audio_opening) lines.push(`- Áudio de abertura: ${h.audio_opening}`);
    if (lines.length) out.push(lines.join("\n"));
  }

  const p = va.pacing_info;
  if (p) {
    out.push("**Ritmo**");
    const lines: string[] = [];
    if (p.overall_pace) lines.push(`- Pace geral: ${p.overall_pace}`);
    if (typeof p.estimated_cuts_per_minute === "number") lines.push(`- Cortes/min: ${p.estimated_cuts_per_minute}`);
    if (p.rhythm_description) lines.push(`- Descrição: ${p.rhythm_description}`);
    if (lines.length) out.push(lines.join("\n"));
  } else if (va.pacing) {
    out.push("**Ritmo**");
    out.push(`- ${va.pacing}`);
  }

  if (va.format) {
    const f = va.format;
    out.push("**Formato**");
    out.push(`- ${f.type || "?"}${typeof f.duration_seconds === "number" ? ` · ${f.duration_seconds}s` : ""}`);
  }

  if (va.camera_shots?.length) {
    out.push("**Planos de câmara**");
    out.push(
      va.camera_shots
        .map((s) => `- \`${s.timestamp}\` ${s.shot_type || ""} · ${s.framing || ""} · ${s.movement || ""}${s.movement_detail ? ` (${s.movement_detail})` : ""}`.replace(/ +·/g, " ·"))
        .join("\n")
    );
  }

  if (va.cuts?.length) {
    out.push("**Cortes**");
    out.push(
      va.cuts
        .map((c) => `- \`${c.timestamp}\` ${c.cut_type || ""}: ${c.from_scene || "?"} → ${c.to_scene || "?"}${c.reason ? ` — ${c.reason}` : ""}`)
        .join("\n")
    );
  } else if (va.transitions?.length) {
    out.push("**Transições**");
    out.push(va.transitions.map((t) => `- \`${t.timestamp}\` ${t.type || ""}${t.effect ? `: ${t.effect}` : ""}`).join("\n"));
  }

  if (va.captions?.length) {
    out.push("**Legendas / Captions**");
    out.push(
      va.captions
        .map((c) => {
          const style = c.style ? `${c.style.weight || ""} ${c.style.style_type || ""} ${c.style.color || ""}`.trim() : "";
          return `- \`${c.timestamp}\` "${c.text}"${c.position ? ` · ${c.position}` : ""}${c.animation ? ` · ${c.animation}` : ""}${style ? ` · ${style}` : ""}`;
        })
        .join("\n")
    );
  }

  if (va.on_screen_elements?.length) {
    out.push("**Elementos no ecrã**");
    out.push(
      va.on_screen_elements
        .map((e) => `- \`${e.timestamp}\` ${e.type || ""}: ${e.description || ""}${e.purpose ? ` (objetivo: ${e.purpose})` : ""}`)
        .join("\n")
    );
  }

  if (va.audio) {
    const a = va.audio;
    out.push("**Áudio**");
    const lines: string[] = [];
    if (a.music_genre) lines.push(`- Género: ${a.music_genre}`);
    if (a.music_mood) lines.push(`- Mood: ${a.music_mood}`);
    if (a.tempo_feel) lines.push(`- Tempo: ${a.tempo_feel}`);
    if (a.energy_level) lines.push(`- Energia: ${a.energy_level}`);
    lines.push(`- Voiceover: ${a.has_voiceover ? "sim" : "não"} · SFX: ${a.has_sfx ? "sim" : "não"}`);
    out.push(lines.join("\n"));
  }

  if (va.audio_moments?.length) {
    out.push("**Momentos de áudio**");
    out.push(va.audio_moments.map((m) => `- \`${m.timestamp}\` ${m.type || ""}: ${m.description || ""}${m.reason ? ` — ${m.reason}` : ""}`).join("\n"));
  }

  if (va.visual_style) {
    const s = va.visual_style;
    out.push("**Estilo visual**");
    const lines: string[] = [];
    if (s.color_palette) lines.push(`- Paleta: ${s.color_palette}`);
    if (s.lighting) lines.push(`- Iluminação: ${s.lighting}`);
    if (s.aesthetic) lines.push(`- Estética: ${s.aesthetic}`);
    out.push(lines.join("\n"));
  }

  // Legacy free-text fields
  if (va.concept) {
    out.push("**Conceito**");
    out.push(va.concept);
  }
  if (va.retention_mechanisms?.length) {
    out.push("**Mecanismos de retenção**");
    out.push(va.retention_mechanisms.map((r) => `- ${r}`).join("\n"));
  }
  if (va.reward) {
    out.push("**Reward**");
    out.push(va.reward);
  }
  if (va.script_summary) {
    out.push("**Resumo do guião**");
    out.push(va.script_summary);
  }

  return out.join("\n\n").trim();
}

/** Markdown for a single video, scoped to the chosen section(s). */
export function videoToMarkdown(v: Video, section: ExportSection): string {
  const parts: string[] = [];
  parts.push(`## ${videoTitle(v)}`);

  const stats = [
    `👁 ${formatCount(v.views)}`,
    `❤ ${formatCount(v.likes)}`,
    `💬 ${formatCount(v.comments)}`,
    v.datePosted ? `📅 ${v.datePosted}` : null,
    v.category ? `🏷 ${v.category}` : null,
    v.configName ? `⚙ ${v.configName}` : null,
  ]
    .filter(Boolean)
    .join("  ·  ");
  parts.push(stats);
  if (v.link) parts.push(`🔗 ${v.link}`);

  const wantAnalysis = section === "analysis" || section === "all";
  const wantVisual = section === "visual" || section === "all";
  const wantConcepts = section === "concepts" || section === "all";

  if (wantAnalysis) {
    parts.push("### Análise");
    parts.push(v.analysis?.trim() || "_Sem análise._");
  }

  if (wantVisual) {
    parts.push("### Visual");
    const va = parseVisualAnalysis(v.visualAnalysis);
    parts.push(va ? visualAnalysisToMarkdown(va) : "_Sem análise visual estruturada._");
  }

  if (wantConcepts) {
    parts.push("### Conceitos");
    parts.push(v.newConcepts?.trim() || "_Sem conceitos._");
  }

  return parts.join("\n\n");
}

/** Markdown for many videos, combined into one document. */
export function videosToMarkdown(videos: Video[], section: ExportSection): string {
  const header = [
    `# Export — ${videos.length} ${videos.length === 1 ? "vídeo" : "vídeos"} · ${SECTION_LABEL[section]}`,
    `_Gerado em ${today()}_`,
  ].join("\n\n");

  const body = videos.map((v) => videoToMarkdown(v, section)).join("\n\n---\n\n");
  return `${header}\n\n---\n\n${body}\n`;
}

/** Trigger a client-side download of a markdown string. */
export function downloadMarkdown(filename: string, content: string): void {
  if (typeof window === "undefined") return;
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
