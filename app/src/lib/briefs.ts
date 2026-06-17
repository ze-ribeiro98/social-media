import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, unlinkSync } from "fs";
import path from "path";
import type { BriefDocument, ProductionBrief } from "./types";
import {
  readProductionBriefs,
  writeProductionBriefs,
  readRefinements,
} from "./csv";

// Store canónico: data/briefs/<id>.json. O production-briefs.csv mantém-se
// como índice leve (linhas antigas intactas; briefs novos têm campos pesados vazios).
const BRIEFS_DIR = path.join(process.cwd(), "..", "data", "briefs");

function ensureBriefsDir() {
  if (!existsSync(BRIEFS_DIR)) mkdirSync(BRIEFS_DIR, { recursive: true });
}

function docPath(id: string): string {
  // ids são uuid; sanitização defensiva contra path traversal
  const safe = id.replace(/[^a-zA-Z0-9_-]/g, "");
  return path.join(BRIEFS_DIR, `${safe}.json`);
}

/** Constrói um BriefDocument a partir de uma linha CSV antiga (sem JSON doc). */
function legacyDocFromCsvRow(row: ProductionBrief): BriefDocument {
  return {
    schemaVersion: 2,
    id: row.id,
    dateGenerated: row.dateGenerated,
    scriptTitle: row.scriptTitle,
    categoriesUsed: row.categoriesUsed,
    videosUsed: row.videosUsed,
    targetDuration: row.targetDuration,
    platform: row.platform,
    mode: "com-script",
    readyForVideo: !!row.readyForVideo,
    legacy: {
      scriptReescrito: row.scriptReescrito,
      filmingGuide: row.filmingGuide,
      editingSpec: row.editingSpec,
      refinements: readRefinements(row.id),
    },
  };
}

export function briefDocumentExists(id: string): boolean {
  return existsSync(docPath(id));
}

/** Lê um brief. Se não existir JSON doc, faz fallback à linha CSV (legacy). */
export function readBriefDocument(id: string): BriefDocument | null {
  const p = docPath(id);
  if (existsSync(p)) {
    return JSON.parse(readFileSync(p, "utf-8")) as BriefDocument;
  }
  const row = readProductionBriefs().find((b) => b.id === id);
  return row ? legacyDocFromCsvRow(row) : null;
}

/**
 * Lista todos os briefs como documentos completos (JSON docs + fallback CSV),
 * ordenados por dateGenerated desc. O volume de briefs é pequeno (dezenas).
 */
export function listBriefDocuments(): BriefDocument[] {
  ensureBriefsDir();
  const docs = new Map<string, BriefDocument>();
  for (const f of readdirSync(BRIEFS_DIR).filter((f) => f.endsWith(".json"))) {
    try {
      const doc = JSON.parse(readFileSync(path.join(BRIEFS_DIR, f), "utf-8")) as BriefDocument;
      if (doc.id) docs.set(doc.id, doc);
    } catch {
      // ficheiro corrompido — ignora em listagem
    }
  }
  for (const row of readProductionBriefs()) {
    if (!docs.has(row.id)) docs.set(row.id, legacyDocFromCsvRow(row));
  }
  return [...docs.values()].sort((a, b) => (b.dateGenerated || "").localeCompare(a.dateGenerated || ""));
}

/** Escreve o JSON doc e faz upsert da linha de índice no CSV (campos pesados vazios). */
export function writeBriefDocument(doc: BriefDocument) {
  ensureBriefsDir();
  writeFileSync(docPath(doc.id), JSON.stringify(doc, null, 2), "utf-8");

  const rows = readProductionBriefs();
  const idx = rows.findIndex((b) => b.id === doc.id);
  const indexRow: ProductionBrief = {
    id: doc.id,
    dateGenerated: doc.dateGenerated,
    scriptTitle: doc.scriptTitle,
    categoriesUsed: doc.categoriesUsed,
    videosUsed: doc.videosUsed,
    targetDuration: doc.targetDuration,
    platform: doc.platform,
    // campos pesados vivem no JSON doc; legacy mantém os valores antigos no CSV
    scriptReescrito: idx >= 0 ? rows[idx].scriptReescrito : "",
    filmingGuide: idx >= 0 ? rows[idx].filmingGuide : "",
    editingSpec: idx >= 0 ? rows[idx].editingSpec : "",
    readyForVideo: doc.readyForVideo,
  };
  if (idx >= 0) rows[idx] = indexRow;
  else rows.unshift(indexRow);
  writeProductionBriefs(rows);
}

export function deleteBriefDocument(id: string): boolean {
  const p = docPath(id);
  let removed = false;
  if (existsSync(p)) {
    unlinkSync(p);
    removed = true;
  }
  const rows = readProductionBriefs();
  const kept = rows.filter((b) => b.id !== id);
  if (kept.length !== rows.length) {
    writeProductionBriefs(kept);
    removed = true;
  }
  return removed;
}

export function toggleBriefDocumentReady(id: string): boolean | null {
  const doc = readBriefDocument(id);
  if (!doc) return null;
  doc.readyForVideo = !doc.readyForVideo;
  writeBriefDocument(doc);
  return doc.readyForVideo;
}
