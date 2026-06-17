/**
 * POST /api/clips/render-batch
 * Body: { briefId, clipIds?: string[] }
 * SSE stream — renders all generated clips sequentially.
 * clipIds is optional; if omitted, renders all clips with status "generated".
 * Each clip is rendered via the same @remotion/renderer path as /api/clips/render.
 */

import { NextRequest } from "next/server";
import fs from "fs";
import path from "path";
import { readBriefDocument, writeBriefDocument } from "@/lib/briefs";
import { VALID_COMPOSITION_IDS } from "@/lib/template-catalog";
import { mediaOptionsForFormat, CHROMIUM_OPTIONS } from "@/lib/remotion-options";
import { brandRenderProps } from "@/lib/brand-identity";
import type { BriefClip } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 600;

const BUNDLE_DIR = path.join(process.cwd(), "remotion-bundle");
const PUBLIC_DIR = path.join(process.cwd(), "public", "remotion-output");

function safeSegment(s: string) {
  return s.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 64);
}

function sseEvent(obj: Record<string, unknown>): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(obj)}\n\n`);
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const { briefId, clipIds } = body as { briefId?: string; clipIds?: string[] };

  if (!briefId) {
    return new Response("briefId required", { status: 400 });
  }

  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: Record<string, unknown>) => controller.enqueue(sseEvent(obj));

      const doc = await readBriefDocument(briefId);
      if (!doc) {
        send({ type: "error", error: "Brief não encontrado" });
        controller.close();
        return;
      }

      const allClips = doc.clips ?? [];
      const toRender = allClips.filter(
        (c: BriefClip) =>
          c.compositionId &&
          VALID_COMPOSITION_IDS.has(c.compositionId) &&
          (clipIds ? clipIds.includes(c.id) : c.status === "generated"),
      );

      if (!toRender.length) {
        send({ type: "done", rendered: 0, message: "Nenhum clip elegível para render" });
        controller.close();
        return;
      }

      if (!fs.existsSync(path.join(BUNDLE_DIR, "index.html"))) {
        send({ type: "error", error: "Bundle Remotion não encontrado. Corre: npm run remotion:bundle" });
        controller.close();
        return;
      }

      const { renderMedia, selectComposition } = await import("@remotion/renderer");
      const briefDir = path.join(PUBLIC_DIR, safeSegment(briefId));
      fs.mkdirSync(briefDir, { recursive: true });

      let rendered = 0;
      let failed = 0;

      for (const clip of toRender) {
        send({ type: "clip_start", clipId: clip.id, elementId: clip.elementId, index: rendered + failed + 1, total: toRender.length });

        const format = clip.format ?? "webm";
        const filename = `${safeSegment(clip.elementId)}_${clip.id}.${format}`;
        const outputPath = path.join(briefDir, filename);
        const publicUrl = `/remotion-output/${safeSegment(briefId)}/${filename}`;

        try {
          const renderProps = { ...brandRenderProps(), ...(clip.inputProps ?? {}) };
          const composition = await selectComposition({
            serveUrl: BUNDLE_DIR,
            id: clip.compositionId!,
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
            onProgress: ({ progress }) => {
              send({ type: "clip_progress", clipId: clip.id, progress: Math.round(progress * 100) });
            },
          });

          // Update clip in doc
          const freshDoc = await readBriefDocument(briefId);
          if (freshDoc) {
            const updatedClips = (freshDoc.clips ?? []).map((c: BriefClip) =>
              c.id === clip.id
                ? { ...c, status: "rendered" as const, outputFile: publicUrl, lastError: undefined }
                : c,
            );
            await writeBriefDocument({ ...freshDoc, clips: updatedClips });
          }

          rendered++;
          send({ type: "clip_done", clipId: clip.id, url: publicUrl });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          const freshDoc = await readBriefDocument(briefId);
          if (freshDoc) {
            const updatedClips = (freshDoc.clips ?? []).map((c: BriefClip) =>
              c.id === clip.id ? { ...c, lastError: msg.slice(0, 300) } : c,
            );
            await writeBriefDocument({ ...freshDoc, clips: updatedClips });
          }
          failed++;
          send({ type: "clip_error", clipId: clip.id, error: msg.slice(0, 300) });
        }
      }

      send({ type: "done", rendered, failed, total: toRender.length });
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
