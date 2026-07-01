export interface BrandProfile {
  name: string;
  /** Identidade, Posicionamento & Diferenciais */
  identity: string;
  /** Público-alvo */
  audience: string;
  /** Tom de Voz, Estratégia (Framework DOORS) & Contexto */
  strategy: string;
}

export interface Category {
  id: string;
  name: string;
  displayName: string;
  synthesisRole: string;
  synthesisPrompt: string;
  productionRole: string;
}

export interface ProductionTemplate {
  /** Papel do Claude + Regras aplicadas a todas as secções */
  roleAndRules: string;
  /** Instruções para a Secção 0 — geração das 3 versões de script */
  scriptInstructions: string;
  filmingGuideInstructions: string;
}

export interface ProductionBrief {
  id: string;
  dateGenerated: string;
  scriptTitle: string;
  categoriesUsed: string;
  videosUsed: number;
  targetDuration: string;
  platform: string;
  scriptReescrito: string;
  filmingGuide: string;
  editingSpec: string;
  readyForVideo?: boolean;
}

export interface ProductionRefinement {
  id: string;
  briefId: string;
  version: number;
  timestamp: string;
  userPrompt: string;
  scriptReescrito: string;
  filmingGuide: string;
  editingSpec: string;
}

// ── Brief Document (schemaVersion 2 — JSON por brief em data/briefs/<id>.json) ──

export interface SectionVersion<T = string> {
  version: number;
  timestamp: string;
  userPrompt?: string;
  content: T;
}

export type EditingElementKind = "overlay" | "animation" | "transition" | "caption_emphasis";

export interface EditingElement {
  id: string;
  kind: EditingElementKind;
  startSec: number;
  durationSec: number;
  /** Nome exacto da cena da Secção A (ou referência temporal do script se A não existir) */
  sceneRef: string;
  /** id de template do catálogo Remotion; null = elemento livre/custom */
  suggestedTemplate: string | null;
  /** Conteúdo concreto (proto-props): textos, valores, ícones */
  content: Record<string, unknown>;
  /** Como deve parecer — prosa PT-PT */
  appearance: string;
  /** Porque é que este elemento existe neste momento (obrigatório) */
  reason: string;
}

export interface EditingSpecMusicSuggestion {
  when: string;
  overScenes: string[];
  styleSuggestion: string;
  notes?: string;
}

export interface EditingSpecJson {
  version: 1;
  visualSystem: "A" | "B" | "C";
  /** Sugestões de música de fundo (sem SFX — o criador tem biblioteca própria) */
  music: EditingSpecMusicSuggestion[];
  elements: EditingElement[];
}

export interface BriefClip {
  id: string;
  /** EditingElement.id de origem */
  elementId: string;
  status: "pending" | "generated" | "rendered";
  compositionId?: string;
  customTsx?: string;
  inputProps?: Record<string, unknown>;
  durationInFrames?: number;
  format: "mov" | "mp4" | "webm";
  outputFile?: string;
  lastError?: string;
}

export type EditPipelineStage =
  | "idle"
  | "uploaded"
  | "transcribed"
  | "planned"
  | "linted"
  | "preview"
  | "approved"
  | "final";

export interface EditPipelineState {
  stage: EditPipelineStage;
  updatedAt: string;
  errors: string[];
}

