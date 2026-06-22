import { existsSync, readFileSync } from "fs";
import { cookiesFilePath } from "./ytdlp";
import type { YtdlpScrapedVideo, ResolvedPost } from "./ytdlp";

interface InstagramCookieAuth {
  cookieHeader: string;
  csrfToken: string;
}

interface InstagramProfileResponse {
  data?: {
    user?: {
      id?: string;
      username?: string;
      follower_count?: number;
      edge_followed_by?: { count?: number };
    };
  };
  status?: string;
  message?: string;
}

interface InstagramClipsResponse {
  items?: InstagramClipItem[];
  paging_info?: {
    more_available?: boolean;
    max_id?: string;
  };
  status?: string;
  message?: string;
}

interface InstagramClipItem {
  media?: {
    code?: string;
    play_count?: number;
    ig_play_count?: number;
    like_count?: number;
    comment_count?: number;
    taken_at?: number;
    // Non-empty (contains the creator's own user id) when the reel is pinned
    // to the top of the profile's Reels tab. Pinned reels are returned FIRST
    // regardless of date, so they must not drive the newest-first cutoff logic.
    clips_tab_pinned_user_ids?: number[];
    user?: {
      username?: string;
    };
    image_versions2?: {
      candidates?: { url?: string; width?: number; height?: number }[];
    };
    video_versions?: { url?: string; width?: number; height?: number }[];
  };
}

const IG_APP_ID = "936619743392459";
const SHORTCODE_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** Instagram shortcode (from /reel/CODE/) → numeric media id. */
function shortcodeToMediaId(shortcode: string): string {
  const SIXTY_FOUR = BigInt(64);
  let id = BigInt(0);
  for (const ch of shortcode) {
    const idx = SHORTCODE_ALPHABET.indexOf(ch);
    if (idx === -1) break;
    id = id * SIXTY_FOUR + BigInt(idx);
  }
  return id.toString();
}

function extractShortcode(url: string): string | null {
  const match = url.match(/instagram\.com\/(?:reel|reels|p|tv)\/([A-Za-z0-9_-]+)/);
  return match ? match[1] : null;
}

export function isInstagramUrl(url: string): boolean {
  return url.toLowerCase().includes("instagram.com");
}

function readInstagramCookieAuth(): InstagramCookieAuth {
  const path = cookiesFilePath();
  if (!existsSync(path)) {
    throw new Error(
      "Instagram precisa de cookies. Vai a Configurações → Criadores → Login do Instagram (cookies) e guarda um cookies.txt exportado do Instagram."
    );
  }

  const lines = readFileSync(path, "utf-8")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));

  const cookies: string[] = [];
  let csrfToken = "";

  for (const line of lines) {
    const parts = line.split("\t");
    if (parts.length < 7) continue;
    const domain = parts[0];
    const name = parts[5];
    const value = parts[6];
    if (!domain.includes("instagram.com") || !name || !value) continue;
    cookies.push(`${name}=${value}`);
    if (name === "csrftoken") csrfToken = value;
  }

  const hasSession = cookies.some((cookie) => cookie.startsWith("sessionid="));
  if (!hasSession || !csrfToken) {
    throw new Error(
      "O ficheiro de cookies não parece ter login do Instagram válido (faltam sessionid/csrftoken). Exporta novamente depois de fazer login em instagram.com."
    );
  }

  return {
    cookieHeader: cookies.join("; "),
    csrfToken,
  };
}

function instagramHeaders(auth: InstagramCookieAuth, referer: string): HeadersInit {
  return {
    Accept: "application/json",
    Cookie: auth.cookieHeader,
    Referer: referer,
    "User-Agent":
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125 Safari/537.36",
    "X-CSRFToken": auth.csrfToken,
    "X-IG-App-ID": IG_APP_ID,
    "X-Requested-With": "XMLHttpRequest",
  };
}

async function getInstagramUserId(username: string, auth: InstagramCookieAuth): Promise<string> {
  const { userId } = await fetchInstagramProfile(username, auth);
  return userId;
}

async function fetchInstagramProfile(
  username: string,
  auth: InstagramCookieAuth
): Promise<{ userId: string; followers: number }> {
  const clean = username.replace(/^@/, "");
  const res = await fetch(
    `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(clean)}`,
    {
      headers: instagramHeaders(auth, `https://www.instagram.com/${clean}/`),
    }
  );

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Instagram profile lookup @${clean} falhou (${res.status}): ${text.slice(0, 180)}`);
  }

  const json = JSON.parse(text) as InstagramProfileResponse;
  const user = json.data?.user;
  const userId = user?.id;
  if (!userId) {
    throw new Error(
      `Instagram não devolveu user id para @${clean}. Verifica se o perfil existe e se os cookies ainda estão válidos.`
    );
  }

  const followers =
    user?.follower_count ??
    user?.edge_followed_by?.count ??
    0;

  return { userId, followers };
}

/** Returns follower count for an Instagram profile (requires cookies). */
export async function getInstagramFollowers(username: string): Promise<number> {
  const auth = readInstagramCookieAuth();
  const { followers } = await fetchInstagramProfile(username, auth);
  return followers;
}

function clipToVideo(item: InstagramClipItem, fallbackUsername: string): YtdlpScrapedVideo | null {
  const media = item.media;
  const code = media?.code;
  if (!media || !code) return null;

  const thumbCandidates = media.image_versions2?.candidates || [];
  const bestThumb = thumbCandidates[0]?.url || "";
  const bestVideo = media.video_versions?.[0]?.url || "";
  const timestamp = media.taken_at;

  return {
    videoUrl: bestVideo,
    postUrl: `https://www.instagram.com/reel/${code}/`,
    views: media.play_count ?? media.ig_play_count ?? 0,
    likes: media.like_count ?? 0,
    comments: media.comment_count ?? 0,
    username: media.user?.username || fallbackUsername.replace(/^@/, ""),
    thumbnail: bestThumb,
    datePosted: timestamp ? new Date(timestamp * 1000).toISOString().slice(0, 10) : "",
  };
}

