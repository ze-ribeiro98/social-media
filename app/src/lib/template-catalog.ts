/**
 * Template catalog — single source of truth for all Remotion compositions.
 * Used by: Root.tsx (registration), /api/remotion/render (validation),
 * EditingSpec AI prompt (template selection), /video/manual (form UI).
 *
 * Two design systems:
 *  "app"   — Visual Systems A/B/C, Inter font, branded (existing 8 compositions)
 *  "skill" — Space Grotesk + lime/raisin, cinematic editorial (49 skill templates)
 */

export interface TemplateDuration {
  /** Minimum recommended duration in frames at 30fps */
  min: number;
  /** Maximum recommended duration in frames at 30fps */
  max: number;
  /** Sensible default */
  default: number;
}

export interface TemplateMeta {
  /** Remotion composition ID — must match Root.tsx exactly */
  id: string;
  /** Display name */
  name: string;
  /** What it does (one sentence) */
  description: string;
  /** When to use — decision tree bullets */
  useCases: string[];
  /** Prop name → type/description. Required props have no `?`. */
  propsSchema: Record<string, string>;
  /** True if the template is a partial overlay (doesn't fill the full frame) */
  partialOverlay: boolean;
  /** Frame count guidance at 30fps */
  duration: TemplateDuration;
  /** Design system */
  system: "app" | "skill";
}

// ── App compositions (Visual Systems A/B/C, Inter) ───────────────────────────

const APP_TEMPLATES: TemplateMeta[] = [
  {
    id: "KineticTitle",
    name: "Kinetic Title",
    description: "Animated title card with spring entrance, optional highlight word, Visual System A/B/C.",
    useCases: ["Section opener", "Brand intro", "Key statement takeover"],
    propsSchema: {
      text: "string — main title",
      subtitle: "string? — smaller line below",
      visualSystem: '"A"|"B"|"C"',
      springPreset: '"standard"|"softPop"|"heavySettle"',
      highlightWord: "string? — word rendered in accent color",
      showBackground: "boolean? — default true",
    },
    partialOverlay: false,
    duration: { min: 60, max: 120, default: 90 },
    system: "app",
  },
  {
    id: "StatCard",
    name: "Stat Card",
    description: "Single big metric with label and optional context line, Visual System A/B/C.",
    useCases: ["Single key number reveal", "KPI highlight"],
    propsSchema: {
      value: "string — hero metric e.g. '83%'",
      label: "string — metric label",
      context: "string? — supporting context",
      visualSystem: '"A"|"B"|"C"',
      showBackground: "boolean?",
    },
    partialOverlay: false,
    duration: { min: 60, max: 120, default: 90 },
    system: "app",
  },
  {
    id: "NotificationChip",
    name: "Notification Chip",
    description: "Pill-shaped notification that pops in, Visual System A/B/C.",
    useCases: ["App notification moment", "Alert overlay"],
    propsSchema: {
      icon: "string — emoji",
      text: "string — main text",
      subtext: "string? — secondary text",
      visualSystem: '"A"|"B"|"C"',
      glowColor: "string? — rgba glow",
      showBackground: "boolean?",
    },
    partialOverlay: true,
    duration: { min: 60, max: 90, default: 75 },
    system: "app",
  },
  {
    id: "ProgressBar",
    name: "Progress Bar",
    description: "Animated single progress bar with label and percentage, Visual System A/B/C.",
    useCases: ["Progress reveal", "Completion percentage"],
    propsSchema: {
      label: "string",
      percentage: "number — 0-100",
      animated: "boolean?",
      showGlow: "boolean?",
      visualSystem: '"A"|"B"|"C"',
      showBackground: "boolean?",
    },
    partialOverlay: false,
    duration: { min: 60, max: 120, default: 90 },
    system: "app",
  },
  {
    id: "SplitReveal",
    name: "Split Reveal (Text)",
    description: "Top/bottom text split reveal for before/after contrast statements, Visual System A/B/C.",
    useCases: ["Before/after text statement", "Two-sided contrast"],
    propsSchema: {
      topText: "string",
      bottomText: "string",
      delayBetweenHalves: "number? — frames",
      visualSystem: '"A"|"B"|"C"',
      showBackground: "boolean?",
    },
    partialOverlay: false,
    duration: { min: 60, max: 120, default: 90 },
    system: "app",
  },
  {
    id: "LowerThird",
    name: "Lower Third (Branded)",
    description: "Name + title chyron, Visual System A/B/C.",
    useCases: ["Speaker name tag", "Product/brand ID"],
    propsSchema: {
      name: "string",
      title: "string",
      visualSystem: '"A"|"B"|"C"',
      position: '"bottom-left"|"bottom-right"',
      showBackground: "boolean?",
    },
    partialOverlay: true,
    duration: { min: 60, max: 120, default: 90 },
    system: "app",
  },
  {
    id: "IconGrid",
    name: "Icon Grid",
    description: "2×2 or 2×3 grid of emoji icons with labels, Visual System A/B/C.",
    useCases: ["Feature list", "Benefits overview", "Tool list"],
    propsSchema: {
      items: "Array<{icon: string, label: string}>",
      columns: "2|3",
      visualSystem: '"A"|"B"|"C"',
      highlightIndex: "number?",
      showBackground: "boolean?",
    },
    partialOverlay: false,
    duration: { min: 60, max: 120, default: 90 },
    system: "app",
  },
  {
    id: "Blank",
    name: "Blank",
    description: "Empty transparent composition for custom use.",
    useCases: ["Placeholder", "Custom overlay base"],
    propsSchema: {},
    partialOverlay: true,
    duration: { min: 30, max: 300, default: 90 },
    system: "app",
  },
];

