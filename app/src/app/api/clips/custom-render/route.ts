/**
 * POST /api/clips/custom-render
 * Body: { briefId, clipId } | { tsx, durationInFrames, format?, outputFilename? }
 *
 * Two modes:
 *  1. briefId+clipId — reads clip.customTsx from the doc, renders, updates status
 *  2. tsx (ad-hoc) — renders the given TSX without touching any brief doc
 *
 * Mechanism:
 *  - Writes the TSX to app/remotion-custom/Generated.tsx (mutex via in-process lock)
 *  - Spawns: npx remotion render remotion-custom/entry.tsx Custom --props=... --output=...
 *  - On failure, feeds stderr to Claude for ONE auto-repair attempt
 *  - On success, returns the public URL of the output file
 */

import { NextRequest, NextResponse } from "next/server";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import Anthropic from "@anthropic-ai/sdk";
import { readBriefDocument, writeBriefDocument } from "@/lib/briefs";
import { renderConcurrency } from "@/lib/remotion-options";
import { buildDesignRules } from "@/lib/design-rules";
import { readBrandIdentity, brandRenderProps } from "@/lib/brand-identity";
import type { BriefClip } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const APP_DIR = process.cwd();
const GENERATED_TSX = path.join(APP_DIR, "remotion-custom", "Generated.tsx");
const ENTRY_PATH = "remotion-custom/entry.tsx";
const COMPOSITION_ID = "Custom";
const PUBLIC_OUTPUT = path.join(APP_DIR, "public", "remotion-output");

// In-process mutex — only one custom render at a time
let renderLock = false;

function sanitizeSegment(s: string) {
  return s.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 64);
}

/**
 * Runs the Remotion CLI render command.
 * Returns { success, stdout, stderr }.
 */
function runRemotionRender(
  outputPath: string,
  durationInFrames: number,
  format: "mov" | "mp4" | "webm",
  inputProps: Record<string, unknown> = {},
): Promise<{ success: boolean; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const propsJson = JSON.stringify(inputProps);
    const codec = format === "mov" ? "prores" : format === "webm" ? "vp8" : "h264";

    const args = [
      "remotion",
      "render",
      ENTRY_PATH,
      COMPOSITION_ID,
      "--output",
      outputPath,
      "--codec",
      codec,
      "--duration-in-frames",
      String(durationInFrames),
      "--concurrency",
      String(renderConcurrency()),
      // WebGL/three.js (caso o custom TSX use 3D) precisa do backend angle.
      "--gl",
      "angle",
      "--props",
      propsJson,
    ];

    // Overlays transparentes (mov/webm) exigem frames PNG para preservar alpha.
    if (format === "mov") {
      args.push("--prores-profile", "4444", "--image-format", "png");
    } else if (format === "webm") {
      args.push("--pixel-format", "yuva420p", "--image-format", "png");
    }

    const proc = spawn("npx", args, { cwd: APP_DIR });
    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (d: Buffer) => { stdout += d.toString(); });
    proc.stderr.on("data", (d: Buffer) => { stderr += d.toString(); });

    proc.on("close", (code) => {
      resolve({ success: code === 0, stdout, stderr });
    });
    proc.on("error", (err) => {
      resolve({ success: false, stdout, stderr: stderr + "\n" + err.message });
    });
  });
}

/**
 * Asks Claude to fix a TSX compile/render error.
 * Returns corrected TSX or null.
 */
async function autoRepairTsx(
  originalTsx: string,
  errorOutput: string,
  apiKey: string,
): Promise<string | null> {
  const client = new Anthropic({ apiKey });

  const systemPrompt = `You are a Remotion TSX expert. The user has a Remotion component that failed to compile or render. Fix it.

CONSTRAINTS:
- Only import from "remotion" and "react"
- No fetch, fs, or Node.js APIs inside the component
- Export MUST be named "GeneratedComposition"
- Component must be a valid React functional component
- No external assets unless using staticFile() from remotion
- Must work at 1080×1920 @30fps
- TRANSPARENT OVERLAY: the root must be transparent (<AbsoluteFill style={{ backgroundColor: "transparent" }}>). NEVER fill the whole frame with an opaque color — this is composited over live footage. Keep the existing transparency.
- Preserve the DESIGN RULES below (springs, stagger, materials, brand palette, Space Grotesk) while fixing the error.
- Respond ONLY with the corrected TSX code, no explanation

${buildDesignRules(readBrandIdentity())}`;

  const resp = await client.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 4096,
    system: systemPrompt,
    messages: [
      {
        role: "user",
        content: `Fix this Remotion component. The error was:\n\n${errorOutput.slice(0, 2000)}\n\nOriginal TSX:\n\n${originalTsx}`,
      },
    ],
  });

  const text = resp.content
    .filter((b) => b.type === "text")
    .map((b) => (b as { type: "text"; text: string }).text)
    .join("");

  // Strip markdown code fences if present
  const stripped = text.replace(/^```(?:tsx|typescript|ts)?\n?/m, "").replace(/\n?```$/m, "").trim();
  return stripped || null;
}

