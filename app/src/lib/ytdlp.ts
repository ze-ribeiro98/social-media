import defaultYoutubeDl, { create as createYoutubeDl } from "youtube-dl-exec";
import { existsSync } from "fs";
import path from "path";

/**
 * Prefer a standalone yt-dlp binary (self-contained Python) to avoid the
 * system Python 3.10+ requirement of the npm-bundled one.
 * Override with YTDLP_BINARY; defaults to app/bin/yt-dlp when present.
 */
function resolveBinary(): string | null {
  const envPath = process.env.YTDLP_BINARY?.trim();
  if (envPath && existsSync(envPath)) return envPath;
  const local = path.join(process.cwd(), "bin", "yt-dlp");
  if (existsSync(local)) return local;
  return null;
}

const binaryPath = resolveBinary();
const youtubedl = binaryPath ? createYoutubeDl(binaryPath) : defaultYoutubeDl;

export type YtdlpPlatform = "instagram" | "tiktok";

export interface YtdlpScrapedVideo {
  videoUrl: string;
  postUrl: string;
  views: number;
  likes: number;
  comments: number;
  username: string;
  thumbnail: string;
  datePosted: string;
}

export interface ResolvedPost {
  postUrl: string;
  videoUrl: string;
  thumbnail: string;
  username: string;
  views: number;
  likes: number;
  comments: number;
}

interface YtDlpFormat {
  url?: string;
  height?: number;
  vcodec?: string;
  ext?: string;
}

interface YtDlpEntry {
  id?: string;
  url?: string;
  webpage_url?: string;
  view_count?: number;
  like_count?: number;
  comment_count?: number;
  uploader?: string;
  uploader_id?: string;
  channel?: string;
  creator?: string;
  thumbnail?: string;
  thumbnails?: { url?: string }[];
  upload_date?: string;
  timestamp?: number;
  formats?: YtDlpFormat[];
  entries?: YtDlpEntry[];
  _type?: string;
}

const YTDLP_BASE_FLAGS = {
  skipDownload: true,
  noWarnings: true,
  noCheckCertificates: true,
  quiet: true,
} as const;

/** Netscape-format cookies file saved via the Configurações UI. */
export function cookiesFilePath(): string {
  return path.join(process.cwd(), "..", "data", "cookies.txt");
}

export function hasCookiesFile(): boolean {
  return existsSync(cookiesFilePath());
}

/**
 * Instagram needs auth. Resolution order:
 * 1. YTDLP_COOKIES_FROM_BROWSER=firefox|chrome|safari
 * 2. YTDLP_COOKIES_FILE=/abs/path
 * 3. data/cookies.txt (saved through the app UI)
 */
function ytdlpFlags(): Record<string, unknown> {
  const flags: Record<string, unknown> = { ...YTDLP_BASE_FLAGS };
  const browser = process.env.YTDLP_COOKIES_FROM_BROWSER?.trim();
  const cookiesEnv = process.env.YTDLP_COOKIES_FILE?.trim();
  if (browser) {
    flags.cookiesFromBrowser = browser;
  } else if (cookiesEnv && existsSync(cookiesEnv)) {
    flags.cookies = cookiesEnv;
  } else if (hasCookiesFile()) {
    flags.cookies = cookiesFilePath();
  }
  return flags;
}

function formatDateAfter(nDays: number): string {
  const d = new Date(Date.now() - nDays * 24 * 60 * 60 * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}${m}${day}`;
}

function parseUploadDate(uploadDate?: string, timestamp?: number): string {
  if (uploadDate && uploadDate.length === 8) {
    return `${uploadDate.slice(0, 4)}-${uploadDate.slice(4, 6)}-${uploadDate.slice(6, 8)}`;
  }
  if (timestamp) {
    return new Date(timestamp * 1000).toISOString().slice(0, 10);
  }
  return "";
}

function parseEntries(raw: unknown): YtDlpEntry[] {
  if (!raw) return [];

  if (Array.isArray(raw)) {
    return raw as YtDlpEntry[];
  }

  if (typeof raw === "string") {
    return raw
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => JSON.parse(line) as YtDlpEntry);
  }

  const obj = raw as YtDlpEntry;
  if (obj.entries?.length) return obj.entries;
  if (obj.id || obj.url || obj.webpage_url) return [obj];
  return [];
}

function pickBestFormatUrl(info: YtDlpEntry): string | null {
  const formats = info.formats || [];
  const withVideo = formats
    .filter((f) => f.url && f.vcodec && f.vcodec !== "none")
    .sort((a, b) => (b.height || 0) - (a.height || 0));
  if (withVideo[0]?.url) return withVideo[0].url;

  if (info.url && !info.url.includes("instagram.com") && !info.url.includes("tiktok.com")) {
    return info.url;
  }
  return null;
}

function pickThumbnail(info: YtDlpEntry): string {
  if (info.thumbnail) return info.thumbnail;
  const thumbs = info.thumbnails || [];
  const best = thumbs[thumbs.length - 1];
  return best?.url || "";
}

function profileUrl(username: string, platform: YtdlpPlatform): string {
  const clean = username.replace(/^@/, "");
  if (platform === "tiktok") {
    return `https://www.tiktok.com/@${clean}`;
  }
  return `https://www.instagram.com/${clean}/`;
}