// ── Skill templates (Space Grotesk + lime/raisin, editorial cinematic) ────────

const SKILL_TEMPLATES: TemplateMeta[] = [
  {
    id: "HookTitle",
    name: "Hook Title",
    description: "Premium cold-open text treatment: kicker + lime rule + huge hero line. Designed to survive the 0.5s scroll-decision window.",
    useCases: ["First frame of the video", "Strong hook statement", "Brand-name drop with logo"],
    propsSchema: {
      kicker: "string — small uppercase eyebrow",
      title: "string — hero line, supports {script} spans and \\n",
      vertical: "number? — 0..1, default 0.66",
      align: '"center"|"left"|"flank"',
      logo_path: "string? — static file path",
      logo_paths: "string[]? — multiple logos",
      left_text: "string? — flank mode only",
      right_text: "string? — flank mode only",
    },
    partialOverlay: true,
    duration: { min: 60, max: 150, default: 90 },
    system: "skill",
  },
  {
    id: "WordPop",
    name: "Word Pop",
    description: "Bold keywords pop in mid-video synced to when the speaker says them. No card — just type over the speaker.",
    useCases: ["Keyword emphasis during speech", "Sequential word reveals", "Mixed block+script typography"],
    propsSchema: {
      items: "Array<{text: string, appear_sec: number, accent?: boolean}>",
      beat_start_sec: "number — absolute source video seconds",
      size: "number? — font scale, default 0.115",
      vertical: "number? — 0..1, default 0.72",
    },
    partialOverlay: true,
    duration: { min: 90, max: 240, default: 150 },
    system: "skill",
  },
  {
    id: "TitleCard",
    name: "Title Card",
    description: "Section/chapter opener with big lime number + bold uppercase title on dark grid.",
    useCases: ["Chapter opener", "Hook line like '5 things' / '3 lessons'", "Numbered section divider"],
    propsSchema: {
      title: "string — bold uppercase",
      number: "string? — big lime token e.g. '5', '01'",
      subtitle: "string? — second line",
    },
    partialOverlay: false,
    duration: { min: 75, max: 120, default: 90 },
    system: "skill",
  },
  {
    id: "Callout",
    name: "Callout",
    description: "Statement with one phrase in a lime block — the punchline beat.",
    useCases: ["Remember-this-line moment", "Key insight reveal", "Punchline of the section"],
    propsSchema: {
      prefix: "string — white text before highlight",
      highlight: "string — lime block phrase",
      suffix: "string? — white text after",
      overlay: "boolean? — partial overlay mode, speaker stays visible",
    },
    partialOverlay: false,
    duration: { min: 75, max: 120, default: 90 },
    system: "skill",
  },
  {
    id: "StatPunch",
    name: "Stat Punch",
    description: "One huge static number, center-anchored, for mid-sentence landing words.",
    useCases: ["Single number lands mid-sentence", "Quick metric reveal"],
    propsSchema: {
      value: "string — hero e.g. '73%', '$40K/mo'",
      caption: "string — supporting line",
      preLabel: "string? — small label above",
    },
    partialOverlay: false,
    duration: { min: 45, max: 75, default: 60 },
    system: "skill",
  },
  {
    id: "MetricReveal",
    name: "Metric Reveal",
    description: "Animated count-up 0 → target with prefix/suffix chips. More visceral than StatPunch.",
    useCases: ["Growth/revenue reveal where the count-up matters", "Retention shifts", "MRR/subscriber milestones"],
    propsSchema: {
      target: "number — final value",
      caption: "string — supporting line",
      pre_label: "string? — above e.g. 'MRR'",
      prefix: "string? — e.g. '$'",
      suffix: "string? — e.g. 'k', '%'",
      duration_sec: "number? — roll duration, default 1.2",
      decimals: "number? — decimal places, default 0",
    },
    partialOverlay: false,
    duration: { min: 90, max: 120, default: 105 },
    system: "skill",
  },
  {
    id: "QuotePull",
    name: "Quote Pull",
    description: "Typewriter quote with lime glyph + attribution. The receipt beat.",
    useCases: ["Reading a tweet/comment verbatim", "Customer quote", "External validation"],
    propsSchema: {
      text: "string — quoted text, \\n for breaks",
      attribution: "string? — e.g. '@user' or 'Sarah, founder'",
      charsPerSecond: "number? — typewriter speed, default 32",
    },
    partialOverlay: false,
    duration: { min: 90, max: 150, default: 120 },
    system: "skill",
  },
  {
    id: "VsSplit",
    name: "Vs Split",
    description: "Top/bottom contrast with light vs blue grid. Two-sided argument in one shot.",
    useCases: ["Old vs new", "Before/after", "Two-option argument"],
    propsSchema: {
      topLabel: "string — top side heading",
      topItems: "string[] — bullet points",
      bottomLabel: "string — bottom side heading",
      bottomItems: "string[] — bullet points",
      winner: '"top"|"bottom" — gets lime accent, default bottom',
    },
    partialOverlay: false,
    duration: { min: 90, max: 150, default: 120 },
    system: "skill",
  },
  {
    id: "KeywordChips",
    name: "Keyword Chips",
    description: "Pill-shaped tags pop in as the speaker name-drops tools or terms.",
    useCases: ["Tool/framework name-drops", "Jargon vocabulary burst", "4-8 short tokens"],
    propsSchema: {
      chips: "Array<{label: string, appear_sec?: number, active?: boolean}>",
      title: "string? — optional header",
    },
    partialOverlay: false,
    duration: { min: 75, max: 120, default: 90 },
    system: "skill",
  },
  {
    id: "ProgressSteps",
    name: "Progress Steps",
    description: "Vertical numbered chain that fills with lime as the speaker walks through steps.",
    useCases: ["3-5 named steps with per-step timing", "Pipeline recap", "Glanceable process"],
    propsSchema: {
      steps: "Array<{label: string, appear_sec?: number, active_sec?: number}>",
      title: "string?",
    },
    partialOverlay: false,
    duration: { min: 90, max: 150, default: 120 },
    system: "skill",
  },
  {
    id: "ChapterBar",
    name: "Chapter Bar",
    description: "Persistent editorial chapter marker pinned bottom-third. NOT a name chyron.",
    useCases: ["What-part-is-this tag while speaker talks", "Chapter context overlay"],
    propsSchema: {
      number: "string — '01', '02'",
      title: "string — chapter title",
    },
    partialOverlay: true,
    duration: { min: 180, max: 300, default: 210 },
    system: "skill",
  },
  {
    id: "VerticalTimeline",
    name: "Vertical Timeline",
    description: "Rail draws downward; dots pop from it at the spoken moment. Steps with heading + description.",
    useCases: ["3-5 sequential steps with descriptions", "Process/methodology/framework walk-through"],
    propsSchema: {
      items: "Array<{heading: string, description?: string, appear_sec?: number}>",
      title: "string?",
      beat_start_sec: "number? — absolute seconds",
    },
    partialOverlay: false,
    duration: { min: 180, max: 300, default: 210 },
    system: "skill",
  },
  {
    id: "HorizontalTimeline",
    name: "Horizontal Timeline",
    description: "Static N-card strip for 'what you'll learn' / chapter previews. Cards stay locked — no pan.",
    useCases: ["What you'll learn list", "Chapter preview", "3-5 parallel concepts"],
    propsSchema: {
      steps: "Array<{number: string, heading: string, description?: string, appear_sec?: number}>",
      title: "string?",
    },
    partialOverlay: false,
    duration: { min: 135, max: 180, default: 150 },
    system: "skill",
  },
  {
    id: "StatGrid",
    name: "Stat Grid",
    description: "1-6 mini-stat cards in auto-layout. Each pops at its own appear_sec.",
    useCases: ["Multiple numbers in sequence", "Dashboard/KPI roundup", "Rattling off stats"],
    propsSchema: {
      stats: "Array<{value: string, label: string, delta?: string, appear_sec?: number}>",
      title: "string?",
    },
    partialOverlay: false,
    duration: { min: 105, max: 150, default: 135 },
    system: "skill",
  },
  {
    id: "FlowDiagram",
    name: "Flow Diagram",
    description: "Horizontal pipeline of 2-5 nodes connected by arrows. Sequential workflow.",
    useCases: ["Trigger → fetch → process → output", "Sequential pipeline", "Workflow stages"],
    propsSchema: {
      nodes: "Array<{label: string, glyph?: string, description?: string, highlight?: boolean, appear_sec?: number}>",
      title: "string?",
    },
    partialOverlay: false,
    duration: { min: 135, max: 180, default: 150 },
    system: "skill",
  },
  {
    id: "NetworkDiagram",
    name: "Network Diagram",
    description: "Circular nodes with animated edges. For topology/relationships, not sequences.",
    useCases: ["Agent maps", "System architecture", "Decision branches", "Data flowing between systems"],
    propsSchema: {
      nodes: "Array<{id: string, label: string, glyph?: string, highlight?: boolean, x?: number, y?: number}>",
      edges: "Array<{from: string, to: string, label?: string, flowing?: boolean}>",
      title: "string?",
    },
    partialOverlay: false,
    duration: { min: 165, max: 240, default: 180 },
    system: "skill",
  },
  {
    id: "NetworkSpread",
    name: "Network Spread",
    description: "Hub-and-spoke web with token flow animation (in/out/none).",
    useCases: ["Your business at center", "Hub selling to/serving multiple groups", "Distribution network"],
    propsSchema: {
      centerLabel: "string — hub label",
      nodes: "Array<{label: string, glyph?: string, appear_sec?: number}>",
      title: "string?",
      centerGlyph: "string?",
      flow: '"in"|"out"|"none"',
      flowGlyph: "string? — default '$'",
    },
    partialOverlay: false,
    duration: { min: 150, max: 240, default: 180 },
    system: "skill",
  },
  {
    id: "BulletedList",
    name: "Bulleted List",
    description: "Vertical list with semantic glyph chips (check/x/dot/arrow/warn). Items reveal in sequence.",
    useCases: ["Yes/no checklist", "Requirements list", "Pros/cons single-column", "Step confirmation"],
    propsSchema: {
      items: 'Array<{text: string, glyph?: "check"|"x"|"dot"|"arrow"|"warn", appear_sec?: number}>',
      title: "string?",
    },
    partialOverlay: false,
    duration: { min: 105, max: 150, default: 135 },
    system: "skill",
  },
  {
    id: "ComparisonGrid",
    name: "Comparison Grid",
    description: "2-4 column × 2-6 row feature matrix. Boolean (✓/✗) or string cells.",
    useCases: ["Comparing 3+ options on same features", "Feature matrix", "Tool comparison"],
    propsSchema: {
      columns: "Array<{label: string, winner?: boolean}>",
      rows: "Array<{feature: string, cells: Array<boolean|string>}>",
      title: "string?",
    },
    partialOverlay: false,
    duration: { min: 150, max: 210, default: 180 },
    system: "skill",
  },
  {
    id: "BarChart",
    name: "Bar Chart",
    description: "Animated bars that grow from 0. Value labels tick up in sync.",
    useCases: ["Revenue/growth comparisons", "Rankings", "Before/after metrics where size must be felt"],
    propsSchema: {
      bars: "Array<{label: string, value: number, highlight?: boolean, appear_sec?: number}>",
      title: "string?",
      orientation: '"horizontal"|"vertical"',
      max: "number?",
    },
    partialOverlay: false,
    duration: { min: 135, max: 195, default: 165 },
    system: "skill",
  },
  {
    id: "NotificationToast",
    name: "Notification Toast",
    description: "iOS/macOS push notification slides in from top. Speaker stays visible behind it.",
    useCases: ["'I got a Slack saying X'", "Inbound message quote", "App notification beat"],
    propsSchema: {
      app_name: "string — e.g. 'Slack'",
      title: "string — bold notification title",
      body: "string — 1-2 lines",
      app_icon: "string? — image path",
      time: "string? — default 'now'",
      anchor: '"top-right"|"top-center"',
    },
    partialOverlay: true,
    duration: { min: 75, max: 105, default: 90 },
    system: "skill",
  },
  {
    id: "ChatMessage",
    name: "Chat Message",
    description: "iMessage-style speech bubbles. User right (raisin), agent left (lime), other left (steel).",
    useCases: ["'I asked Claude X and it said Y'", "Agent dialogue", "Customer conversation"],
    propsSchema: {
      messages: 'Array<{role: "user"|"agent"|"other", text: string, name?: string, appear_sec?: number}>',
    },
    partialOverlay: false,
    duration: { min: 120, max: 180, default: 150 },
    system: "skill",
  },
  {
    id: "TickerFeed",
    name: "Ticker Feed",
    description: "Live activity ticker — newest item at top, older items slide down, 5 visible slots.",
    useCases: ["Automation event log", "Build-step progress", "Transaction feed", "'My routine just did…'"],
    propsSchema: {
      items: "Array<{label?: string, body: string, glyph?: string, timestamp?: string, appear_sec?: number}>",
      title: "string?",
    },
    partialOverlay: false,
    duration: { min: 150, max: 240, default: 180 },
    system: "skill",
  },
  {
    id: "CinematicTitle",
    name: "Cinematic Title",
    description: "Chapter divider for longform: curtain wipe → chapter number slams in → title → subtitle.",
    useCases: ["Major section divider in 5+ min video", "Chapter transition (use sparingly, max 4/video)"],
    propsSchema: {
      chapter: "string — e.g. '01', 'PART III'",
      title: "string — chapter title",
      subtitle: "string? — smaller line",
      kicker: "string? — small word above chapter number",
    },
    partialOverlay: false,
    duration: { min: 90, max: 135, default: 105 },
    system: "skill",
  },
  {
    id: "ConceptBuild",
    name: "Concept Build",
    description: "Free-form VO-synced canvas: elements (box/chip/tile/frame/note) at arbitrary positions + connectors. Mental model assembles with narration.",
    useCases: ["Structure/composition/metaphor that flow diagrams can't express", "Architecture build-up"],
    propsSchema: {
      elements: "Array<{id: string, variant: 'box'|'chip'|'tile'|'frame'|'note', label: string, x: number, y: number, appear_sec: number, glyph?: string, highlight?: boolean}>",
      connectors: "Array<{from: string, to: string, label?: string}>?",
      startSec: "number — beat start absolute seconds",
      title: "string?",
    },
    partialOverlay: false,
    duration: { min: 135, max: 240, default: 180 },
    system: "skill",
  },
  {
    id: "Orbit3D",
    name: "Orbit 3D",
    description: "REAL 3D (three.js): geometric core with satellites orbiting + slow camera rotation, brand colors, optional 2D title. Genuine depth — impossible to fake in a video editor.",
    useCases: ["Product/technology/system hero moment", "'An entire ecosystem' / network of parts", "Premium sophistication beat that flat cards can't deliver"],
    propsSchema: {
      title: "string? — 2D headline over the 3D object",
      satellites: "number? — orbiting nodes 3-8 (default 5)",
      core: "'icosahedron'|'sphere'|'torus'|'box' — core geometry (default icosahedron)",
    },
    partialOverlay: true,
    duration: { min: 120, max: 240, default: 150 },
    system: "skill",
  },
  {
    id: "DrawDiagram",
    name: "Draw Diagram",
    description: "Diagram whose CONNECTORS draw themselves (animated SVG paths via evolvePath) while nodes spring in. Far more alive than fade-in diagrams. Transparent overlay.",
    useCases: ["Flows / architectures / how parts connect", "Cause→effect chains", "Any 'X links to Y links to Z' relationship the host narrates"],
    propsSchema: {
      title: "string?",
      nodes: "Array<{label: string, x: number, y: number, highlight?: boolean}> — x/y are 0-1 relative positions",
      edges: "Array<{from: number, to: number}> — indices into nodes",
    },
    partialOverlay: true,
    duration: { min: 120, max: 240, default: 180 },
    system: "skill",
  },
  {
    id: "SequenceReveal",
    name: "Sequence Reveal",
    description: "Multi-step statements that succeed each other with REAL transitions (TransitionSeries slide/fade/wipe) instead of appearing at once. Choreographed pacing.",
    useCases: ["Enumerated steps that should land one at a time", "Phased reveal of an idea", "Micro-story / build-up across 2-6 beats"],
    propsSchema: {
      steps: "Array<{kicker?: string, text: string, highlight?: boolean}> (2-6)",
      transition: "'slide'|'fade'|'wipe' — default slide",
    },
    partialOverlay: false,
    duration: { min: 120, max: 300, default: 180 },
    system: "skill",
  },
  {
    id: "SplitRevealWipe",
    name: "Split Reveal Wipe",
    description: "Cinematic before/after image wipe with glowing lime divider. Visual proof of a change.",
    useCases: ["Before/after dashboard screenshots", "Messy → clean inbox", "Old UI → new UI"],
    propsSchema: {
      before_image: "string — staticFile path to before image",
      after_image: "string — staticFile path to after image",
      before_label: "string? — default 'BEFORE'",
      after_label: "string? — default 'AFTER'",
      wipe_start_sec: "number? — default 0.6",
      wipe_duration_sec: "number? — default 1.2",
    },
    partialOverlay: false,
    duration: { min: 90, max: 150, default: 120 },
    system: "skill",
  },
  {
    id: "AnnotatedScreenshot",
    name: "Annotated Screenshot",
    description: "Screenshot with lime corner-brackets around highlights + optional zoom toward them.",
    useCases: ["Pointing at tiny UI element", "'Look at THIS button'", "Drawing eye to specific region"],
    propsSchema: {
      image_path: "string — screenshot path",
      highlights: "Array<{x: number, y: number, w: number, h: number, label?: string, appear_sec?: number}>",
      zoom_to_highlights: "boolean? — default false",
    },
    partialOverlay: false,
    duration: { min: 150, max: 240, default: 180 },
    system: "skill",
  },
  {
    id: "AIImageOnGrid",
    name: "AI Image on Grid",
    description: "AI-generated subject over brand grid background edge-to-edge with settle zoom.",
    useCases: ["Conceptual AI illustration", "Database/key/chart concept visual"],
    propsSchema: {
      src: "string — http URL or staticFile path",
      caption: "string? — bottom-third caption",
    },
    partialOverlay: false,
    duration: { min: 75, max: 120, default: 90 },
    system: "skill",
  },
  {
    id: "ImageCard",
    name: "Image Card",
    description: "Image with spring entrance + lime caption strip. Raisin border card.",
    useCases: ["Screenshot card", "Product image with caption"],
    propsSchema: {
      src: "string — image path",
      caption: "string? — bottom strip",
    },
    partialOverlay: false,
    duration: { min: 75, max: 120, default: 90 },
    system: "skill",
  },
  {
    id: "HeadlineCard",
    name: "Headline Card",
    description: "Editorial newspaper-style headline: small masthead + big headline + optional dek.",
    useCases: ["News headline moment", "Research finding", "Fact citation"],
    propsSchema: {
      source: "string — lime masthead e.g. 'THE GLP-1 BOOM'",
      headline: "string — big headline, supports {lime span}",
      dek: "string? — muted sub-line",
    },
    partialOverlay: false,
    duration: { min: 75, max: 120, default: 90 },
    system: "skill",
  },
  {
    id: "KineticStatement",
    name: "Kinetic Statement",
    description: "VO-synced word-by-word kinetic typography with motion-blur settle and living hold.",
    useCases: ["Word-by-word emphasis synced to speech", "Powerful statement build"],
    propsSchema: {
      words: "Array<{text: string, appear_sec: number, emphasis?: boolean}>",
      startSec: "number — beat start absolute seconds",
      overlay: "boolean? — partial overlay mode",
    },
    partialOverlay: false,
    duration: { min: 120, max: 240, default: 150 },
    system: "skill",
  },
  {
    id: "CornerStat",
    name: "Corner Stat",
    description: "Single big-number HUD anchored to a frame corner. Speaker fully visible.",
    useCases: ["Persistent metric while speaker talks", "HUD number display"],
    propsSchema: {
      value: "string — e.g. '$28k', '97%'",
      pre_label: "string? — uppercase label above",
      caption: "string? — small caption below",
      delta: "string? — e.g. '+3', '↑12%'",
      anchor: '"top-right"|"top-left"|"bottom-right"|"bottom-left"',
    },
    partialOverlay: true,
    duration: { min: 90, max: 240, default: 150 },
    system: "skill",
  },
  {
    id: "LowerThirdStrip",
    name: "Lower Third Strip",
    description: "Bottom-band callout strip: wipes in, holds lime highlight word, wipes out. Speaker visible above.",
    useCases: ["Quick punctuation between full takeovers", "One-phrase accent while speaker talks"],
    propsSchema: {
      highlight: "string — lime block phrase",
      prefix: "string? — white text before",
      suffix: "string? — white text after",
      kicker: "string? — small label above",
    },
    partialOverlay: true,
    duration: { min: 60, max: 90, default: 75 },
    system: "skill",
  },
  {
    id: "DashboardCard",
    name: "Dashboard Card",
    description: "Terminal-style HUD card with 1-6 stat tiles and optional sparkline. Speaker visible.",
    useCases: ["Live operations dashboard", "Agent ops monitor", "Multi-metric HUD"],
    propsSchema: {
      stats: "Array<{label: string, value: string, delta?: string, appear_sec?: number}>",
      title: "string? — default 'AGENT OPS · LIVE'",
      sparkline: "number[]? — chart data",
      vertical: "number? — 0..1",
    },
    partialOverlay: true,
    duration: { min: 120, max: 210, default: 150 },
    system: "skill",
  },
  {
    id: "InlineChart",
    name: "Inline Chart",
    description: "Small line chart that draws itself over the speaker. Good for trend visualization.",
    useCases: ["Trend line", "Growth chart", "Data series over time"],
    propsSchema: {
      data: "number[] — values to plot",
      title: "string?",
      labels: "string[]? — x-axis labels",
      vertical: "number? — 0..1",
      draw_duration: "number? — seconds, default 1.2",
    },
    partialOverlay: true,
    duration: { min: 120, max: 180, default: 150 },
    system: "skill",
  },
  {
    id: "BarOverlay",
    name: "Bar Overlay",
    description: "Horizontal bar rows that grow over the speaker. Partial overlay, speaker stays visible.",
    useCases: ["Comparison bars while speaker talks", "Progress bars mid-speech"],
    propsSchema: {
      bars: "Array<{label: string, value: number, max?: number, appear_sec?: number}>",
      title: "string?",
      vertical: "number? — 0..1",
      beat_start_sec: "number?",
    },
    partialOverlay: true,
    duration: { min: 120, max: 180, default: 150 },
    system: "skill",
  },
  {
    id: "CommandDeck",
    name: "Command Deck",
    description: "Terminal/IDE-style command panel with tiles. 'Runs your entire business' aesthetic.",
    useCases: ["AI agent command overview", "Automation capabilities panel"],
    propsSchema: {
      tiles: "Array<{glyph?: string, label: string, value?: string, appear_sec?: number}>",
      title: "string?",
      brand: "string? — default 'CLAUDE'",
    },
    partialOverlay: false,
    duration: { min: 120, max: 180, default: 150 },
    system: "skill",
  },
  {
    id: "ClaudeCodeTerminal",
    name: "Claude Code Terminal",
    description: "Monospace terminal-style overlay with prompt lines appearing sequentially.",
    useCases: ["Claude Code session", "CLI output", "Code execution steps"],
    propsSchema: {
      lines: "Array<{kind: 'prompt'|'output'|'comment', text: string, appear_sec?: number}>",
      title: "string? — default 'claude code'",
      vertical: "number? — 0..1",
    },
    partialOverlay: true,
    duration: { min: 120, max: 210, default: 150 },
    system: "skill",
  },
  {
    id: "LayerStack",
    name: "Layer Stack",
    description: "Architecture stack with foundation-first reveal. 'Under the hood' visual.",
    useCases: ["Tech stack layers", "Architecture reveal", "Foundation → application build-up"],
    propsSchema: {
      layers: "Array<{label: string, description?: string, glyph?: string, highlight?: boolean, appear_sec?: number}>",
      title: "string?",
    },
    partialOverlay: false,
    duration: { min: 135, max: 180, default: 150 },
    system: "skill",
  },
  {
    id: "SidePanel",
    name: "Side Panel",
    description: "Vertical list panel anchored left or right over the speaker. 2-5 items.",
    useCases: ["Sidebar enumeration while speaker talks", "Right/left panel with items"],
    propsSchema: {
      items: 'Array<{text: string, glyph?: "dot"|"check"|"arrow"|"number", appear_sec?: number}>',
      title: "string?",
      kicker: "string?",
      anchor: '"right"|"left"',
    },
    partialOverlay: true,
    duration: { min: 120, max: 210, default: 150 },
    system: "skill",
  },
  {
    id: "OrgDiagram",
    name: "Org Diagram",
    description: "Org chart with parent node and child rows. For reporting structures or category maps.",
    useCases: ["Team structure", "Agent hierarchy", "Product category tree"],
    propsSchema: {
      nodes: "Array<{label: string, glyph?: string, color?: string, appear_sec?: number}>",
      parent_label: "string? — top node",
      title: "string?",
    },
    partialOverlay: false,
    duration: { min: 120, max: 180, default: 150 },
    system: "skill",
  },
  {
    id: "AgentAvatarBurst",
    name: "Agent Avatar Burst",
    description: "Up to 12 agent avatar tiles scattered across the frame. For 'look how many agents' beats.",
    useCases: ["Multi-agent fleet visualization", "Team roster burst"],
    propsSchema: {
      items: "Array<{label: string, glyph?: string, color?: string, appear_sec?: number}>",
      title: "string?",
    },
    partialOverlay: false,
    duration: { min: 120, max: 180, default: 150 },
    system: "skill",
  },
  {
    id: "PortraitBurst",
    name: "Portrait Burst",
    description: "Up to 4 portrait photos scattered across the frame with slight rotations.",
    useCases: ["Customer photos burst", "Team faces", "Before/after portrait"],
    propsSchema: {
      items: "Array<{src: string, label?: string, appear_sec?: number}>",
      beat_start_sec: "number?",
    },
    partialOverlay: false,
    duration: { min: 90, max: 150, default: 120 },
    system: "skill",
  },
  {
    id: "ToolLogoBurst",
    name: "Tool Logo Burst",
    description: "Up to 8 tool/brand logos scattered across the frame. For 'it connects to all these tools'.",
    useCases: ["Integration/tool ecosystem burst", "Tech stack logo display"],
    propsSchema: {
      items: "Array<{src: string, label?: string, appear_sec?: number}>",
      beat_start_sec: "number?",
    },
    partialOverlay: false,
    duration: { min: 90, max: 150, default: 120 },
    system: "skill",
  },
  {
    id: "BulletBurst",
    name: "Bullet Burst",
    description: "3-4 short bullet lines scattered at different angles and positions over the speaker.",
    useCases: ["Energetic multi-point burst", "Quick takeaways overlay"],
    propsSchema: {
      items: "Array<{text: string, appear_sec?: number}>",
      beat_start_sec: "number?",
    },
    partialOverlay: true,
    duration: { min: 90, max: 150, default: 120 },
    system: "skill",
  },
  {
    id: "CalendarMonths",
    name: "Calendar Months",
    description: "Trailing N months shown as mini calendar tiles with hero line. For 'time elapsed' beats.",
    useCases: ["'9 months later'", "Consistency streak", "Timeline since launch"],
    propsSchema: {
      count: "number? — trailing months, default 9",
      title: "string? — default '{count} MONTHS'",
      caption: "string?",
    },
    partialOverlay: false,
    duration: { min: 90, max: 135, default: 105 },
    system: "skill",
  },
  {
    id: "RatioDots",
    name: "Ratio Dots",
    description: "Dot grid where X of total dots flip state. For 'X out of Y' ratios.",
    useCases: ["'73 out of 100 founders'", "Survey results visualization", "Ratio/proportion beats"],
    propsSchema: {
      total: "number — total dots",
      marked: "number — dots that flip",
      polarity: '"negative"|"positive"',
      caption: "string? — above the grid",
      vertical: "number? — 0..1",
    },
    partialOverlay: false,
    duration: { min: 90, max: 135, default: 105 },
    system: "skill",
  },
  {
    id: "SubscribeButton",
    name: "Subscribe Button",
    description: "Animated CTA subscribe button pop-in for the end of video.",
    useCases: ["End-of-video CTA", "Subscribe prompt"],
    propsSchema: {
      vertical: "number? — 0..1, default 0.80",
    },
    partialOverlay: true,
    duration: { min: 60, max: 120, default: 90 },
    system: "skill",
  },
  {
    id: "ColorGrade",
    name: "Color Grade",
    description: "Cinematic color grade overlay: warm/cool duotone + vignette. Apply over footage.",
    useCases: ["Final color grade layer over talking head", "Cinematic look"],
    propsSchema: {},
    partialOverlay: true,
    duration: { min: 30, max: 300, default: 90 },
    system: "skill",
  },
  {
    id: "Captions",
    name: "Captions",
    description: "Word-level caption track driven by transcript. Default mode: lower-third white captions with live lime highlight. Emphasis mode: cinematic pop to center with underline or block accent.",
    useCases: ["Full caption track synced to speech", "Emphasis caption moments (1-3 per video)", "Teleprompter-follow word highlight"],
    propsSchema: {
      lines: "Array<{start_sec: number, end_sec: number, words: Array<{text: string, start_sec: number, end_sec: number, accent?: boolean}>, emphasis?: boolean, style?: 'underline'|'block'}>",
    },
    partialOverlay: true,
    duration: { min: 30, max: 1800, default: 300 },
    system: "skill",
  },
];

