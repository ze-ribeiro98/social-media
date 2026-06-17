// Registo client-side das compositions Remotion disponíveis: campos de
// configuração por clip e conversão dos valores do formulário em inputProps.

export type FieldType = "text" | "textarea" | "number" | "toggle" | "select";

export interface ClipField {
  key: string;
  label: string;
  type: FieldType;
  placeholder?: string;
  options?: { value: string; label: string }[];
  defaultValue: string | number | boolean;
  hint?: string;
}

export interface ClipDef {
  id: string;
  name: string;
  description: string;
  supportsSpringPreset: boolean;
  fields: ClipField[];
  // Converte valores do formulário em inputProps para o render.
  buildProps: (
    values: Record<string, string | number | boolean>,
    visualSystem: "A" | "B" | "C",
    springPreset: "standard" | "soft" | "heavy",
  ) => Record<string, unknown>;
}

const common = (
  values: Record<string, string | number | boolean>,
  visualSystem: "A" | "B" | "C",
) => ({
  visualSystem,
  showBackground: Boolean(values.showBackground),
});

export const CLIP_REGISTRY: ClipDef[] = [
  {
    id: "KineticTitle",
    name: "Kinetic Title",
    description: "Texto cinético, palavras entram com stagger",
    supportsSpringPreset: true,
    fields: [
      { key: "text", label: "Texto", type: "textarea", defaultValue: "A tua casa merece melhor", placeholder: "Título principal" },
      { key: "subtitle", label: "Subtítulo (opcional)", type: "text", defaultValue: "" },
      { key: "highlightWord", label: "Palavra a destacar (opcional)", type: "text", defaultValue: "", hint: "Fica com a cor accent do sistema" },
      { key: "showBackground", label: "Fundo do Visual System", type: "toggle", defaultValue: false, hint: "Desliga para overlay transparente (WebM)" },
    ],
    buildProps: (v, sys, spring) => ({
      text: String(v.text || ""),
      subtitle: String(v.subtitle || "") || undefined,
      highlightWord: String(v.highlightWord || "") || undefined,
      springPreset: spring,
      ...common(v, sys),
    }),
  },
  {
    id: "StatCard",
    name: "Stat Card",
    description: "Card frosted glass com métrica destacada",
    supportsSpringPreset: false,
    fields: [
      { key: "value", label: "Valor", type: "text", defaultValue: "83%", placeholder: "83%, 2.4M…" },
      { key: "label", label: "Label", type: "text", defaultValue: "Engajamento" },
      { key: "context", label: "Contexto (opcional)", type: "text", defaultValue: "" },
      { key: "accentColor", label: "Cor do valor (opcional)", type: "text", defaultValue: "", placeholder: "#007AFF" },
      { key: "showBackground", label: "Fundo do Visual System", type: "toggle", defaultValue: false },
    ],
    buildProps: (v, sys) => ({
      value: String(v.value || ""),
      label: String(v.label || ""),
      context: String(v.context || "") || undefined,
      accentColor: String(v.accentColor || "") || undefined,
      ...common(v, sys),
    }),
  },
  {
    id: "NotificationChip",
    name: "Notification Chip",
    description: "Pill de notificação com glow opcional",
    supportsSpringPreset: false,
    fields: [
      { key: "icon", label: "Ícone (emoji)", type: "text", defaultValue: "🔔" },
      { key: "text", label: "Texto", type: "text", defaultValue: "Proposta recebida" },
      { key: "subtext", label: "Subtexto (opcional)", type: "text", defaultValue: "" },
      { key: "glowColor", label: "Cor do glow (opcional)", type: "text", defaultValue: "rgba(0,122,255,0.35)" },
      { key: "showBackground", label: "Fundo do Visual System", type: "toggle", defaultValue: false },
    ],
    buildProps: (v, sys) => ({
      icon: String(v.icon || "") || undefined,
      text: String(v.text || ""),
      subtext: String(v.subtext || "") || undefined,
      glowColor: String(v.glowColor || "") || undefined,
      ...common(v, sys),
    }),
  },
  {
    id: "ProgressBar",
    name: "Progress Bar",
    description: "Barra de progresso animada com glow",
    supportsSpringPreset: false,
    fields: [
      { key: "label", label: "Label", type: "text", defaultValue: "Obra concluída" },
      { key: "percentage", label: "Percentagem (0-100)", type: "number", defaultValue: 75 },
      { key: "color", label: "Cor (opcional)", type: "text", defaultValue: "" },
      { key: "animated", label: "Animar fill de 0%", type: "toggle", defaultValue: true },
      { key: "showGlow", label: "Glow durante animação", type: "toggle", defaultValue: true },
      { key: "showBackground", label: "Fundo do Visual System", type: "toggle", defaultValue: false },
    ],
    buildProps: (v, sys) => ({
      label: String(v.label || ""),
      percentage: Number(v.percentage) || 0,
      color: String(v.color || "") || undefined,
      animated: Boolean(v.animated),
      showGlow: Boolean(v.showGlow),
      ...common(v, sys),
    }),
  },
  {
    id: "SplitReveal",
    name: "Split Reveal",
    description: "Duas metades reveladas em sequência",
    supportsSpringPreset: false,
    fields: [
      { key: "topText", label: "Texto de cima", type: "textarea", defaultValue: "Antes: 6 meses de obra parada" },
      { key: "bottomText", label: "Texto de baixo", type: "textarea", defaultValue: "Depois: entregue em 8 semanas" },
      { key: "delayBetweenHalves", label: "Delay entre metades (frames)", type: "number", defaultValue: 4 },
      { key: "showBackground", label: "Fundo do Visual System", type: "toggle", defaultValue: false },
    ],
    buildProps: (v, sys) => ({
      topText: String(v.topText || ""),
      bottomText: String(v.bottomText || ""),
      delayBetweenHalves: Number(v.delayBetweenHalves) || 4,
      ...common(v, sys),
    }),
  },
  {
    id: "LowerThird",
    name: "Lower Third",
    description: "Legenda inferior estilo broadcast",
    supportsSpringPreset: false,
    fields: [
      { key: "name", label: "Nome", type: "text", defaultValue: "José Ribeiro" },
      { key: "title", label: "Título", type: "text", defaultValue: "Fundador, DOORS" },
      { key: "accentColor", label: "Cor accent (opcional)", type: "text", defaultValue: "" },
      {
        key: "position",
        label: "Posição",
        type: "select",
        defaultValue: "bottom-left",
        options: [
          { value: "bottom-left", label: "Inferior esquerda" },
          { value: "bottom-center", label: "Inferior centro" },
          { value: "bottom-right", label: "Inferior direita" },
        ],
      },
      { key: "showBackground", label: "Fundo do Visual System", type: "toggle", defaultValue: false },
    ],
    buildProps: (v, sys) => ({
      name: String(v.name || ""),
      title: String(v.title || ""),
      accentColor: String(v.accentColor || "") || undefined,
      position: String(v.position || "bottom-left"),
      ...common(v, sys),
    }),
  },
  {
    id: "IconGrid",
    name: "Icon Grid",
    description: "Grid de ícones com stagger e destaque",
    supportsSpringPreset: false,
    fields: [
      {
        key: "items",
        label: "Itens (um por linha: emoji | label)",
        type: "textarea",
        defaultValue: "🛠️ | Profissionais verificados\n💶 | Pagamentos por fase\n📋 | Propostas cegas\n🏠 | Tudo num só lugar",
      },
      {
        key: "columns",
        label: "Colunas",
        type: "select",
        defaultValue: "2",
        options: [
          { value: "2", label: "2" },
          { value: "3", label: "3" },
          { value: "4", label: "4" },
        ],
      },
      { key: "highlightIndex", label: "Índice a destacar (-1 = nenhum)", type: "number", defaultValue: 0 },
      { key: "showBackground", label: "Fundo do Visual System", type: "toggle", defaultValue: false },
    ],
    buildProps: (v, sys) => {
      const items = String(v.items || "")
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [icon, ...rest] = line.split("|");
          return { icon: (icon || "•").trim(), label: rest.join("|").trim() };
        });
      const highlight = Number(v.highlightIndex);
      return {
        items,
        columns: Number(v.columns) || 2,
        highlightIndex: highlight >= 0 ? highlight : undefined,
        ...common(v, sys),
      };
    },
  },
];

export const defaultValuesFor = (clip: ClipDef) =>
  Object.fromEntries(clip.fields.map((f) => [f.key, f.defaultValue]));