function entryToScraped(entry: YtDlpEntry, fallbackUsername: string): YtdlpScrapedVideo | null {
  const postUrl = entry.webpage_url || entry.url || "";
  if (!postUrl) return null;

  const videoUrl = pickBestFormatUrl(entry);
  if (!videoUrl) return null;

  const username =
    entry.uploader_id?.replace(/^@/, "") ||
    entry.uploader?.replace(/^@/, "") ||
    entry.channel?.replace(/^@/, "") ||
    entry.creator?.replace(/^@/, "") ||
    fallbackUsername;

  return {
    videoUrl,
    postUrl,
    views: entry.view_count ?? 0,
    likes: entry.like_count ?? 0,
    comments: entry.comment_count ?? 0,
    username,
    thumbnail: pickThumbnail(entry),
    datePosted: parseUploadDate(entry.upload_date, entry.timestamp),
  };
}

export function isSupportedPostUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return lower.includes("instagram.com") || lower.includes("tiktok.com");
}

export function detectPlatformFromUrl(url: string): YtdlpPlatform | null {
  if (url.toLowerCase().includes("tiktok.com")) return "tiktok";
  if (url.toLowerCase().includes("instagram.com")) return "instagram";
  return null;
}

/** Single post/reel — metadata + direct video URL */
export async function resolveVideoUrl(postUrl: string): Promise<ResolvedPost> {
  const normalized = postUrl.trim();
  if (!isSupportedPostUrl(normalized)) {
    throw new Error(`URL não suportado (Instagram ou TikTok): ${postUrl}`);
  }

  let info: YtDlpEntry;
  try {
    info = (await youtubedl(normalized, {
      ...ytdlpFlags(),
      dumpSingleJson: true,
    })) as YtDlpEntry;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`yt-dlp não conseguiu resolver o URL: ${msg}`);
  }

  const videoUrl = pickBestFormatUrl(info);
  if (!videoUrl) {
    throw new Error("URL de vídeo direto não encontrado no metadata yt-dlp");
  }

  const webpage = info.webpage_url || normalized;
  const username =
    info.uploader_id?.replace(/^@/, "") ||
    info.uploader?.replace(/^@/, "") ||
    info.channel?.replace(/^@/, "") ||
    "unknown";

  return {
    postUrl: webpage,
    videoUrl,
    thumbnail: pickThumbnail(info),
    username,
    views: info.view_count ?? 0,
    likes: info.like_count ?? 0,
    comments: info.comment_count ?? 0,
  };
}

/** Profile scrape — replaces Apify for Instagram Reels / TikTok profiles */
export async function scrapeProfileReels(
  username: string,
  platform: YtdlpPlatform,
  maxVideos: number,
  nDays: number,
  /** When false, skip resolving each video's direct URL (fast collect — resolve later at analysis). */
  resolveDirectUrls = true
): Promise<YtdlpScrapedVideo[]> {
  const url = profileUrl(username, platform);
  const dateafter = formatDateAfter(nDays);
  const cutoff = new Date(Date.now() - nDays * 24 * 60 * 60 * 1000);

  let raw: unknown;
  try {
    raw = await youtubedl(url, {
      ...ytdlpFlags(),
      dumpSingleJson: true,
      flatPlaylist: true,
      ignoreErrors: true,
      playlistEnd: Math.max(maxVideos * 2, maxVideos),
      dateafter,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`yt-dlp profile scrape @${username}: ${msg}`);
  }

  const entries = parseEntries(raw);
  const cleanUsername = username.replace(/^@/, "");
  const scraped: YtdlpScrapedVideo[] = [];

  for (const entry of entries) {
    const postUrl = entry.url || entry.webpage_url || "";
    if (!postUrl) continue;

    const datePosted = parseUploadDate(entry.upload_date, entry.timestamp);
    if (datePosted) {
      const posted = new Date(datePosted);
      if (posted < cutoff) continue;
    }

    let videoUrl = pickBestFormatUrl(entry);
    let views = entry.view_count ?? 0;
    let likes = entry.like_count ?? 0;
    let comments = entry.comment_count ?? 0;
    let thumbnail = pickThumbnail(entry);
    let resolvedUsername =
      entry.uploader_id?.replace(/^@/, "") ||
      entry.uploader?.replace(/^@/, "") ||
      cleanUsername;

    if (!videoUrl && resolveDirectUrls) {
      try {
        const resolved = await resolveVideoUrl(postUrl);
        videoUrl = resolved.videoUrl;
        views = resolved.views || views;
        likes = resolved.likes || likes;
        comments = resolved.comments || comments;
        thumbnail = resolved.thumbnail || thumbnail;
        resolvedUsername = resolved.username;
      } catch {
        continue;
      }
    }

    scraped.push({
      videoUrl: videoUrl || "",
      postUrl: entry.webpage_url || postUrl,
      views,
      likes,
      comments,
      username: resolvedUsername,
      thumbnail,
      datePosted: datePosted || new Date().toISOString().slice(0, 10),
    });

    if (scraped.length >= maxVideos) break;
  }

  return scraped;
}