export async function POST(request: NextRequest) {
  if (renderLock) {
    return NextResponse.json(
      { error: "Outro render custom está em curso. Tenta novamente em 30s." },
      { status: 429 },
    );
  }

  const body = await request.json().catch(() => ({}));
  const { briefId, clipId, tsx: adHocTsx, durationInFrames: adHocDuration = 90, format = "mov", outputFilename } = body;

  let tsx: string;
  let durationInFrames: number = adHocDuration;
  let doc = null;
  let clip = null;

  // Mode 1: from brief doc
  if (briefId && clipId) {
    doc = await readBriefDocument(briefId);
    if (!doc) return NextResponse.json({ error: "Brief não encontrado" }, { status: 404 });
    clip = (doc.clips ?? []).find((c: BriefClip) => c.id === clipId);
    if (!clip) return NextResponse.json({ error: "Clip não encontrado" }, { status: 404 });
    if (!clip.customTsx) return NextResponse.json({ error: "Clip não tem customTsx" }, { status: 400 });
    tsx = clip.customTsx;
    durationInFrames = clip.durationInFrames ?? 90;
  } else if (adHocTsx) {
    tsx = adHocTsx;
  } else {
    return NextResponse.json({ error: "Fornece briefId+clipId ou tsx" }, { status: 400 });
  }

  if (format !== "mov" && format !== "mp4" && format !== "webm") {
    return NextResponse.json({ error: "format deve ser 'mov', 'mp4' ou 'webm'" }, { status: 400 });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;

  // Determine output path
  const outDir = briefId
    ? path.join(PUBLIC_OUTPUT, sanitizeSegment(briefId))
    : PUBLIC_OUTPUT;
  fs.mkdirSync(outDir, { recursive: true });

  const outName = outputFilename
    ? sanitizeSegment(outputFilename)
    : `custom_${clipId || Date.now()}.${format}`;
  const outputPath = path.join(outDir, outName);
  // Cache-bust: caminho determinístico sobrescrito a cada render — força o
  // browser a buscar a versão nova no preview/download.
  const publicUrl = `/remotion-output/${briefId ? sanitizeSegment(briefId) + "/" : ""}${outName}?v=${Date.now()}`;

  renderLock = true;
  let currentTsx = tsx;
  let lastError = "";

  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      // Write Generated.tsx
      fs.writeFileSync(GENERATED_TSX, currentTsx, "utf-8");

      const { success, stderr, stdout } = await runRemotionRender(
        outputPath,
        durationInFrames,
        format as "mov" | "mp4" | "webm",
        // Injeta cor/fonte da marca — custom TSX lê via getInputProps() (useBrand).
        brandRenderProps(),
      );

      if (success) {
        // Update brief doc if in doc mode
        if (doc && clip) {
          const updatedClips = (doc.clips ?? []).map((c: BriefClip) =>
            c.id === clipId
              ? {
                  ...c,
                  status: "rendered" as const,
                  customTsx: currentTsx,
                  outputFile: publicUrl,
                  lastError: undefined,
                }
              : c,
          );
          await writeBriefDocument({ ...doc, clips: updatedClips });
        }
        return NextResponse.json({ success: true, url: publicUrl, tsx: currentTsx });
      }

      lastError = (stderr + "\n" + stdout).trim();

      // First failure — try auto-repair if we have an API key and it's attempt 0
      if (attempt === 0 && apiKey) {
        const repaired = await autoRepairTsx(currentTsx, lastError, apiKey);
        if (repaired) {
          currentTsx = repaired;
          continue;
        }
      }

      // Failed after repair attempt (or no API key)
      break;
    }

    // Write error to doc
    if (doc && clip) {
      const updatedClips = (doc.clips ?? []).map((c: BriefClip) =>
        c.id === clipId
          ? { ...c, lastError: lastError.slice(0, 500), customTsx: currentTsx }
          : c,
      );
      await writeBriefDocument({ ...doc, clips: updatedClips });
    }

    return NextResponse.json(
      { error: "Render falhou", details: lastError.slice(0, 1000), tsx: currentTsx },
      { status: 500 },
    );
  } finally {
    renderLock = false;
    // Restore stub so project compiles normally
    const stub = `// This file is auto-generated at render time by /api/clips/custom-render.\nimport { AbsoluteFill } from "remotion";\nexport const GeneratedComposition: React.FC = () => (\n  <AbsoluteFill style={{ backgroundColor: "transparent" }} />\n);\n`;
    try { fs.writeFileSync(GENERATED_TSX, stub, "utf-8"); } catch { /* ignore */ }
  }
}
