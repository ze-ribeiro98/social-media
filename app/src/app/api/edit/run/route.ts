/**
 * POST /api/edit/run
 * Body: { briefId, stages?: EditPipelineStage[] }
 * SSE stream: each line is a JSON event { type: "log"|"stage"|"done"|"error", ... }
 *
 * Default stages: ["transcribe", "preview"]
 * Never auto-runs "final" — requires explicit approve first.
 */

import { NextRequest } from "next/server";
import {
  readEditState,
  advanceState,
  stageTranscribe,
  stagePreview,
  stageFinal,
  editWorkdir,
} from "@/lib/edit-pipeline";
import { readBriefDocument, writeBriefDocument } from "@/lib/briefs";
import type { EditPipelineStage } from "@/lib/types";
import fs from "fs";
import path from "path";

type RunStage = "transcribe" | "preview" | "final";

export const dynamic = "force-dynamic";
export const maxDuration = 600;

function sseEvent(obj: Record<string, unknown>): string {
  return `data: ${JSON.stringify(obj)}\n\n`;
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const { briefId, stages: requestedStages } = body as {
    briefId?: string;
    stages?: RunStage[];
  };

  if (!briefId) {
    return new Response("briefId required", { status: 400 });
  }

  const doc = await readBriefDocument(briefId);
  if (!doc) return new Response("brief not found", { status: 404 });

  const stages: RunStage[] = (requestedStages ?? ["transcribe", "preview"]).filter(
    (s) => s !== "final",
  );

  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: Record<string, unknown>) => {
        controller.enqueue(new TextEncoder().encode(sseEvent(obj)));
      };

      const log = (line: string) => send({ type: "log", line });

      for (const stage of stages) {
        send({ type: "stage", stage });

        let result: { ok: boolean; error?: string; [k: string]: unknown };

        if (stage === "transcribe") {
          result = await stageTranscribe(briefId, log);
        } else if (stage === "preview") {
          result = await stagePreview(briefId, log);
        } else {
          // final
          const state = readEditState(briefId);
          if (state.stage !== "approved") {
            result = { ok: false, error: "Approve first before running final render" };
          } else {
            result = await stageFinal(briefId, log);
          }
        }

        if (!result.ok) {
          const errStage: EditPipelineStage = stage === "transcribe" ? "transcribed" : stage === "preview" ? "preview" : "final";
          const errState = advanceState(briefId, errStage, result.error ?? "unknown error");
          await writeBriefDocument({ ...doc, editPipeline: errState });
          send({ type: "error", stage, error: result.error });
          controller.close();
          return;
        }

        // Map run stage name to pipeline state stage
        const stateStage: EditPipelineStage =
          stage === "transcribe" ? "transcribed" :
          stage === "preview" ? "preview" :
          "final";

        const newState = advanceState(briefId, stateStage);
        const updatedDoc = { ...doc, editPipeline: newState };
        await writeBriefDocument(updatedDoc);

        send({ type: "stage_done", stage, ...result });
      }

      send({ type: "done" });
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
