import { existsSync, readFileSync, writeFileSync, mkdirSync } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import type { VisualAnalysis } from "./types";

const DATA_DIR = path.join(process.cwd(), "..", "data");
const INSPIRATION_FILE = path.join(DATA_DIR, "inspiration_videos.json");

export type InspirationPlatform = "instagram" | "tiktok" | "youtube";
export type InspirationStatus = "pending" | "analyzing" | "ready" | "failed";

export interface InspirationVideo {
  id: string;
  url: string;
  platform: InspirationPlatform;
  title?: string;
  added_at: string;
  analysis_status: InspirationStatus;
  analysis: VisualAnalysis | null;
  error?: string;
  weight: number; // por defeito 2.0 (2x mais peso que vídeos normais)
}

export const DEFAULT_INSPIRATION_WEIGHT = 2.0;

export function detectPlatform(url: string): InspirationPlatform {
  if (/tiktok\.com/i.test(url)) return "tiktok";
  if (/youtube\.com|youtu\.be/i.test(url)) return "youtube";
  return "instagram";
}

export function readInspirationVideos(): InspirationVideo[] {
  if (!existsSync(INSPIRATION_FILE)) return [];
  try {
    const raw = readFileSync(INSPIRATION_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeInspirationVideos(videos: InspirationVideo[]): void {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(INSPIRATION_FILE, JSON.stringify(videos, null, 2), "utf-8");
}

export function createInspirationVideo(url: string): InspirationVideo {
  return {
    id: randomUUID(),
    url: url.trim(),
    platform: detectPlatform(url),
    added_at: new Date().toISOString(),
    analysis_status: "pending",
    analysis: null,
    weight: DEFAULT_INSPIRATION_WEIGHT,
  };
}

export function updateInspirationVideo(
  id: string,
  patch: Partial<InspirationVideo>
): InspirationVideo | null {
  const videos = readInspirationVideos();
  const idx = videos.findIndex((v) => v.id === id);
  if (idx === -1) return null;
  videos[idx] = { ...videos[idx], ...patch };
  writeInspirationVideos(videos);
  return videos[idx];
}

export function readyInspirationVideos(): InspirationVideo[] {
  return readInspirationVideos().filter(
    (v) => v.analysis_status === "ready" && v.analysis
  );
}