export const TEMPLATE_CATALOG: TemplateMeta[] = [...APP_TEMPLATES, ...SKILL_TEMPLATES];

export const TEMPLATE_MAP: Record<string, TemplateMeta> = Object.fromEntries(
  TEMPLATE_CATALOG.map((t) => [t.id, t]),
);

/** IDs of all valid composition IDs — used in render API validation */
export const VALID_COMPOSITION_IDS = new Set(TEMPLATE_CATALOG.map((t) => t.id));

// Props comuns aceites em qualquer template (sistema visual / animação / fundo).
const COMMON_PROP_KEYS = new Set(["visualSystem", "springPreset", "showBackground"]);

/** Chaves de props válidas de um template (propsSchema + comuns). */
export function validInputPropKeys(compositionId: string): Set<string> {
  const meta = TEMPLATE_MAP[compositionId];
  const keys = meta ? Object.keys(meta.propsSchema).map((k) => k.replace(/\?$/, "")) : [];
  return new Set([...keys, ...COMMON_PROP_KEYS]);
}

/**
 * Valida inputProps gerados contra o schema do template. Deteta o drift de
 * chaves (ex.: a IA pôr `bullets` em vez de `items`) que faz o componente
 * renderizar vazio. Required = chaves do propsSchema SEM `?`.
 */
