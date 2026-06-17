import { NextRequest, NextResponse } from "next/server";
import { analyzeVideoStructured, uploadVideo } from "@/lib/gemini";
import { resolveInstagramPostUrl } from "@/lib/instagram-resolve";
import {
  createInspirationVideo,
  readInspirationVideos,
  updateInspirationVideo,
  writeInspirationVideos,
} from "@/lib/inspiration";

export const dynamic = "force-dynamic";
// Resolve + download + upload Gemini + análise pode demorar vários minutos.
export const maxDuration = 300;

export async function GET() {
  return NextResponse.json({ videos: readInspirationVideos() });
}

async function downloadVideo(url: string): Promise<{ buffer: Buffer; contentType: string }> {
  const resolved = await resolveInstagramPostUrl(url);

  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 60_000);
  try {
    const res = await fetch(resolved.videoUrl, {
      signal: abort.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
    });
    if (!res.ok) throw new Error(`Download falhou: ${res.status}`);
    return {
      buffer: Buffer.from(await res.arrayBuffer()),
      contentType: res.headers.get("content-type") || "video/mp4",
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(request: NextRequest) {
  let body: { url?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body JSON inválido" }, { status: 400 });
  }

  const url = body.url?.trim();
  if (!url || !/^https?:\/\//i.test(url)) {
    return NextResponse.json({ error: "URL inválido" }, { status: 400 });
  }

  const existing = readInspirationVideos();
  if (existing.some((v) => v.url === url)) {
    return NextResponse.json(
      { error: "Este URL já foi adicionado" },
      { status: 409 },
    );
  }

  // A análise é obrigatória e começa imediatamente após adicionar o URL.
  const video = createInspirationVideo(url);
  writeInspirationVideos([...existing, video]);

  try {
    updateInspirationVideo(video.id, { analysis_status: "analyzing" });
    const { buffer, contentType } = await downloadVideo(url);
    const uploaded = await uploadVideo(buffer, contentType);
    const analysis = await analyzeVideoStructured(uploaded.uri, uploaded.mimeType);
    const updated = updateInspirationVideo(video.id, {
      analysis_status: "ready",
      analysis,
      error: undefined,
    });
    return NextResponse.json({ video: updated });
  } catch (error) {
    const updated = updateInspirationVideo(video.id, {
      analysis_status: "failed",
      error: String(error),
    });
    return NextResponse.json(
      { video: updated, error: `Análise falhou: ${String(error)}` },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Parâmetro 'id' em falta" }, { status: 400 });
  }
  const videos = readInspirationVideos();
  const next = videos.filter((v) => v.id !== id);
  if (next.length === videos.length) {
    return NextResponse.json({ error: "Vídeo não encontrado" }, { status: 404 });
  }
  writeInspirationVideos(next);
  return NextResponse.json({ success: true });
}
