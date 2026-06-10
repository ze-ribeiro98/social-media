import { NextResponse } from "next/server";
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from "fs";
import path from "path";
import { spawn } from "child_process";
import { renderJobs, type RenderJob } from "@/lib/render-jobs";

const SESSIONS_DIR = path.join(process.cwd(), "..", "data", "hyperframes", "sessions");

function extractRootDuration(html: string, fallback = 10): number {
  // Match data-duration on root composition element (attributes may span multiple lines)
  const compMatch = html.match(/data-composition-id="[^"]*"[\s\S]{0,300}?data-duration="([\d.]+)"/);
  if (compMatch) return parseFloat(compMatch[1]);
  const rev = html.match(/data-duration="([\d.]+)"[\s\S]{0,300}?data-composition-id="[^"]*"/);
  if (rev) return parseFloat(rev[1]);
  // First numeric data-duration in file (usually the root)
  const any = html.match(/data-duration="([\d.]+)"/);
  if (any) return parseFloat(any[1]);
  return fallback;
}

function patchBeatHtml(html: string, beatDuration: number): string {
  // 1. Replace unresolvable CSS font variables with concrete font stacks
  html = html
    .replace(/var\(--font-display\)/g, "'Montserrat', 'Arial Black', sans-serif")
    .replace(/var\(--font-body\)/g,    "'Inter', 'Arial', sans-serif")
    .replace(/var\(--font-mono\)/g,    "'JetBrains Mono', 'Courier New', monospace")
    .replace(/var\(--font-[^)]+\)/g,   "'Inter', sans-serif");

  // 2. Remove external GSAP CDN scripts — HyperFrames provides its own bundled GSAP
  html = html.replace(/<script[^>]+src="[^"]*gsap[^"]*"[^>]*><\/script>/gi, '');

  // 3. Fix optional catch binding (catch {} without variable — unsupported in older Chromium)
  html = html.replace(/\bcatch\s*\{/g, 'catch (_e) {');

  // 4. Register a GSAP master timeline with HyperFrames so it can seek/control the composition.
  //    Without window.__timelines HyperFrames cannot determine duration from GSAP-animated beats.
  const timelineShim = `  <script>
  (function () {
    function _hfRegister() {
      if (typeof gsap === 'undefined') return;
      var tl = gsap.timeline({ paused: true });
      tl.to({}, { duration: ${beatDuration}, ease: 'none' });
      window.__timelines = window.__timelines || [];
      window.__timelines.push(tl);
    }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', _hfRegister);
    } else {
      _hfRegister();
    }
  })();
  </script>`;
  html = html.replace('</body>', timelineShim + '\n</body>');

  return html;
}

function buildIndexHtml(
  beats: string[],
  beatMeta: Array<{ start: number; duration: number }>,
  totalDuration: number,
): string {
  const compositionsHtml = beats
    .map((beat, i) => {
      const { start, duration } = beatMeta[i];
      return `  <template data-composition-src="compositions/${beat}" data-start="${start}" data-duration="${duration}"></template>`;
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="pt">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=1080, height=1920" />
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 1080px; height: 1920px; overflow: hidden; background: #000; }
  </style>
</head>
<body>
  <div id="root" data-composition-id="main" data-width="1080" data-height="1920" data-duration="${totalDuration}">
${compositionsHtml}
  </div>
</body>
</html>`;
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ sid: string }> }
) {
  const { sid } = await params;
  const sessionDir = path.join(SESSIONS_DIR, sid);

  if (!existsSync(sessionDir)) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const compositionsDir = path.join(sessionDir, "compositions");
  if (!existsSync(compositionsDir)) {
    return NextResponse.json({ error: "Gera as composições primeiro (Build)" }, { status: 400 });
  }

  const beats = readdirSync(compositionsDir)
    .filter(f => f.endsWith(".html"))
    .sort((a, b) => {
      const na = parseInt(a.match(/\d+/)?.[0] || "0");
      const nb = parseInt(b.match(/\d+/)?.[0] || "0");
      return na - nb;
    });

  if (!beats.length) {
    return NextResponse.json({ error: "Nenhuma composição encontrada" }, { status: 400 });
  }

  // Patch each beat HTML and compute accurate timing metadata
  let totalDuration = 0;
  const beatMeta: Array<{ start: number; duration: number }> = [];

  for (const beat of beats) {
    const beatPath = path.join(compositionsDir, beat);
    const raw = readFileSync(beatPath, "utf-8");
    const duration = extractRootDuration(raw);
    beatMeta.push({ start: totalDuration, duration });
    totalDuration += duration;

    const patched = patchBeatHtml(raw, duration);
    if (patched !== raw) writeFileSync(beatPath, patched, "utf-8");
  }

  // Write index.html with correct data-duration on the main composition root
  const indexHtml = buildIndexHtml(beats, beatMeta, totalDuration);
  writeFileSync(path.join(sessionDir, "index.html"), indexHtml, "utf-8");

  const rendersDir = path.join(sessionDir, "renders");
  mkdirSync(rendersDir, { recursive: true });
  const outputPath = path.join(rendersDir, "video.mp4");

  const jobId = crypto.randomUUID();
  const job: RenderJob = { status: "running", percent: 0, error: null, outputPath, sid };
  renderJobs.set(jobId, job);

  // Spawn hyperframes render
  const hfBin = path.join(process.cwd(), "node_modules", ".bin", "hyperframes");
  const proc = spawn(hfBin, [
    "render",
    "--output", outputPath,
    "--resolution", "portrait",
    "--quiet",
    sessionDir,
  ], { cwd: sessionDir });

  let stderr = "";

  proc.stdout.on("data", (chunk: Buffer) => {
    const line = chunk.toString();
    const m = line.match(/(\d+)%/) || line.match(/frame[:\s]+(\d+)/i);
    if (m) {
      job.percent = Math.min(99, parseInt(m[1]));
    }
  });

  proc.stderr.on("data", (chunk: Buffer) => {
    stderr += chunk.toString();
    const m = chunk.toString().match(/(\d+)%/);
    if (m) job.percent = Math.min(99, parseInt(m[1]));
  });

  proc.on("close", (code) => {
    if (code === 0) {
      job.status = "done";
      job.percent = 100;
    } else {
      job.status = "error";
      job.error = `Render falhou (código ${code}).\n\n${stderr.slice(-3000)}`;
    }
  });

  proc.on("error", (err) => {
    job.status = "error";
    job.error = `Não foi possível iniciar o render: ${err.message}\n\nInstala o HyperFrames: npm install hyperframes\nRequer também ffmpeg e Chrome.`;
  });

  return NextResponse.json({ jobId });
}
