import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { readBriefDocument, writeBriefDocument } from "@/lib/briefs";
import { VALID_COMPOSITION_IDS } from "@/lib/template-catalog";
import { mediaOptionsForFormat, CHROMIUM_OPTIONS } from "@/lib/remotion-options";
import { brandRenderProps } from "@/lib/brand-identity";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const BUNDLE_DIR = path.join(process.cwd(), "remotion-bundle");
const PUBLIC_DIR = path.join(process.cwd(), "public", "remotion-output");

function safeSegment(s: string) {
  return s.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 64);
}

/**
 * POST /api/clips/render
 * Body: { briefId, clipId }
 * Renders the clip using Remotion and writes status back to the BriefDocument.
 */
export async function POST(request: NextRequest) {
  const { briefId, clipId } = await request.json().catch(() => ({}));
  if (!briefId || !clipId) {
    return NextResponse.json({ error: "briefId e clipId obrigatórios" }, { status: 400 });
  }

  const doc = await readBriefDocument(briefId);
  if (!doc) return NextResponse.json({ error: "Brief não encontrado" }, { status: 404 });

  const clip = (doc.clips ?? []).find((c) => c.id === clipId);
  if (!clip) return NextResponse.json({ error: "Clip não encontrado" }, { status: 404 });
  if (!clip.compositionId) {
    return NextResponse.json({ error: "Clip ainda não tem template gerado. Usa 'Gerar props' primeiro." }, { status: 400 });
  }
  if (!VALID_COMPOSITION_IDS.has(clip.compositionId)) {
    return NextResponse.json({ error: `compositionId inválido: ${clip.compositionId}` }, { status: 400 });
  }

  if (!fs.existsSync(path.join(BUNDLE_DIR, "index.html"))) {
    return NextResponse.json(
      { error: "Bundle Remotion não encontrado. Corre: npm run remotion:bundle" },
      { status: 400 },
    );
  }

  const format = clip.format ?? "webm";
  const briefDir = path.join(PUBLIC_DIR, safeSegment(briefId));
  fs.mkdirSync(briefDir, { recursive: true });

  const filename = `${safeSegment(clip.elementId)}_${clip.id}.${format}`;
  const outputPath = path.join(briefDir, filename);
  // Cache-bust: o ficheiro é sobrescrito no mesmo caminho a cada render. Sem o
  // ?v=<ts> o browser serve a versão antiga (preview muda, download fica igual).
  const publicUrl = `/remotion-output/${safeSegment(briefId)}/${filename}?v=${Date.now()}`;

  // Mark as rendering
  const markRendering = (doc.clips ?? []).map((c) =>
    c.id === clipId ? { ...c, status: "pending" as const, lastError: undefined } : c,
  );
  await writeBriefDocument({ ...doc, clips: markRendering });

  // Marca (accent/fonte) injetada; props por clip têm prioridade.
  const renderProps = { ...brandRenderProps(), ...(clip.inputProps ?? {}) };

  try {
    const { renderMedia, selectComposition } = await import("@remotion/renderer");

    const composition = await selectComposition({
      serveUrl: BUNDLE_DIR,
      id: clip.compositionId,
      inputProps: renderProps,
      chromiumOptions: CHROMIUM_OPTIONS,
    });

    await renderMedia({
      composition,
      serveUrl: BUNDLE_DIR,
      outputLocation: outputPath,
      inputProps: renderProps,
      chromiumOptions: CHROMIUM_OPTIONS,
      ...mediaOptionsForFormat(format),
    });

    const updatedClips = (doc.clips ?? []).map((c) =>
      c.id === clipId
        ? { ...c, status: "rendered" as const, outputFile: publicUrl, lastError: undefined }
        : c,
    );
    await writeBriefDocument({ ...doc, clips: updatedClips });

    return NextResponse.json({ success: true, url: publicUrl });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const updatedClips = (doc.clips ?? []).map((c) =>
      c.id === clipId ? { ...c, lastError: msg } : c,
    );
    await writeBriefDocument({ ...doc, clips: updatedClips });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