export function validateInputProps(
  compositionId: string,
  props: Record<string, unknown>,
): { ok: boolean; unknownKeys: string[]; missingRequired: string[] } {
  const meta = TEMPLATE_MAP[compositionId];
  if (!meta) return { ok: false, unknownKeys: Object.keys(props), missingRequired: [] };
  const valid = validInputPropKeys(compositionId);
  const required = Object.entries(meta.propsSchema)
    .filter(([k, v]) => !k.endsWith("?") && !/\?$/.test((v.split(/\s/)[0] ?? "")) && !/(^|\b)optional/i.test(v))
    .map(([k]) => k);
  const unknownKeys = Object.keys(props).filter((k) => !valid.has(k));
  const missingRequired = required.filter((k) => !(k in props));
  return { ok: unknownKeys.length === 0 && missingRequired.length === 0, unknownKeys, missingRequired };
}

/** Descrição legível das chaves+tipos válidos, para reparação por IA. */
export function describePropsSchema(compositionId: string): string {
  const meta = TEMPLATE_MAP[compositionId];
  if (!meta) return "";
  return Object.entries(meta.propsSchema).map(([k, v]) => `  ${k}: ${v}`).join("\n");
}

/** Skill templates only — used in AI prompts for EditingSpec generation */
export const SKILL_TEMPLATE_CATALOG = TEMPLATE_CATALOG.filter((t) => t.system === "skill");

