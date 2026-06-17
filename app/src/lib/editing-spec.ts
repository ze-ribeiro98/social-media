import type { EditingSpecJson, EditingElement, EditingElementKind } from "./types";

const VALID_KINDS: EditingElementKind[] = ["overlay", "animation", "transition", "caption_emphasis"];

const KIND_LABELS: Record<EditingElementKind, string> = {
  overlay: "Overlay",
  animation: "Animação",
  transition: "Transição",
  caption_emphasis: "Ênfase de legenda",
};

function fmtSec(s: number): string {
  return `${(Math.round(s * 10) / 10).toString().replace(".", ",")}s`;
}

/**
 * Normaliza/valida o JSON emitido pelo Claude. Lança Error com mensagem
 * acionável quando o spec é estruturalmente inválido.
 */
export function normalizeEditingSpec(raw: unknown): EditingSpecJson {
  if (!raw || typeof raw !== "object") throw new Error("Editing spec vazio ou não-objecto");
  const obj = raw as Record<string, unknown>;

  const visualSystem = obj.visualSystem === "B" || obj.visualSystem === "C" ? obj.visualSystem : "A";

  const rawElements = Array.isArray(obj.elements) ? obj.elements : [];
  if (rawElements.length === 0) throw new Error("Editing spec sem elementos visuais");

  const elements: EditingElement[] = rawElements.map((e, i) => {
    const el = (e ?? {}) as Record<string, unknown>;
    const kind = VALID_KINDS.includes(el.kind as EditingElementKind)
      ? (el.kind as EditingElementKind)
      : "overlay";
    const startSec = Number(el.startSec);
    const durationSec = Number(el.durationSec);
    if (!Number.isFinite(startSec) || startSec < 0) {
      throw new Error(`Elemento ${i + 1}: startSec inválido (${el.startSec})`);
    }
    if (!Number.isFinite(durationSec) || durationSec <= 0) {
      throw new Error(`Elemento ${i + 1}: durationSec inválido (${el.durationSec})`);
    }
    if (!el.reason || typeof el.reason !== "string" || !el.reason.trim()) {
      throw new Error(`Elemento ${i + 1}: campo "reason" é obrigatório`);
    }
    return {
      id: typeof el.id === "string" && el.id ? el.id : `el-${i + 1}`,
      kind,
      startSec,
      durationSec,
      sceneRef: typeof el.sceneRef === "string" ? el.sceneRef : "",
      suggestedTemplate:
        typeof el.suggestedTemplate === "string" && el.suggestedTemplate.trim()
          ? el.suggestedTemplate.trim()
          : null,
      content:
        el.content && typeof el.content === "object" ? (el.content as Record<string, unknown>) : {},
      appearance: typeof el.appearance === "string" ? el.appearance : "",
      reason: el.reason.trim(),
    };
  });

  const rawMusic = Array.isArray(obj.music) ? obj.music : [];
  const music = rawMusic.map((m) => {
    const mm = (m ?? {}) as Record<string, unknown>;
    return {
      when: typeof mm.when === "string" ? mm.when : "",
      overScenes: Array.isArray(mm.overScenes) ? mm.overScenes.map(String) : [],
      styleSuggestion: typeof mm.styleSuggestion === "string" ? mm.styleSuggestion : "",
      ...(typeof mm.notes === "string" && mm.notes ? { notes: mm.notes } : {}),
    };
  });

  return { version: 1, visualSystem, music, elements };
}

/**
 * Markdown legível da Secção B, derivado deterministicamente do JSON —
 * nunca uma segunda chamada ao Claude, para JSON e markdown não divergirem.
 */
export function renderEditingSpecMarkdown(spec: EditingSpecJson): string {
  const lines: string[] = [];
  lines.push(`**Sistema visual:** ${spec.visualSystem} (o mesmo em todos os elementos do vídeo)`);
  lines.push("");
  lines.push("### Elementos visuais");
  lines.push("");

  const sorted = [...spec.elements].sort((a, b) => a.startSec - b.startSec);
  sorted.forEach((el, i) => {
    const end = el.startSec + el.durationSec;
    lines.push(
      `#### ${i + 1}. ${KIND_LABELS[el.kind]} — ${fmtSec(el.startSec)} → ${fmtSec(end)} (${fmtSec(el.durationSec)})`
    );
    if (el.sceneRef) lines.push(`- **Cena:** ${el.sceneRef}`);
    lines.push(`- **Template sugerido:** ${el.suggestedTemplate ?? "livre (custom)"}`);
    const contentEntries = Object.entries(el.content);
    if (contentEntries.length > 0) {
      lines.push(
        `- **Conteúdo:** ${contentEntries
          .map(([k, v]) => `${k}: ${typeof v === "string" ? `"${v}"` : JSON.stringify(v)}`)
          .join(" · ")}`
      );
    }
    if (el.appearance) lines.push(`- **Aparência:** ${el.appearance}`);
    lines.push(`- **Porquê:** ${el.reason}`);
    lines.push("");
  });

  if (spec.music.length > 0) {
    lines.push("### Música de fundo (sugestões)");
    lines.push("");
    for (const m of spec.music) {
      const scenes = m.overScenes.length > 0 ? ` — cenas: ${m.overScenes.join(", ")}` : "";
      lines.push(`- **${m.when}**${scenes}: ${m.styleSuggestion}${m.notes ? ` (${m.notes})` : ""}`);
    }
    lines.push("");
  }

  lines.push("> Sem efeitos sonoros neste spec — o José aplica os SFX da biblioteca própria na edição.");
  return lines.join("\n");
}