export interface BriefDocument {
  schemaVersion: 2;
  id: string;
  dateGenerated: string;
  scriptTitle: string;
  /** JSON array string (mesmo formato do CSV) */
  categoriesUsed: string;
  videosUsed: number;
  targetDuration: string;
  platform: string;
  mode: "com-script" | "do-zero";
  briefHint?: string;
  creativityLevel?: "fiel" | "equilibrado" | "criativo";
  /** Filtro usado na geração: só vídeos com análise visual estruturada */
  onlyStructured?: boolean;
  readyForVideo: boolean;
  /** Caminho preferido para este brief (informativo — ambos acessíveis) */
  workflow?: "clips" | "edicao";
  /** Secção 0 — três versões de script (texto puro com [pausa]) */
  scriptVersions?: [string, string, string];
  /** Script Final — combinação do José (manual ou assistida por AI, sempre editável) */
  finalScript?: { text: string; savedAt: string; composedByAI?: boolean };
  /** Secção A */
  filmingGuide?: { current: string; history: SectionVersion[] };
  /** Secção B — JSON canónico + markdown derivado */
  editingSpec?: {
    currentJson: EditingSpecJson;
    currentMarkdown: string;
    history: SectionVersion<{ json: EditingSpecJson; markdown: string }>[];
  };
  /** Fase 2 — clips do projecto */
  clips?: BriefClip[];
  /** Fase 3 — estado do pipeline de edição completa */
  editPipeline?: EditPipelineState;
  /** Presente quando o doc foi construído a partir de uma linha CSV antiga */
  legacy?: {
    scriptReescrito: string;
    filmingGuide: string;
    editingSpec: string;
    refinements: ProductionRefinement[];
  };
}

export interface Synthesis {
  id: string;
  dateGenerated: string;
  categories: string;
  videosUsed: number;
  output: string;
  title: string;
}

/** Persisted on the Síntese page — controls Claude role + output structure */
export interface SynthesisTemplate {
  rolePrompt: string;
  structureInstructions: string;
}

export interface Config {
  id: string;
  configName: string;
  creatorsCategory: string;
  analysisInstruction: string;
  newConceptsInstruction: string;
  /** When true, pipeline also runs Gemini structured JSON → visualAnalysis */
  structuredAnalysis?: boolean;
  /** Override for the Gemini visual analysis prompt. Empty = use the default built-in prompt. */
  visualAnalysisPrompt?: string;
}

// ── Visual Analysis types (rich schema) ─────────────────────────────────────

export interface VisualAnalysisHook {
  timestamp: string;
  visual_description?: string;
  /** @deprecated use visual_description */
  visual?: string;
  text_on_screen: string;
  audio_opening: string;
  hook_type: string;
}

export interface VisualAnalysisCameraShot {
  timestamp: string;
  shot_type: string;
  framing: string;
  movement: string;
  movement_detail?: string;
}

export interface VisualAnalysisCut {
  timestamp: string;
  cut_type: string;
  from_scene: string;
  to_scene: string;
  reason: string;
}

export interface VisualAnalysisCaptionStyle {
  weight: string;
  style_type: string;
  color: string;
  background?: string;
}

export interface VisualAnalysisCaption {
  timestamp: string;
  text: string;
  style: VisualAnalysisCaptionStyle;
  animation: string;
  position: string;
  duration_seconds?: number;
}

export interface VisualAnalysisOnScreenElement {
  timestamp: string;
  type: string;
  description: string;
  animation?: string;
  purpose: string;
}

export interface VisualAnalysisAudio {
  music_genre: string;
  music_mood: string;
  tempo_feel: string;
  energy_level: string;
  has_voiceover: boolean;
  has_sfx: boolean;
}

export interface VisualAnalysisAudioMoment {
  timestamp: string;
  type: string;
  description: string;
  reason: string;
}

export interface VisualAnalysisPacingInfo {
  estimated_cuts_per_minute: number;
  overall_pace: string;
  rhythm_description: string;
}

export interface VisualAnalysisVisualStyle {
  color_palette: string;
  lighting: string;
  aesthetic: string;
}

// Legacy transition type (kept for backward compat with old visualAnalysis JSON)
export interface VisualAnalysisTransition {
  timestamp: string;
  type: string;
  effect: string;
}

export interface VisualAnalysisFormat {
  duration_seconds: number;
  type: string;
}

