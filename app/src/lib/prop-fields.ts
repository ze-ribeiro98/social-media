/**
 * Deriva campos de formulário a partir do propsSchema de um template
 * (TEMPLATE_MAP[id].propsSchema: Record<string, "tipo — descrição">).
 * Usado pelo editor de clips para mostrar campos claros em vez de JSON cru.
 * Puro / client-safe.
 */

export type PropFieldType =
  | "text"
  | "textarea"
  | "number"
  | "color"
  | "toggle"
  | "select"
  | "list"
  | "json";

export type PropGroup = "content" | "timing" | "style";

export interface PropField {
  key: string;
  label: string;
  type: PropFieldType;
  hint?: string;
  optional: boolean;
  /** Grupo no editor: Conteúdo / Timing / Estilo */
  group: PropGroup;
  /** options para select */
  options?: string[];
  /** subcampos de cada item, para type "list" */
  itemFields?: PropField[];
  /** para list de strings simples (não objetos) */
  itemIsString?: boolean;
}

// Labels PT para chaves comuns dos templates.
const LABELS: Record<string, string> = {
  text: "Texto",
  label: "Rótulo",
  title: "Título",
  subtitle: "Subtítulo",
  description: "Descrição",
  caption: "Legenda",
  heading: "Cabeçalho",
  value: "Valor",
  appear_sec: "Quando aparece (s)",
  beat_start_sec: "Início no vídeo (s)",
  start_sec: "Início (s)",
  startSec: "Início (s)",
  end_sec: "Fim (s)",
  delayBetweenHalves: "Atraso entre metades (frames)",
  glyph: "Ícone",
  icon: "Ícone",
  highlight: "Destacar",
  active: "Ativo",
  emphasis: "Ênfase",
  winner: "Vencedor",
  accent: "Destaque",
  color: "Cor",
  accentColor: "Cor de destaque",
  orientation: "Orientação",
  anchor: "Posição",
  nodes: "Nós",
  items: "Itens",
  steps: "Passos",
  bars: "Barras",
  stats: "Métricas",
  tiles: "Cartões",
  messages: "Mensagens",
  lines: "Linhas",
  layers: "Camadas",
  columns: "Colunas",
  rows: "Linhas",
  edges: "Ligações",
  data: "Dados",
};

// Chaves que pertencem ao grupo Timing / Estilo.
const TIMING_KEYS = /(_sec$|^startSec$|delaybetween|^time$|duration)/i;
const STYLE_KEYS = /(color|orientation|anchor|align|highlight|active|emphasis|winner|accent|position|variant|polarity|glow)/i;

function groupFor(key: string, type: PropFieldType): PropGroup {
  if (TIMING_KEYS.test(key)) return "timing";
  if (type === "color" || type === "toggle" || STYLE_KEYS.test(key)) return "style";
  return "content";
}

function prettify(key: string): string {
  if (LABELS[key]) return LABELS[key];
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase());
}

/** Divide a string do schema em "tipo" e "descrição" (separador — / -). */
function splitSchema(raw: string): { typeStr: string; desc: string } {
  const m = raw.split(/\s[—-]\s/);
  return { typeStr: (m[0] ?? raw).trim(), desc: (m.slice(1).join(" - ") || "").trim() };
}

/** Extrai opções de um union de literais string: '"A"|"B"|"C"' → [A,B,C]. */
function enumOptions(typeStr: string): string[] | null {
  const matches = typeStr.match(/"([^"]+)"/g);
  if (matches && matches.length >= 2 && /\|/.test(typeStr)) {
    return matches.map((s) => s.replace(/"/g, ""));
  }
  return null;
}

/** Parse do shape de um item de Array<{...}> em subcampos. */
function parseItemFields(typeStr: string): PropField[] | null {
  const m = typeStr.match(/Array<\s*\{([\s\S]*)\}\s*>/);
  if (!m) return null;
  const body = m[1];
  // Split por vírgulas de topo (sem aninhamento profundo — suficiente para os schemas).
  const parts = body.split(/,(?![^<{]*[>}])/).map((p) => p.trim()).filter(Boolean);
  const fields: PropField[] = [];
  for (const p of parts) {
    const colon = p.indexOf(":");
    if (colon === -1) continue;
    let key = p.slice(0, colon).trim();
    const optional = key.endsWith("?");
    key = key.replace(/\?$/, "").trim();
    const valType = p.slice(colon + 1).trim();
    fields.push(fieldFromType(key, valType, optional, ""));
  }
  return fields.length ? fields : null;
}

function fieldFromType(key: string, typeStr: string, optional: boolean, desc: string): PropField {
  const base = { key, label: prettify(key), hint: desc || undefined, optional };
  const low = typeStr.toLowerCase();
  const keyLow = key.toLowerCase();

  let partial: Omit<PropField, "group">;
  if (/^boolean/.test(low)) partial = { ...base, type: "toggle" };
  else if (enumOptions(typeStr)) partial = { ...base, type: "select", options: enumOptions(typeStr)! };
  else if (/^number/.test(low)) partial = { ...base, type: "number" };
  else if (keyLow.includes("color") || /#[0-9a-f]{3,8}/i.test(desc) || /hex/i.test(desc)) partial = { ...base, type: "color" };
  else if (/^array<\s*string/.test(low) || /^string\[\]/.test(low)) partial = { ...base, type: "list", itemIsString: true };
  else if (/^array</.test(low)) {
    const itemFields = parseItemFields(typeStr);
    partial = itemFields ? { ...base, type: "list", itemFields } : { ...base, type: "json" };
  } else if (/^\{|^record</.test(low)) partial = { ...base, type: "json" };
  else if (/^string/.test(low) && (desc.length > 40 || /title|text|caption|headline|body|desc/i.test(keyLow))) partial = { ...base, type: "textarea" };
  else partial = { ...base, type: "text" };

  return { ...partial, group: groupFor(key, partial.type) };
}

export function deriveFields(propsSchema: Record<string, string>): PropField[] {
  const skip = new Set(["visualSystem", "springPreset", "showBackground"]);
  const fields: PropField[] = [];
  for (const [rawKey, rawVal] of Object.entries(propsSchema)) {
    const optional = rawKey.endsWith("?") || /\?$/.test(rawVal.split(/\s/)[0] ?? "");
    const key = rawKey.replace(/\?$/, "");
    if (skip.has(key)) continue;
    const { typeStr, desc } = splitSchema(rawVal);
    fields.push(fieldFromType(key, typeStr.replace(/\?$/, ""), optional, desc));
  }
  return fields;
}
