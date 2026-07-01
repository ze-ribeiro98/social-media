import { parse } from "csv-parse/sync";
import { stringify } from "csv-stringify/sync";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import path from "path";
import type { Config, Creator, Video, BrandProfile, Category, Synthesis, ProductionBrief, ProductionRefinement } from "./types";

const DATA_DIR = path.join(process.cwd(), "..", "data");

function ensureDataDir() {
  if (!existsSync(DATA_DIR)) {
    mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readCsv<T>(filename: string): T[] {
  const filepath = path.join(DATA_DIR, filename);
  if (!existsSync(filepath)) return [];
  const content = readFileSync(filepath, "utf-8");
  if (!content.trim()) return [];
  return parse(content, { columns: true, skip_empty_lines: true, relax_column_count: true }) as T[];
}

function writeCsv(filename: string, data: Record<string, unknown>[], columns: string[]) {
  ensureDataDir();
  const filepath = path.join(DATA_DIR, filename);
  const output = stringify(data, { header: true, columns });
  writeFileSync(filepath, output, "utf-8");
}

// Configs
const CONFIG_COLUMNS = [
  "id",
  "configName",
  "creatorsCategory",
  "analysisInstruction",
  "newConceptsInstruction",
  "structuredAnalysis",
  "visualAnalysisPrompt",
];

export function readConfigs(): Config[] {
  const raw = readCsv<Record<string, string>>("configs.csv");
  return raw.map((r) => ({
    id: r.id || "",
    configName: r.configName || "",
    creatorsCategory: r.creatorsCategory || "",
    analysisInstruction: r.analysisInstruction || "",
    newConceptsInstruction: r.newConceptsInstruction || "",
    structuredAnalysis: r.structuredAnalysis === "true",
    visualAnalysisPrompt: r.visualAnalysisPrompt || "",
  }));
}

export function writeConfigs(configs: Config[]) {
  const rows = configs.map((c) => ({
    ...c,
    structuredAnalysis: c.structuredAnalysis ? "true" : "false",
    visualAnalysisPrompt: c.visualAnalysisPrompt || "",
  }));
  writeCsv("configs.csv", rows as unknown as Record<string, unknown>[], CONFIG_COLUMNS);
}

// Creators
const CREATOR_COLUMNS = ["id", "username", "category", "profilePicUrl", "followers", "reelsCount30d", "avgViews30d", "lastScrapedAt"];

export function readCreators(): Creator[] {
  const raw = readCsv<Record<string, string>>("creators.csv");
  return raw.map((r) => ({
    id: r.id || "",
    username: r.username || "",
    category: r.category || "",
    profilePicUrl: r.profilePicUrl || "",
    followers: parseInt(r.followers || "0", 10) || 0,
    reelsCount30d: parseInt(r.reelsCount30d || "0", 10) || 0,
    avgViews30d: parseInt(r.avgViews30d || "0", 10) || 0,
    lastScrapedAt: r.lastScrapedAt || "",
  }));
}

export function writeCreators(creators: Creator[]) {
  writeCsv("creators.csv", creators as unknown as Record<string, unknown>[], CREATOR_COLUMNS);
}

// Videos
const VIDEO_COLUMNS = [
  "id",
  "link",
  "thumbnail",
  "creator",
  "category",
  "views",
  "likes",
  "comments",
  "analysis",
  "newConcepts",
  "visualAnalysis",
  "datePosted",
  "dateAdded",
  "configName",
  "starred",
];

export function readVideos(): Video[] {
  const raw = readCsv<Record<string, string>>("videos.csv");
  // Build creator → category map to backfill videos missing a category
  const creatorCategory = new Map<string, string>();
  for (const c of readCreators()) {
    if (c.username) creatorCategory.set(c.username.toLowerCase(), c.category);
  }
  return raw.map((r) => {
    const creator = r.creator || r.Creator || "";
    const category =
      r.category || creatorCategory.get(creator.toLowerCase()) || "";
    return {
      id: r.id || "",
      link: r.link || r.Link || "",
      thumbnail: r.thumbnail || r.Thumbnail || "",
      creator,
      category,
      views: parseInt(r.views || r.Views || "0", 10) || 0,
      likes: parseInt(r.likes || r.Likes || "0", 10) || 0,
      comments: parseInt(r.comments || r.Comments || "0", 10) || 0,
      analysis: r.analysis || r.Analysis || "",
      newConcepts: r.newConcepts || r["newConcepts"] || r["New Concepts"] || "",
      visualAnalysis: r.visualAnalysis || "",
      datePosted: r.datePosted || r["Date Posted"] || r["datePosted"] || "",
      dateAdded: r.dateAdded || r["Date Added"] || r["dateAdded"] || "",
      configName: r.configName || r["Config Name"] || r["configName"] || "",
      starred: r.starred === "true",
    };
  });
}

export function writeVideos(videos: Video[]) {
  writeCsv("videos.csv", videos as unknown as Record<string, unknown>[], VIDEO_COLUMNS);
}

export function appendVideo(video: Video) {
  const videos = readVideos();
  videos.push(video);
  writeVideos(videos);
}

/** Delete a single video by id. Returns true if removed. */
export function deleteVideo(id: string): boolean {
  const raw = readCsv<Record<string, string>>("videos.csv");
  const kept = raw.filter((r) => r.id !== id);
  const removed = raw.length !== kept.length;
  if (removed) writeCsv("videos.csv", kept as unknown as Record<string, unknown>[], VIDEO_COLUMNS);
  return removed;
}

/** Delete all videos from a specific category. Returns count removed. */
export function deleteVideosByCategory(category: string): number {
  const raw = readCsv<Record<string, string>>("videos.csv");
  const kept = raw.filter((r) => (r.category || "") !== category);
  const removed = raw.length - kept.length;
  if (removed > 0) writeCsv("videos.csv", kept as unknown as Record<string, unknown>[], VIDEO_COLUMNS);
  return removed;
}

/** Delete all videos. Returns count removed. */
export function deleteAllVideos(): number {
  const raw = readCsv<Record<string, string>>("videos.csv");
  const count = raw.length;
  if (count > 0) writeCsv("videos.csv", [], VIDEO_COLUMNS);
  return count;
}

/** Returns per-category stats without loading full video objects. */
export function getVideoStats(): {
  total: number;
  analyzed: number;
  withStructured: number;
  byCategory: Record<string, { total: number; analyzed: number; withStructured: number }>;
} {
  const raw = readCsv<Record<string, string>>("videos.csv");
  const byCategory: Record<string, { total: number; analyzed: number; withStructured: number }> = {};
  for (const r of raw) {
    const cat = r.category || "";
    if (!byCategory[cat]) byCategory[cat] = { total: 0, analyzed: 0, withStructured: 0 };
    byCategory[cat].total++;
    if (r.analysis) byCategory[cat].analyzed++;
    if (r.visualAnalysis) byCategory[cat].withStructured++;
  }
  return {
    total: raw.length,
    analyzed: raw.filter((r) => r.analysis).length,
    withStructured: raw.filter((r) => r.visualAnalysis).length,
    byCategory,
  };
}

/**
 * "Legacy" videos = rows NOT collected by the new tool, i.e. with an empty
 * stored `category` in the CSV. Uses the raw stored value (not the read-time
 * backfill) so old imports are correctly identified.
 */
export function countLegacyVideos(): number {
  const raw = readCsv<Record<string, string>>("videos.csv");
  return raw.filter((r) => (r.category || "").trim() === "").length;
}

export function deleteLegacyVideos(): number {
  const raw = readCsv<Record<string, string>>("videos.csv");
  const kept = raw.filter((r) => (r.category || "").trim() !== "");
  const removed = raw.length - kept.length;
  if (removed > 0) {
    writeCsv("videos.csv", kept as unknown as Record<string, unknown>[], VIDEO_COLUMNS);
  }
  return removed;
}

// Brand Profile
const BRAND_FILE = path.join(DATA_DIR, "brand.json");

const DEFAULT_BRAND: BrandProfile = {
  name: "DOORS",
  identity:
    "A DOORS é uma plataforma digital portuguesa end-to-end para arquitetura, remodelação, construção nova, design de interiores e smart home, com foco em confiança, transparência, coordenação e pagamentos protegidos.\n\nMissão: tornar os projetos de casa em Portugal mais simples, transparentes e confiáveis, ligando clientes a profissionais de confiança através de uma experiência digital end-to-end que reduz risco, fricção e desperdício de tempo.\n\nPosicionamento: a DOORS não é apenas um marketplace de leads. É uma camada de confiança e execução para projetos de casa, com workflow integrado, propostas cegas, matching curado, contratos por fases, pagamentos protegidos e reputação verificável.\n\nDiferenciais: propostas cegas (sem guerra de preços), matching curado top-3, pagamentos protegidos por fases, workflow ponta-a-ponta desde briefing até avaliação final, profissionais verificados, ferramentas de gestão para profissionais, reputação baseada em projetos reais.",
  audience:
    "Particulares mid-market, investidores imobiliários e estrangeiros/não residentes em Portugal que precisam de renovação ou construção nova. Do lado da oferta: arquitetos, empreiteiros e designers de interiores.",
  strategy:
    "Tom de voz: sério, confiável e próximo. Português europeu. Sem jargão técnico excessivo. Foca em confiança, transparência e resultado. Evitar linguagem de startup inflacionada.\n\nContexto: produto em fase de lançamento controlado. Cerca de 75% desenvolvido. 5 empresas beta validadas. 1 piloto concluído. Stack: Next.js, Supabase, Stripe Connect. Mercado total endereçável: ~3,2 mil milhões de euros em Portugal.",
};

/** Migra o brand.json do schema antigo (8 campos + framework.md) para o novo (4 campos). */
function migrateBrandProfile(raw: Record<string, unknown>): BrandProfile {
  const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const identity = [
    s(raw.shortDescription),
    s(raw.mission) && `Missão: ${s(raw.mission)}`,
    s(raw.positioning) && `Posicionamento: ${s(raw.positioning)}`,
    s(raw.differentials) && `Diferenciais: ${s(raw.differentials)}`,
  ].filter(Boolean).join("\n\n");

  let framework = "";
  const frameworkFile = path.join(DATA_DIR, "strategy", "framework.md");
  if (existsSync(frameworkFile)) framework = readFileSync(frameworkFile, "utf-8").trim();

  const strategy = [
    s(raw.toneOfVoice) && `Tom de voz: ${s(raw.toneOfVoice)}`,
    s(raw.extraContext) && `Contexto: ${s(raw.extraContext)}`,
    framework && `Framework estratégico:\n${framework}`,
  ].filter(Boolean).join("\n\n");

  return { name: s(raw.name), identity, audience: s(raw.targetAudience), strategy };
}

export function readBrandProfile(): BrandProfile {
  ensureDataDir();
  if (!existsSync(BRAND_FILE)) {
    writeFileSync(BRAND_FILE, JSON.stringify(DEFAULT_BRAND, null, 2), "utf-8");
    return DEFAULT_BRAND;
  }
  const raw = JSON.parse(readFileSync(BRAND_FILE, "utf-8")) as Record<string, unknown>;
  // Schema antigo detetado → migrar e regravar (preserva o conteúdo existente).
  if ("shortDescription" in raw || "toneOfVoice" in raw) {
    const migrated = migrateBrandProfile(raw);
    writeFileSync(BRAND_FILE, JSON.stringify(migrated, null, 2), "utf-8");
    return migrated;
  }
  return raw as unknown as BrandProfile;
}

export function writeBrandProfile(brand: BrandProfile) {
  ensureDataDir();
  writeFileSync(BRAND_FILE, JSON.stringify(brand, null, 2), "utf-8");
}

// Categories
const CATEGORY_COLUMNS = ["id", "name", "displayName", "synthesisRole", "synthesisPrompt", "productionRole"];

export function readCategories(): Category[] {
  const raw = readCsv<Record<string, string>>("categories.csv");
  return raw.map((r) => ({
    id: r.id || "",
    name: r.name || "",
    displayName: r.displayName || r.name || "",
    synthesisRole: r.synthesisRole || "",
    synthesisPrompt: r.synthesisPrompt || "",
    productionRole: r.productionRole || "",
  }));
}

export function writeCategories(categories: Category[]) {
  writeCsv("categories.csv", categories as unknown as Record<string, unknown>[], CATEGORY_COLUMNS);
}

// Synthesis
const SYNTHESIS_COLUMNS = ["id", "dateGenerated", "categories", "videosUsed", "output", "title"];

export function readSynthesis(): Synthesis[] {
  const raw = readCsv<Record<string, string>>("synthesis.csv");
  return raw.map((r) => ({
    id: r.id || "",
    dateGenerated: r.dateGenerated || "",
    categories: r.categories || "",
    videosUsed: parseInt(r.videosUsed || "0", 10) || 0,
    output: r.output || "",
    title: r.title || "",
  }));
}

export function writeSynthesis(items: Synthesis[]) {
  writeCsv("synthesis.csv", items as unknown as Record<string, unknown>[], SYNTHESIS_COLUMNS);
}

export function appendSynthesis(item: Synthesis) {
  const items = readSynthesis();
  items.unshift(item);
  writeSynthesis(items);
}

// Production Briefs
const PRODUCTION_BRIEF_COLUMNS = [
  "id",
  "dateGenerated",
  "scriptTitle",
  "categoriesUsed",
  "videosUsed",
  "targetDuration",
  "platform",
  "scriptReescrito",
  "filmingGuide",
  "editingSpec",
  "readyForVideo",
];

export function readProductionBriefs(): ProductionBrief[] {
  const raw = readCsv<Record<string, string>>("production-briefs.csv");
  return raw.map((r) => ({
    id: r.id || "",
    dateGenerated: r.dateGenerated || "",
    scriptTitle: r.scriptTitle || "",
    categoriesUsed: r.categoriesUsed || "",
    videosUsed: parseInt(r.videosUsed || "0", 10) || 0,
    targetDuration: r.targetDuration || "",
    platform: r.platform || "",
    scriptReescrito: r.scriptReescrito || "",
    filmingGuide: r.filmingGuide || "",
    editingSpec: r.editingSpec || "",
    readyForVideo: r.readyForVideo === "true",
  }));
}

export function writeProductionBriefs(items: ProductionBrief[]) {
  const rows = items.map((b) => ({ ...b, readyForVideo: b.readyForVideo ? "true" : "false" }));
  writeCsv("production-briefs.csv", rows as unknown as Record<string, unknown>[], PRODUCTION_BRIEF_COLUMNS);
}

export function appendProductionBrief(item: ProductionBrief) {
  const items = readProductionBriefs();
  items.unshift(item);
  writeProductionBriefs(items);
}

export function deleteProductionBrief(id: string): boolean {
  const items = readProductionBriefs();
  const kept = items.filter((b) => b.id !== id);
  const removed = items.length !== kept.length;
  if (removed) writeProductionBriefs(kept);
  return removed;
}

export function toggleBriefReadyForVideo(id: string): boolean | null {
  const items = readProductionBriefs();
  const idx = items.findIndex((b) => b.id === id);
  if (idx === -1) return null;
  items[idx].readyForVideo = !items[idx].readyForVideo;
  writeProductionBriefs(items);
  return items[idx].readyForVideo;
}

// Production Refinements
const REFINEMENT_COLUMNS = ["id", "briefId", "version", "timestamp", "userPrompt", "scriptReescrito", "filmingGuide", "editingSpec"];

export function readRefinements(briefId?: string): ProductionRefinement[] {
  const raw = readCsv<Record<string, string>>("production-refinements.csv");
  const all = raw.map((r) => ({
    id: r.id || "",
    briefId: r.briefId || "",
    version: parseInt(r.version || "1", 10),
    timestamp: r.timestamp || "",
    userPrompt: r.userPrompt || "",
    scriptReescrito: r.scriptReescrito || "",
    filmingGuide: r.filmingGuide || "",
    editingSpec: r.editingSpec || "",
  }));
  return briefId ? all.filter((r) => r.briefId === briefId) : all;
}

export function appendRefinement(item: ProductionRefinement) {
  const all = readRefinements();
  all.push(item);
  writeCsv("production-refinements.csv", all as unknown as Record<string, unknown>[], REFINEMENT_COLUMNS);
}
