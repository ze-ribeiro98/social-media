import { spawn } from "child_process";
import { existsSync } from "fs";
import path from "path";
import { isSupportedPostUrl, resolveVideoUrl } from "./ytdlp";
import { isInstagramUrl, resolveInstagramReel } from "./instagram-api";

export interface ResolvedInstagramReel {
  postUrl: string;
  videoUrl: string;
  thumbnail: string;
  username: string;
  views?: number;
  likes?: number;
  comments?: number;
}

function normalizePostUrl(url: string): string {
  const trimmed = url.trim();
  try {
    const u = new URL(trimmed);
    u.search = "";
    return u.toString().replace(/\/$/, "");
  } catch {
    return trimmed;
  }
}

function usernameFromPostUrl(postUrl: string): string {
  const ig = postUrl.match(/instagram\.com\/([^/?#]+)\/(?:reel|p|tv)\//i);
  if (ig && !["reel", "p", "tv", "stories"].includes(ig[1].toLowerCase())) {
    return ig[1];
  }
  const tt = postUrl.match(/tiktok\.com\/@([^/?#]+)/i);
  if (tt) return tt[1];
  return "unknown";
}

function extractVideoUrlFromHtml(html: string): string | null {
  const patterns = [
    /"video_url":"([^"]+)"/,
    /"contentUrl":"(https:[^"]+\.mp4[^"]*)"/,
    /<meta property="og:video" content="([^"]+)"/,
    /<meta property="og:video:secure_url" content="([^"]+)"/,
  ];

  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) {
      return match[1].replace(/\\u0026/g, "&").replace(/\\\//g, "/");
    }
  }
  return null;
}

// ── Scrapling resolver ─────────────────────────────────────────────────────────

const SCRAPLING_SCRIPT = path.join(process.cwd(), "bin", "scrapling_resolve.py");
const SCRAPLING_TIMEOUT_MS = 45_000;

function findPython(): string {
  if (process.env.PYTHON_BIN?.trim()) return process.env.PYTHON_BIN.trim();
  // Prefer the project .venv (created with: uv venv .venv && uv pip install "scrapling[all]")
  const venvPython = path.join(process.cwd(), "..", ".venv", "bin", "python");
  if (existsSync(venvPython)) return venvPython;
  return "python3";
}

interface ScraplingResult {
  videoUrl?: string;
  thumbnail?: string;
  username?: string;
  views?: number;
  likes?: number;
  comments?: number;
  error?: string;
}

function runScrapling(url: string): Promise<ScraplingResult> {
  return new Promise((resolve) => {
    if (!existsSync(SCRAPLING_SCRIPT)) {
      resolve({ error: "scrapling_script_missing" });
      return;
    }

    const python = findPython();
    let stdout = "";
    let timedOut = false;

    const proc = spawn(python, [SCRAPLING_SCRIPT, url], {
      env: { ...process.env },
    });

    const timer = setTimeout(() => {
      timedOut = true;
      proc.kill();
      resolve({ error: "scrapling_timeout" });
    }, SCRAPLING_TIMEOUT_MS);

    proc.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });

    proc.on("close", () => {
      if (timedOut) return;
      clearTimeout(timer);
      try {
        const parsed: ScraplingResult = JSON.parse(stdout.trim());
        resolve(parsed);
      } catch {
        resolve({ error: "scrapling_invalid_json" });
      }
    });

    proc.on("error", (err) => {
      clearTimeout(timer);
      resolve({ error: `scrapling_spawn_error: ${err.message}` });
    });
  });
}

async function resolveViaScrapling(rawUrl: string): Promise<ResolvedInstagramReel> {
  const postUrl = normalizePostUrl(rawUrl);
  const result = await runScrapling(postUrl);

  if (result.error) {
    throw new Error(`Scrapling: ${result.error}`);
  }
  if (!result.videoUrl) {
    throw new Error("Scrapling: video URL not found");
  }

  return {
    postUrl,
    videoUrl: result.videoUrl,
    thumbnail: result.thumbnail || "",
    username: result.username || usernameFromPostUrl(postUrl),
    views: result.views,
    likes: result.likes,
    comments: result.comments,
  };
}

// ── Raw HTML fallback (last resort) ───────────────────────────────────────────

async function resolveViaHtmlScrape(rawUrl: string): Promise<ResolvedInstagramReel> {
  const postUrl = normalizePostUrl(rawUrl);
  if (!postUrl.includes("instagram.com")) {
    throw new Error(`URL inválida (Instagram esperado para fallback HTML): ${rawUrl}`);
  }

  const response = await fetch(postUrl, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml",
      "Accept-Language": "en-US,en;q=0.9",
    },
    redirect: "follow",
  });

  if (!response.ok) {
    throw new Error(`Não foi possível abrir o post (${response.status}). Confirma que o reel é público.`);
  }

  const html = await response.text();
  const videoUrl = extractVideoUrlFromHtml(html);
  if (!videoUrl) {
    throw new Error(
      "Vídeo não encontrado no HTML do post. Tenta yt-dlp (Python 3.9+ instalado) ou outro URL público."
    );
  }

  let username = usernameFromPostUrl(postUrl);
  const authorMatch = html.match(/"username":"([^"]+)"/);
  if (authorMatch?.[1]) username = authorMatch[1];

  const thumbMatch = html.match(/<meta property="og:image" content="([^"]+)"/);
  const thumbnail = thumbMatch?.[1]?.replace(/&amp;/g, "&") || "";

  return { postUrl, videoUrl, thumbnail, username };
}

// ── Public entry point ─────────────────────────────────────────────────────────

/** Resolve Instagram or TikTok post URL.
 * Chain: Instagram Web API (cookies) → Scrapling → raw HTML scrape (last resort)
 */
export async function resolveInstagramPostUrl(rawUrl: string): Promise<ResolvedInstagramReel> {
  const trimmed = rawUrl.trim();
  if (!isSupportedPostUrl(trimmed)) {
    throw new Error(`URL inválida (Instagram ou TikTok esperado): ${rawUrl}`);
  }

  // Instagram: try Web API first (requires cookies), then Scrapling, then raw HTML
  if (isInstagramUrl(trimmed)) {
    try {
      return await resolveInstagramReel(trimmed);
    } catch {
      // cookies missing or expired — try Scrapling
    }

    try {
      return await resolveViaScrapling(trimmed);
    } catch (scraplingErr) {
      const msg = scraplingErr instanceof Error ? scraplingErr.message : String(scraplingErr);
      // Only fall through if it's not a hard error (scrapling installed but Instagram blocked it)
      if (!msg.includes("scrapling_not_installed") && !msg.includes("scrapling_script_missing")) {
        // Scrapling tried but failed — still attempt the raw HTML fallback
      }
    }

    return resolveViaHtmlScrape(trimmed);
  }

  // TikTok: use yt-dlp
  try {
    const resolved = await resolveVideoUrl(trimmed);
    return {
      postUrl: resolved.postUrl,
      videoUrl: resolved.videoUrl,
      thumbnail: resolved.thumbnail,
      username: resolved.username,
      views: resolved.views,
      likes: resolved.likes,
      comments: resolved.comments,
    };
  } catch {
    if (trimmed.toLowerCase().includes("instagram.com")) {
      return resolveViaHtmlScrape(trimmed);
    }
    throw new Error(
      "yt-dlp falhou a resolver este URL. Confirma Python 3.9+ e ffmpeg instalados (brew install ffmpeg)."
    );
  }
}
