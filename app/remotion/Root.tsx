import React from "react";
import { Composition } from "remotion";
// Carrega todas as fontes curadas (Space Grotesk incluída) — side-effect.
import "./utils/brand-fonts";
// Componentes embrulhados com withBrand: SafeBoundary (não rebenta o render
// inteiro com props imperfeitos) + resolução do tema da marca a partir dos props.
// MESMO mapa usado pelo <Player> do preview (registry.ts) → paridade preview/render.
import { COMPOSITION_COMPONENTS as WB } from "./registry";

// 9:16 vertical (Reels/TikTok), 30fps
const FORMAT = { width: 1080, height: 1920, fps: 30 } as const;

interface Registration {
  id: string;
  durationInFrames: number;
  defaultProps: Record<string, unknown>;
}

// Fonte única das compositions registadas. As defaultProps são os exemplos de
// referência (mostrados no Studio e usados como base no merge do render E do
// preview — é isto que garante paridade: os dois lados partem dos mesmos defaults).
export const REGISTRATIONS: Registration[] = [
  // ── App compositions (Visual Systems A/B/C, Inter) ─────────────────────────
  {
    id: "KineticTitle",
    durationInFrames: 90,
    defaultProps: {
      text: "A tua casa merece melhor",
      subtitle: "Renovação sem dores de cabeça",
      visualSystem: "A",
      springPreset: "standard",
      highlightWord: "melhor",
      showBackground: true,
    },
  },
  {
    id: "StatCard",
    durationInFrames: 90,
    defaultProps: {
      value: "83%",
      label: "Engajamento",
      context: "vs. média do nicho",
      visualSystem: "A",
      showBackground: true,
    },
  },
  {
    id: "NotificationChip",
    durationInFrames: 75,
    defaultProps: {
      icon: "🔔",
      text: "Proposta recebida",
      subtext: "3 profissionais verificados",
      visualSystem: "A",
      glowColor: "rgba(0,122,255,0.35)",
      showBackground: true,
    },
  },
  {
    id: "ProgressBar",
    durationInFrames: 90,
    defaultProps: {
      label: "Obra concluída",
      percentage: 75,
      animated: true,
      showGlow: true,
      visualSystem: "A",
      showBackground: true,
    },
  },
  {
    id: "SplitReveal",
    durationInFrames: 90,
    defaultProps: {
      topText: "Antes: 6 meses de obra parada",
      bottomText: "Depois: entregue em 8 semanas",
      delayBetweenHalves: 4,
      visualSystem: "A",
      showBackground: true,
    },
  },
  {
    id: "LowerThird",
    durationInFrames: 90,
    defaultProps: {
      name: "José Ribeiro",
      title: "Fundador, DOORS",
      visualSystem: "A",
      position: "bottom-left",
      showBackground: true,
    },
  },
  {
    id: "IconGrid",
    durationInFrames: 90,
    defaultProps: {
      items: [
        { icon: "🛠️", label: "Profissionais verificados" },
        { icon: "💶", label: "Pagamentos por fase" },
        { icon: "📋", label: "Propostas cegas" },
        { icon: "🏠", label: "Tudo num só lugar" },
      ],
      columns: 2,
      visualSystem: "A",
      highlightIndex: 0,
      showBackground: true,
    },
  },
  { id: "Blank", durationInFrames: 90, defaultProps: {} },

  // ── Skill templates (Space Grotesk + lime/raisin) ──────────────────────────
  {
    id: "HookTitle",
    durationInFrames: 90,
    defaultProps: { kicker: "ATENÇÃO", title: "Isto vai mudar tudo", align: "center" },
  },
  {
    id: "WordPop",
    durationInFrames: 150,
    defaultProps: {
      items: [
        { text: "rápido", appear_sec: 0.5 },
        { text: "simples", appear_sec: 1.2, accent: true },
        { text: "poderoso", appear_sec: 2.0 },
      ],
      beat_start_sec: 0,
    },
  },
  {
    id: "TitleCard",
    durationInFrames: 90,
    defaultProps: { number: "01", title: "O Problema", subtitle: "O que está a falhar" },
  },
  {
    id: "Callout",
    durationInFrames: 90,
    defaultProps: { prefix: "A solução é", highlight: "mais simples", suffix: "do que pensas" },
  },
  {
    id: "StatPunch",
    durationInFrames: 60,
    defaultProps: { value: "73%", caption: "das pessoas desistem na primeira semana" },
  },
  {
    id: "MetricReveal",
    durationInFrames: 105,
    defaultProps: { target: 40000, caption: "receita mensal recorrente", pre_label: "MRR", prefix: "€" },
  },
  {
    id: "QuotePull",
    durationInFrames: 120,
    defaultProps: {
      text: "Este produto mudou completamente a forma como trabalho.",
      attribution: "@utilizador_satisfeito",
    },
  },
  {
    id: "VsSplit",
    durationInFrames: 120,
    defaultProps: {
      topLabel: "ANTES",
      topItems: ["Horas perdidas", "Erros manuais", "Sem escala"],
      bottomLabel: "DEPOIS",
      bottomItems: ["Automatizado", "Sem erros", "Escala infinita"],
      winner: "bottom",
    },
  },
  {
    id: "KeywordChips",
    durationInFrames: 90,
    defaultProps: {
      chips: [
        { text: "Claude", appear_sec: 0.2, active: true },
        { text: "Cursor", appear_sec: 0.6 },
        { text: "Notion AI", appear_sec: 1.0 },
        { text: "Zapier", appear_sec: 1.4 },
      ],
      title: "Ferramentas usadas",
    },
  },
  {
    id: "ProgressSteps",
    durationInFrames: 120,
    defaultProps: {
      steps: [
        { label: "Recolher dados", appear_sec: 0.3 },
        { label: "Analisar com AI", appear_sec: 1.0 },
        { label: "Publicar resultado", appear_sec: 1.8 },
      ],
      title: "O processo",
    },
  },
  { id: "ChapterBar", durationInFrames: 210, defaultProps: { number: "01", title: "O Problema" } },
  {
    id: "VerticalTimeline",
    durationInFrames: 210,
    defaultProps: {
      items: [
        { heading: "Semana 1", description: "Configuração inicial", appear_sec: 0.3 },
        { heading: "Semana 2", description: "Primeiros resultados", appear_sec: 1.0 },
        { heading: "Semana 4", description: "Escala total", appear_sec: 1.8 },
      ],
      title: "Cronograma",
    },
  },
  {
    id: "HorizontalTimeline",
    durationInFrames: 150,
    defaultProps: {
      steps: [
        { heading: "Definir", description: "O teu objetivo" },
        { heading: "Criar", description: "O sistema certo" },
        { heading: "Escalar", description: "Sem limites" },
      ],
      title: "O que vais aprender",
    },
  },
  {
    id: "StatGrid",
    durationInFrames: 135,
    defaultProps: {
      stats: [
        { value: "10x", label: "Produtividade", appear_sec: 0.2 },
        { value: "€40k", label: "MRR", delta: "+18%", appear_sec: 0.6 },
        { value: "3h", label: "Poupadas/dia", appear_sec: 1.0 },
      ],
      title: "Os números",
    },
  },
  {
    id: "FlowDiagram",
    durationInFrames: 150,
    defaultProps: {
      nodes: [
        { label: "Input", glyph: "📥", appear_sec: 0.2 },
        { label: "Processar", glyph: "⚙️", highlight: true, appear_sec: 0.7 },
        { label: "Output", glyph: "📤", appear_sec: 1.2 },
      ],
      title: "O fluxo",
    },
  },
  {
    id: "NetworkDiagram",
    durationInFrames: 180,
    defaultProps: {
      nodes: [
        { id: "a", label: "Claude", glyph: "🤖", highlight: true, x: 0.5, y: 0.3 },
        { id: "b", label: "Dados", glyph: "📊", x: 0.2, y: 0.7 },
        { id: "c", label: "Resultado", glyph: "✅", x: 0.8, y: 0.7 },
      ],
      edges: [
        { from: "a", to: "b", flowing: true },
        { from: "a", to: "c", flowing: true },
      ],
      title: "Arquitectura",
    },
  },
  {
    id: "NetworkSpread",
    durationInFrames: 180,
    defaultProps: {
      centerLabel: "A tua empresa",
      nodes: [
        { label: "Clientes", glyph: "👥" },
        { label: "Parceiros", glyph: "🤝" },
        { label: "Fornecedores", glyph: "📦" },
        { label: "Investidores", glyph: "💰" },
      ],
      flow: "in",
    },
  },
  {
    id: "BulletedList",
    durationInFrames: 135,
    defaultProps: {
      items: [
        { text: "Automatiza tarefas repetitivas", glyph: "check", appear_sec: 0.2 },
        { text: "Reduz erros humanos", glyph: "check", appear_sec: 0.7 },
        { text: "Escala sem contratar", glyph: "check", appear_sec: 1.2 },
      ],
      title: "Benefícios",
    },
  },
  {
    id: "ComparisonGrid",
    durationInFrames: 180,
    defaultProps: {
      columns: [{ label: "Básico" }, { label: "Pro", winner: true }, { label: "Enterprise" }],
      rows: [
        { feature: "Utilizadores", values: ["1", "5", "Ilimitado"] },
        { feature: "AI", values: [false, true, true] },
        { feature: "Suporte", values: [false, true, true] },
      ],
      title: "Comparação de planos",
    },
  },
  {
    id: "BarChart",
    durationInFrames: 165,
    defaultProps: {
      bars: [
        { label: "Jan", value: 12000 },
        { label: "Fev", value: 18000 },
        { label: "Mar", value: 31000, highlight: true },
      ],
      title: "Crescimento mensal (€)",
      orientation: "vertical",
    },
  },
  {
    id: "NotificationToast",
    durationInFrames: 90,
    defaultProps: {
      app_name: "Stripe",
      title: "Pagamento recebido",
      body: "€1.200 de João Silva",
      time: "agora",
      anchor: "top-right",
    },
  },
  {
    id: "ChatMessage",
    durationInFrames: 150,
    defaultProps: {
      messages: [
        { role: "user", text: "Cria-me um sistema de automação", appear_sec: 0.3 },
        { role: "agent", text: "Claro! Vamos começar pelo teu fluxo de trabalho actual.", appear_sec: 1.5 },
      ],
    },
  },
  {
    id: "TickerFeed",
    durationInFrames: 180,
    defaultProps: {
      items: [
        { text: "Relatório gerado com sucesso", glyph: "✅", time: "09:31", appear_sec: 0.2 },
        { text: "Email enviado para 847 contactos", glyph: "📧", time: "09:32", appear_sec: 0.8 },
        { text: "Nova venda: €480", glyph: "💰", time: "09:33", appear_sec: 1.4 },
      ],
      title: "Actividade em tempo real",
    },
  },
  {
    id: "CinematicTitle",
    durationInFrames: 105,
    defaultProps: { chapter: "01", title: "O Problema", kicker: "CAPÍTULO" },
  },
  {
    id: "ConceptBuild",
    durationInFrames: 180,
    defaultProps: {
      elements: [
        { id: "a", variant: "box", label: "Dados", x: 0.2, y: 0.4, appear_sec: 0.3 },
        { id: "b", variant: "chip", label: "AI", x: 0.5, y: 0.4, appear_sec: 0.8, emphasis: true },
        { id: "c", variant: "tile", label: "Resultado", x: 0.8, y: 0.4, appear_sec: 1.3 },
      ],
      connectors: [{ from: "a", to: "b" }, { from: "b", to: "c" }],
      startSec: 0,
      title: "Como funciona",
    },
  },
  // ── Avançados (3D / paths / transições) ────────────────────────────────────
  {
    id: "Orbit3D",
    durationInFrames: 150,
    defaultProps: { title: "Sistema autónomo", satellites: 5, core: "icosahedron" },
  },
  {
    id: "DrawDiagram",
    durationInFrames: 180,
    defaultProps: {
      title: "Como tudo se liga",
      nodes: [
        { label: "Recolher", x: 0.22, y: 0.34 },
        { label: "Analisar com AI", x: 0.5, y: 0.5, highlight: true },
        { label: "Publicar", x: 0.78, y: 0.34 },
        { label: "Medir", x: 0.5, y: 0.78 },
      ],
      edges: [
        { from: 0, to: 1 },
        { from: 1, to: 2 },
        { from: 1, to: 3 },
      ],
    },
  },
  {
    id: "SequenceReveal",
    durationInFrames: 180,
    defaultProps: {
      steps: [
        { kicker: "Passo 1", text: "Define o problema" },
        { kicker: "Passo 2", text: "Constrói o sistema", highlight: true },
        { kicker: "Passo 3", text: "Itera até escalar" },
      ],
      transition: "slide",
    },
  },
  {
    id: "SplitRevealWipe",
    durationInFrames: 120,
    defaultProps: { before_image: "", after_image: "", before_label: "ANTES", after_label: "DEPOIS" },
  },
  {
    id: "AnnotatedScreenshot",
    durationInFrames: 180,
    defaultProps: {
      image_path: "",
      highlights: [{ x: 0.1, y: 0.2, w: 0.3, h: 0.1, label: "Aqui", appear_sec: 0.5 }],
      zoom_to_highlights: false,
    },
  },
  { id: "AIImageOnGrid", durationInFrames: 90, defaultProps: { src: "", caption: "Gerado com AI" } },
  { id: "ImageCard", durationInFrames: 90, defaultProps: { src: "", caption: "Legenda da imagem" } },
  {
    id: "HeadlineCard",
    durationInFrames: 90,
    defaultProps: {
      source: "RELATÓRIO 2025",
      headline: "A AI vai {substituir} 40% das tarefas",
      dek: "Estudo com 2.400 empresas portuguesas",
    },
  },
  {
    id: "KineticStatement",
    durationInFrames: 150,
    defaultProps: {
      words: [
        { text: "Isto", appear_sec: 0.0 },
        { text: "vai", appear_sec: 0.3 },
        { text: "mudar", appear_sec: 0.6, emphasis: true },
        { text: "tudo.", appear_sec: 0.9 },
      ],
      startSec: 0,
    },
  },
  {
    id: "CornerStat",
    durationInFrames: 150,
    defaultProps: { value: "€28k", pre_label: "MRR", caption: "este mês", anchor: "top-right" },
  },
  {
    id: "LowerThirdStrip",
    durationInFrames: 75,
    defaultProps: { prefix: "A chave é", highlight: "consistência", suffix: "todos os dias" },
  },
  {
    id: "DashboardCard",
    durationInFrames: 150,
    defaultProps: {
      stats: [
        { label: "Tarefas", value: "847", trend: "+12" },
        { label: "Tempo poupado", value: "3h" },
        { label: "Erros", value: "0" },
      ],
      title: "AGENT OPS · LIVE",
    },
  },
  {
    id: "InlineChart",
    durationInFrames: 150,
    defaultProps: {
      data: [12, 18, 15, 28, 35, 42, 51],
      title: "Crescimento",
      labels: ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul"],
    },
  },
  {
    id: "BarOverlay",
    durationInFrames: 150,
    defaultProps: {
      bars: [
        { label: "Opção A", value: 72, appear_sec: 0.3 },
        { label: "Opção B", value: 45, appear_sec: 0.7 },
        { label: "Opção C", value: 28, appear_sec: 1.1 },
      ],
      title: "Comparação",
    },
  },
  {
    id: "CommandDeck",
    durationInFrames: 150,
    defaultProps: {
      tiles: [
        { glyph: "📧", label: "Email", appear_sec: 0.2 },
        { glyph: "📊", label: "Relatório", appear_sec: 0.5 },
        { glyph: "💬", label: "Slack", appear_sec: 0.8 },
        { glyph: "🗂️", label: "CRM", appear_sec: 1.1 },
      ],
      title: "SISTEMA AUTÓNOMO",
      brand: "CLAUDE",
    },
  },
  {
    id: "ClaudeCodeTerminal",
    durationInFrames: 150,
    defaultProps: {
      lines: [
        { type: "user", text: "claude 'cria uma landing page'", appear_sec: 0.3 },
        { type: "claude", text: "✓ Ficheiros criados: index.html, styles.css", appear_sec: 1.0 },
        { type: "system", text: "# 3 segundos depois", appear_sec: 1.6 },
      ],
      title: "claude code",
    },
  },
  {
    id: "LayerStack",
    durationInFrames: 150,
    defaultProps: {
      layers: [
        { label: "Dados", glyph: "🗄️" },
        { label: "Lógica", glyph: "⚙️" },
        { label: "AI", glyph: "🤖", accent: true },
        { label: "Interface", glyph: "📱" },
      ],
      title: "Stack tecnológico",
    },
  },
  {
    id: "SidePanel",
    durationInFrames: 150,
    defaultProps: {
      items: [
        { text: "Define o objetivo", glyph: "arrow", appear_sec: 0.3 },
        { text: "Cria o sistema", glyph: "arrow", appear_sec: 0.8 },
        { text: "Itera rapidamente", glyph: "arrow", appear_sec: 1.3 },
      ],
      title: "3 passos",
      anchor: "right",
    },
  },
  {
    id: "OrgDiagram",
    durationInFrames: 150,
    defaultProps: {
      parent_label: "CEO",
      nodes: [
        { label: "Marketing", appear_sec: 0.3 },
        { label: "Produto", appear_sec: 0.6 },
        { label: "Vendas", appear_sec: 0.9 },
      ],
      title: "Estrutura da empresa",
    },
  },
  {
    id: "AgentAvatarBurst",
    durationInFrames: 150,
    defaultProps: {
      items: [
        { label: "Agente Email", appear_sec: 0.2 },
        { label: "Agente CRM", appear_sec: 0.4 },
        { label: "Agente Reports", appear_sec: 0.6 },
        { label: "Agente Slack", appear_sec: 0.8 },
      ],
      title: "A tua frota de agentes",
    },
  },
  {
    id: "PortraitBurst",
    durationInFrames: 120,
    defaultProps: {
      items: [
        { image_path: "", label: "Cliente A", appear_sec: 0.2 },
        { image_path: "", label: "Cliente B", appear_sec: 0.5 },
      ],
      beat_start_sec: 0,
    },
  },
  {
    id: "ToolLogoBurst",
    durationInFrames: 120,
    defaultProps: {
      items: [
        { image_path: "/logos/claude.png", label: "Claude", appear_sec: 0.2 },
        { image_path: "/logos/openai.png", label: "OpenAI", appear_sec: 0.4 },
        { image_path: "/logos/notion.png", label: "Notion", appear_sec: 0.6 },
      ],
      beat_start_sec: 0,
    },
  },
  {
    id: "BulletBurst",
    durationInFrames: 120,
    defaultProps: {
      items: [
        { text: "Mais rápido", appear_sec: 0.2 },
        { text: "Mais barato", appear_sec: 0.5 },
        { text: "Sem erros", appear_sec: 0.8 },
      ],
      beat_start_sec: 0,
    },
  },
  {
    id: "CalendarMonths",
    durationInFrames: 105,
    defaultProps: { count: 9, title: "9 MESES", caption: "de consistência" },
  },
  {
    id: "RatioDots",
    durationInFrames: 105,
    defaultProps: { total: 100, marked: 73, polarity: "positive", caption: "73 em cada 100 fundadores usam AI" },
  },
  { id: "SubscribeButton", durationInFrames: 90, defaultProps: { vertical: 0.8 } },
  { id: "ColorGrade", durationInFrames: 90, defaultProps: {} },
  {
    id: "Captions",
    durationInFrames: 300,
    defaultProps: {
      lines: [
        {
          start_sec: 0,
          end_sec: 2.5,
          words: [
            { text: "Isto", start_sec: 0.1, end_sec: 0.4 },
            { text: "é", start_sec: 0.4, end_sec: 0.6 },
            { text: "um", start_sec: 0.6, end_sec: 0.8 },
            { text: "exemplo", start_sec: 0.8, end_sec: 1.4, accent: true },
          ],
        },
        {
          start_sec: 2.8,
          end_sec: 5.0,
          words: [
            { text: "de", start_sec: 2.9, end_sec: 3.1 },
            { text: "legendas", start_sec: 3.1, end_sec: 3.8, accent: true },
            { text: "sincronizadas", start_sec: 3.8, end_sec: 4.8 },
          ],
          emphasis: true,
        },
      ],
    },
  },
];

/** defaultProps por composition — base do merge no preview (paridade c/ render). */
export const COMPOSITION_DEFAULTS: Record<string, Record<string, unknown>> = Object.fromEntries(
  REGISTRATIONS.map((r) => [r.id, r.defaultProps]),
);

/** Duração de referência por composition (frames @30fps). */
export const COMPOSITION_DURATIONS: Record<string, number> = Object.fromEntries(
  REGISTRATIONS.map((r) => [r.id, r.durationInFrames]),
);

export const RemotionRoot: React.FC = () => (
  <>
    {REGISTRATIONS.map((reg) => {
      const component = WB[reg.id];
      if (!component) return null;
      return (
        <Composition
          key={reg.id}
          id={reg.id}
          component={component}
          {...FORMAT}
          durationInFrames={reg.durationInFrames}
          defaultProps={reg.defaultProps as never}
        />
      );
    })}
  </>
);