/** Partial overlay templates — useful as Secção B visual overlays */
export const OVERLAY_TEMPLATES = TEMPLATE_CATALOG.filter((t) => t.partialOverlay);

/**
 * Compact string for AI prompts (EditingSpec generation).
 * Lists id + description + useCases for each skill template.
 */
export function buildTemplateCatalogContext(): string {
  return SKILL_TEMPLATE_CATALOG.map((t) =>
    `- **${t.id}** (${t.duration.default / 30}s default): ${t.description}\n  Use when: ${t.useCases.slice(0, 2).join("; ")}`,
  ).join("\n");
}

// ── Secção B: só animações visuais de valor ──────────────────────────────────
// A Secção B (EditingSpec) deixa de gerar blocos de texto/legendas/títulos —
// o José cria isso trivialmente na edição. Foco exclusivo em animações visuais
// complexas e demoradas (diagramas, setas, gráficos, bullets animados, fundos).

/**
 * Templates excluídos da Secção B — blocos de texto, legendas, títulos e
 * rótulos que são triviais de fazer no CapCut/DaVinci. Mantidos no catálogo
 * para /video/manual e para renderizar briefs antigos, mas nunca sugeridos
 * na nova geração da Secção B.
 */
export const EDITING_EXCLUDED_TEMPLATE_IDS: Set<string> = new Set([
  "Captions",
  "HookTitle",
  "TitleCard",
  "CinematicTitle",
  "HeadlineCard",
  "KineticTitle",
  "KineticStatement",
  "WordPop",
  "QuotePull",
  "Callout",
  "LowerThird",
  "LowerThirdStrip",
  "ChapterBar",
  "KeywordChips",
  "SubscribeButton",
  "SplitReveal",
]);

