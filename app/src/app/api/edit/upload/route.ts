/**
 * POST /api/edit/upload
 * Multipart: field "briefId" + one or more "clips[]" files.
 * Saves clips to data/edits/<briefId>/uploads/, then concatenates with ffmpeg
 * into data/edits/<briefId>/source.mp4.
 * Updates BriefDocument.editPipeline.stage to "uploaded".
 */

import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { advanceState, concatClips, editWorkdir } from "@/lib/edit-pipeline";
import { readBriefDocument, writeBriefDocument } from "@/lib/briefs";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  const formData = await req.formData().catch(() => null);
  if (!formData) return NextResponse.json({ error: "multipart required" }, { status: 400 });

  const briefId = formData.get("briefId");
  if (!briefId || typeof briefId !== "string") {
    return NextResponse.json({ error: "briefId required" }, { status: 400 });
  }

  const files = formData.getAll("clips[]") as File[];
  if (!files.length) return NextResponse.json({ error: "no clips provided" }, { status: 400 });

  const doc = await readBriefDocument(briefId);
  if (!doc) return NextResponse.json({ error: "brief not found" }, { status: 404 });

  const wd = editWorkdir(briefId);
  const uploadsDir = path.join(wd, "uploads");
  fs.mkdirSync(uploadsDir, { recursive: true });

  const savedPaths: string[] = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const safeName = `clip_${String(i).padStart(3, "0")}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const dest = path.join(uploadsDir, safeName);
    const buf = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(dest, buf);
    savedPaths.push(dest);
  }

  // Concat into source.mp4 (collect stdout/stderr in-memory — no SSE here)
  const lines: string[] = [];
  const result = await concatClips(briefId, savedPaths, (l) => lines.push(l));

  if (!result.ok) {
    return NextResponse.json({ error: result.error, log: lines }, { status: 500 });
  }

  const state = advanceState(briefId, "uploaded");
  await writeBriefDocument({ ...doc, editPipeline: state });

  return NextResponse.json({
    ok: true,
    clips: savedPaths.length,
    outputFile: result.outputFile,
    log: lines,
  });
}