/**
 * List Instagram Reels for a profile using the logged-in web API + cookies.txt.
 *
 * Strategy: fetch ALL reels published within the nDays window (up to MAX_PAGES
 * safety pages, 50 per page). The Instagram API returns reels newest-first, so
 * we stop as soon as we see a reel older than the cutoff — no premature count-
 * based exit that would skip high-view videos published earlier in the window.
 * The caller sorts by views and applies any maxVideos cap after this returns.
 */
export async function scrapeInstagramProfileReels(
  username: string,
  maxVideos: number,
  nDays: number
): Promise<YtdlpScrapedVideo[]> {
  const clean = username.replace(/^@/, "");
  const auth = readInstagramCookieAuth();
  const userId = await getInstagramUserId(clean, auth);
  const cutoff = new Date(Date.now() - nDays * 24 * 60 * 60 * 1000);
  const videos: YtdlpScrapedVideo[] = [];
  // A pinned reel that is also recent appears twice (pinned slot + chronological
  // position), so dedupe by postUrl.
  const seen = new Set<string>();
  let maxId = "";
  // Safety limit: at 50 per page, 20 pages = 1 000 reels per creator max.
  // This prevents runaway loops on very prolific creators.
  const MAX_PAGES = 20;
  let hitCutoff = false;

  for (let page = 0; page < MAX_PAGES && !hitCutoff; page++) {
    const body = new URLSearchParams({
      target_user_id: userId,
      page_size: "50", // always request the maximum
    });
    if (maxId) body.set("max_id", maxId);

    const res = await fetch("https://www.instagram.com/api/v1/clips/user/", {
      method: "POST",
      headers: {
        ...instagramHeaders(auth, `https://www.instagram.com/${clean}/reels/`),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });

    const text = await res.text();
    if (!res.ok) {
      throw new Error(`Instagram reels @${clean} falhou (${res.status}): ${text.slice(0, 180)}`);
    }

    const json = JSON.parse(text) as InstagramClipsResponse;
    for (const item of json.items || []) {
      const video = clipToVideo(item, clean);
      if (!video) continue;

      // Pinned reels are returned FIRST regardless of date, so they break the
      // "newest-first" assumption. A creator can pin up to 3 old reels to the
      // top of their Reels tab — if we let an old pinned reel trigger the
      // cutoff break we'd abort the scan before reaching the genuinely recent
      // reels and return 0 results. So pinned reels never drive the cutoff:
      // include them only if they fall within the window, but keep scanning.
      const pinned = (item.media?.clips_tab_pinned_user_ids?.length ?? 0) > 0;
      const isOld = !!video.datePosted && new Date(video.datePosted) < cutoff;

      if (pinned) {
        if (!isOld && !seen.has(video.postUrl)) {
          seen.add(video.postUrl);
          videos.push(video);
        }
        continue;
      }

      // Non-pinned reels are strictly newest-first. Once we see one older than
      // the cutoff, all subsequent (non-pinned) reels are older too — stop.
      if (isOld) {
        hitCutoff = true;
        break;
      }
      if (seen.has(video.postUrl)) continue;
      seen.add(video.postUrl);
      videos.push(video);
    }

    maxId = json.paging_info?.max_id || "";
    if (!json.paging_info?.more_available || !maxId) break;
  }

  // Sort by views descending so the caller gets the most viral first,
  // then cap to maxVideos (acts as a per-creator safety limit).
  videos.sort((a, b) => (b.views ?? 0) - (a.views ?? 0));
  return maxVideos > 0 ? videos.slice(0, maxVideos) : videos;
}

interface InstagramMediaInfoResponse {
  items?: {
    code?: string;
    play_count?: number;
    ig_play_count?: number;
    like_count?: number;
    comment_count?: number;
    taken_at?: number;
    user?: { username?: string };
    image_versions2?: { candidates?: { url?: string }[] };
    video_versions?: { url?: string }[];
  }[];
}

/** Resolve a single Instagram reel/post URL to its direct video URL using cookies. */
export async function resolveInstagramReel(url: string): Promise<ResolvedPost> {
  const shortcode = extractShortcode(url);
  if (!shortcode) {
    throw new Error(`URL de Instagram não reconhecido: ${url}`);
  }

  const auth = readInstagramCookieAuth();
  const mediaId = shortcodeToMediaId(shortcode);

  const res = await fetch(`https://www.instagram.com/api/v1/media/${mediaId}/info/`, {
    headers: instagramHeaders(auth, `https://www.instagram.com/reel/${shortcode}/`),
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Instagram media info (${shortcode}) falhou (${res.status}): ${text.slice(0, 180)}`);
  }

  const json = JSON.parse(text) as InstagramMediaInfoResponse;
  const item = json.items?.[0];
  const videoUrl = item?.video_versions?.[0]?.url;
  if (!item || !videoUrl) {
    throw new Error(
      `Instagram não devolveu o vídeo direto para ${shortcode} (pode não ser vídeo, ou cookies expirados).`
    );
  }

  return {
    postUrl: `https://www.instagram.com/reel/${shortcode}/`,
    videoUrl,
    thumbnail: item.image_versions2?.candidates?.[0]?.url || "",
    username: item.user?.username || "",
    views: item.play_count ?? item.ig_play_count ?? 0,
    likes: item.like_count ?? 0,
    comments: item.comment_count ?? 0,
  };
}
