import { NextResponse } from "next/server";
import { scrapeProfileReels } from "@/lib/ytdlp";
import { scrapeInstagramProfileReels } from "@/lib/instagram-api";

export const maxDuration = 60;

/** POST /api/creators/lookup — verify a creator profile exists */
export async function POST(request: Request) {
  const { username, platform } = (await request.json()) as {
    username: string;
    platform: string;
  };

  if (!username || !platform) {
    return NextResponse.json({ found: false, error: "username e platform são obrigatórios" }, { status: 400 });
  }

  const clean = username.replace(/^@/, "").trim().toLowerCase();

  try {
    let videos: { views: number }[];

    if (platform === "tiktok") {
      // TikTok: yt-dlp works without login
      videos = await scrapeProfileReels(clean, "tiktok", 5, 365, false);
    } else {
      // Instagram: uses web API + cookies (same as collect pipeline)
      videos = await scrapeInstagramProfileReels(clean, 5, 365);
    }

    if (videos.length === 0) {
      return NextResponse.json({ found: false, error: "Perfil não encontrado ou sem reels públicos recentes" });
    }
    const avgViews = Math.round(videos.reduce((s, v) => s + v.views, 0) / videos.length);
    return NextResponse.json({ found: true, videosFound: videos.length, avgViews });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // Give a clearer hint if cookies are missing
    const hint = platform === "instagram" && (msg.includes("cookie") || msg.includes("Cookie") || msg.includes("403") || msg.includes("401"))
      ? `${msg} — Configura os cookies em Configurações → Criadores → Login do Instagram`
      : msg;
    return NextResponse.json({ found: false, error: hint });
  }
}