/**
 * Animações visuais de valor para a Secção B, agrupadas por propósito para
 * inspirar uma escolha criativa. Fonte de verdade da classificação MANTER.
 */
// SÓ visuais difíceis de replicar num editor de vídeo. Texto a aparecer
// (bullets, chips, word-pop, callouts, números isolados) e cards de imagem
// simples saem — o José faz isso melhor na edição.
export const EDITING_VISUAL_GROUPS: Array<{ label: string; ids: string[] }> = [
  {
    label: "3D REAL (three.js) — profundidade impossível num editor",
    ids: ["Orbit3D"],
  },
  {
    label: "DIAGRAMAS QUE SE DESENHAM E ESQUEMÁTICOS",
    ids: ["DrawDiagram", "FlowDiagram", "NetworkDiagram", "NetworkSpread", "ConceptBuild", "LayerStack", "OrgDiagram", "ProgressSteps"],
  },
  {
    label: "SEQUÊNCIAS COREOGRAFADAS (transições reais)",
    ids: ["SequenceReveal"],
  },
  {
    label: "GRÁFICOS / DATA-VIZ",
    ids: ["BarChart", "BarOverlay", "InlineChart"],
  },
  {
    label: "TIMELINES ESTRUTURAIS",
    ids: ["VerticalTimeline", "HorizontalTimeline"],
  },
  {
    label: "MOCKUPS DE UI/DISPOSITIVOS",
    ids: ["NotificationToast", "ChatMessage", "DashboardCard", "CommandDeck", "ClaudeCodeTerminal", "TickerFeed"],
  },
  {
    label: "BURSTS DE AVATARS",
    ids: ["AgentAvatarBurst"],
  },
  {
    label: "TABELA DE COMPARAÇÃO",
    ids: ["ComparisonGrid"],
  },
];

/** Conjunto dos templates permitidos na Secção B (derivado dos grupos). */
export const EDITING_ALLOWED_TEMPLATE_IDS: Set<string> = new Set(
  EDITING_VISUAL_GROUPS.flatMap((g) => g.ids),
);

/**
 * Catálogo para a geração da Secção B — APENAS animações visuais de valor,
 * agrupadas por propósito. Exclui blocos de texto/legendas/títulos.
 * Usado por /api/production/editing-spec e /api/production/refine.
 */
export function buildEditingTemplateCatalogContext(): string {
  const blocks = EDITING_VISUAL_GROUPS.map(({ label, ids }) => {
    const items = ids
      .map((id) => TEMPLATE_MAP[id])
      .filter((t): t is TemplateMeta => Boolean(t))
      .map(
        (t) =>
          `- **${t.id}** (${t.duration.default / 30}s default): ${t.description}\n  Use when: ${t.useCases.slice(0, 2).join("; ")}`,
      )
      .join("\n");
    return `## ${label}\n${items}`;
  });
  return blocks.join("\n\n");
}