export interface VisualAnalysis {
  // ── Rich new fields ──────────────────────────────────────────────────────
  camera_shots?: VisualAnalysisCameraShot[];
  cuts?: VisualAnalysisCut[];
  captions?: VisualAnalysisCaption[];
  on_screen_elements?: VisualAnalysisOnScreenElement[];
  audio?: VisualAnalysisAudio;
  audio_moments?: VisualAnalysisAudioMoment[];
  pacing_info?: VisualAnalysisPacingInfo;
  visual_style?: VisualAnalysisVisualStyle;
  // ── Hook (shared between old and new) ───────────────────────────────────
  hook: VisualAnalysisHook;
  // ── Legacy fields (old schema — kept for backward compat) ────────────────
  concept?: string;
  transitions?: VisualAnalysisTransition[];
  retention_mechanisms?: string[];
  pacing?: string;
  format?: VisualAnalysisFormat;
  reward?: string;
  script_summary?: string;
}

export interface Creator {
  id: string;
  username: string;
  category: string;
  profilePicUrl: string;
  followers: number;
  reelsCount30d: number;
  avgViews30d: number;
  lastScrapedAt: string;
}

export interface Video {
  id: string;
  link: string;
  thumbnail: string;
  creator: string;
  /** Niche/category the video was collected under (derived from creator if empty) */
  category: string;
  views: number;
  likes: number;
  comments: number;
  analysis: string;
  newConcepts: string;
  /** JSON string of VisualAnalysis from Gemini structured mode */
  visualAnalysis?: string;
  datePosted: string;
  dateAdded: string;
  /** Config used to analyze; empty until analyzed */
  configName: string;
  starred: boolean;
}

/** A video is "analyzed" once it has Gemini analysis text. */
export function isAnalyzed(v: Video): boolean {
  return !!v.analysis?.trim();
}

export type DiscoveryMethod = "ytdlp" | "apify";

export interface PipelineParams {
  configName: string;
  maxVideos: number;
  topK: number;
  nDays: number;
  /** Delay ms between Gemini upload/analyze steps (0 = no throttle) */
  geminiDelayMs?: number;
  /** Parallel video workers (default 3) */
  videoConcurrency?: number;
  /** Default ytdlp — free profile scrape */
  discoveryMethod?: DiscoveryMethod;
}

export interface ManualPipelineParams {
  configName: string;
  urls: string[];
  /** Default 4000ms — ~15 RPM safe for Gemini free tier */
  geminiDelayMs?: number;
  /** Override config structuredAnalysis when set */
  structuredAnalysis?: boolean;
}

/** Collect raw videos (no AI). Either by category (profile scrape) or by URLs. */
export interface CollectPipelineParams {
  category?: string;
  urls?: string[];
  maxVideos: number;
  topK: number;
  nDays: number;
  /** Discard videos with fewer views (0 = no minimum) */
  minViews?: number;
  /** Discard videos with fewer likes (0 = no minimum) */
  minLikes?: number;
}

/** Analyze already-collected videos with a chosen config. */
export interface AnalyzePipelineParams {
  videoIds: string[];
  configName: string;
  geminiDelayMs?: number;
  /** Override config structuredAnalysis when set */
  structuredAnalysis?: boolean;
  /** Skip per-video Claude concept generation (default false). Saves ~$0.06–0.08 per video. */
  skipConcepts?: boolean;
  /**
   * Run ONLY the Gemini structured visual analysis pass.
   * Skips text analysis and Claude concepts. Works on already-analyzed videos (retroactive).
   * Forces structuredAnalysis=true.
   */
  onlyVisualAnalysis?: boolean;
}

export interface ActiveTask {
  id: string;
  creator: string;
  step: string;
  views?: number;
}

export interface PipelineProgress {
  status: "idle" | "running" | "completed" | "error";
  phase: "scraping" | "analyzing" | "done";
  activeTasks: ActiveTask[];
  creatorsCompleted: number;
  creatorsTotal: number;
  creatorsScraped: number;
  videosAnalyzed: number;
  videosTotal: number;
  errors: string[];
  log: string[];
  /** Accumulated Claude token usage during analysis (only present when concepts are generated). */
  tokenUsage?: { inputTokens: number; outputTokens: number; estimatedCostUsd: number };
}
