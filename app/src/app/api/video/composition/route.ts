import { NextResponse } from "next/server";
import { readProductionBriefs, readRefinements } from "@/lib/csv";
import type { ProductionBrief, ProductionRefinement } from "@/lib/types";

// Parse video clips from shot table (MP4 only — not audio)
function parseVideoTable(filmingGuide: string): string[] {
  const tableStart = filmingGuide.indexOf("| Nome do Ficheiro");
  if (tableStart === -1) return [];
  const lines = filmingGuide.slice(tableStart).split("\n");
  const files: string[] = [];
  for (const line of lines) {
    if (!line.startsWith("|") || line.includes("---") || line.includes("Nome do Ficheiro")) continue;
    const cols = line.split("|").map((c) => c.trim()).filter(Boolean);
    const name = cols[0]?.replace(/`/g, "").trim();
    if (name && /\.(mp4|mov|webm)$/i.test(name)) files.push(name);
  }
  return [...new Set(files)];
}

function editingSpecToHtml(brief: ProductionBrief | (ProductionBrief & { latestRefinement?: ProductionRefinement }), footage: Record<string, string>): string {
  const source = (brief as { latestRefinement?: ProductionRefinement }).latestRefinement ?? brief;
  const editingSpec = source.editingSpec || "";
  const scriptTitle = brief.scriptTitle || "Vídeo";
  const platform = brief.platform || "instagram";
  const width = platform === "tiktok" ? 1080 : 1080;
  const height = platform === "tiktok" ? 1920 : 1920;

  // Parse scenes from editingSpec
  const lines = editingSpec.split("\n");
  const elements: string[] = [];
  let currentScene: Record<string, string> = {};

  const flush = () => {
    if (!currentScene.src) return;
    const start = currentScene["data-start"] || "0";
    const duration = currentScene["data-duration"] || "5";
    const track = currentScene["data-track-index"] || "0";
    const src = footage[currentScene.src] || currentScene.src;

    if (currentScene.src.match(/\.(mp3|wav|aac|m4a)$/i)) {
      const vol = currentScene["data-volume"] || "1.0";
      elements.push(`  <audio data-start="${start}" data-duration="${duration}" data-track-index="${track}" data-volume="${vol}" src="${src}"></audio>`);
    } else {
      elements.push(`  <video data-start="${start}" data-duration="${duration}" data-track-index="${track}" src="${src}" muted playsinline></video>`);
    }

    if (currentScene.textOverlay) {
      const tStart = currentScene.textStart || start;
      const tDuration = currentScene.textDuration || duration;
      const pos = currentScene.textPosition || "bottom";
      const posStyle = pos === "bottom" ? "bottom:80px;left:0;right:0;text-align:center;" : pos === "top" ? "top:80px;left:0;right:0;text-align:center;" : "top:50%;left:0;right:0;text-align:center;transform:translateY(-50%);";
      elements.push(`  <h2 class="clip" data-start="${tStart}" data-duration="${tDuration}" data-track-index="2" style="position:absolute;${posStyle}font-size:48px;font-weight:bold;color:white;text-shadow:2px 2px 4px rgba(0,0,0,0.8);padding:0 40px;">${currentScene.textOverlay}</h2>`);
    }

    currentScene = {};
  };

  for (const line of lines) {
    const trimmed = line.trim();

    const startMatch = trimmed.match(/data-start[=:]\s*"?([\d.]+)"?/i);
    const durMatch = trimmed.match(/data-duration[=:]\s*"?([\d.]+)"?/i);
    const trackMatch = trimmed.match(/data-track-index[=:]\s*"?(\d+)"?/i);
    const srcMatch = trimmed.match(/src[=:]\s*"?([^\s"]+\.[a-z0-9]+)"?/i);
    const audioMatch = trimmed.match(/^-?\s*audio:\s*([^\s,]+)/i);
    const volMatch = trimmed.match(/data-volume[=:]\s*"?([\d.]+)"?/i);
    const textMatch = trimmed.match(/^-?\s*text-overlay:\s*"?([^"|]+)"?/i);
    const textPosMatch = trimmed.match(/position[=:]\s*"?(\w+)"?/i);
    const textStartMatch = trimmed.match(/data-start[=:]\s*"?([\d.]+)"?\s+data-duration/i);
    const textDurMatch = trimmed.match(/data-duration[=:]\s*"?([\d.]+)"?/i);

    if (startMatch && (srcMatch || audioMatch)) {
      flush();
      currentScene["data-start"] = startMatch[1];
      if (durMatch) currentScene["data-duration"] = durMatch[1];
      if (trackMatch) currentScene["data-track-index"] = trackMatch[1];
      if (srcMatch) currentScene.src = srcMatch[1];
      if (audioMatch) currentScene.src = audioMatch[1];
      if (volMatch) currentScene["data-volume"] = volMatch[1];
    } else if (srcMatch && !currentScene.src) {
      currentScene.src = srcMatch[1];
      if (startMatch) currentScene["data-start"] = startMatch[1];
      if (durMatch) currentScene["data-duration"] = durMatch[1];
      if (trackMatch) currentScene["data-track-index"] = trackMatch[1];
    } else if (textMatch) {
      currentScene.textOverlay = textMatch[1].trim();
      if (textPosMatch) currentScene.textPosition = textPosMatch[1];
      if (textStartMatch) currentScene.textStart = textStartMatch[1];
      if (textDurMatch) currentScene.textDuration = textDurMatch[1];
    } else if (audioMatch && !currentScene.src) {
      flush();
      currentScene.src = audioMatch[1];
      if (startMatch) currentScene["data-start"] = startMatch[1];
      if (durMatch) currentScene["data-duration"] = durMatch[1];
      if (volMatch) currentScene["data-volume"] = volMatch[1];
      currentScene["data-track-index"] = trackMatch?.[1] || "2";
    }
  }
  flush();

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${scriptTitle}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background: #000; width: ${width}px; height: ${height}px; overflow: hidden; position: relative; }
    #root { width: ${width}px; height: ${height}px; position: relative; overflow: hidden; }
    video { width: 100%; height: 100%; object-fit: cover; position: absolute; top: 0; left: 0; }
    .clip { position: absolute; }
  </style>
</head>
<body>
  <div id="root" data-composition-id="${brief.id}" data-start="0" data-width="${width}" data-height="${height}">
${elements.join("\n")}
  </div>
</body>
</html>`;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const briefId = searchParams.get("briefId");

  if (!briefId) return NextResponse.json({ error: "briefId required" }, { status: 400 });

  const briefs = readProductionBriefs();
  const brief = briefs.find((b) => b.id === briefId);
  if (!brief) return NextResponse.json({ error: "Brief not found" }, { status: 404 });

  const refinements = readRefinements(briefId);
  const latestRefinement = refinements.sort((a, b) => b.version - a.version)[0];
  const briefWithLatest = latestRefinement ? { ...brief, latestRefinement } : brief;

  // No footage URLs at preview time — show placeholders
  const footage: Record<string, string> = {};
  const html = editingSpecToHtml(briefWithLatest, footage);

  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
