import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { readBriefDocument, writeBriefDocument } from "@/lib/briefs";
import type { BriefClip, EditingElement } from "@/lib/types";
import { nanoid } from "nanoid";

export const dynamic = "force-dynamic";

/** Mesmo esquema de sanitização dos paths usado nas rotas de render. */
function safeSegment(s: string) {
  return s.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 64);
}

/** Cria um BriefClip pendente a partir de um elemento da Secção B. */
function pendingClip(el: EditingElement): BriefClip {
  return { id: nanoid(8), elementId: el.id, status: "pending", format: "mov" };
}

/** GET /api/clips?briefId=<id> — list clips for a brief */
export async function GET(request: NextRequest) {
  const briefId = request.nextUrl.searchParams.get("briefId");
  if (!briefId) return NextResponse.json({ error: "briefId obrigatório" }, { status: 400 });

  const doc = await readBriefDocument(briefId);
  if (!doc) return NextResponse.json({ error: "Brief não encontrado" }, { status: 404 });

  return NextResponse.json({ clips: doc.clips ?? [] });
}

/** POST /api/clips — import all elements from editingSpec as pending BriefClips */
export async function POST(request: NextRequest) {
  const { briefId } = await request.json().catch(() => ({}));
  if (!briefId) return NextResponse.json({ error: "briefId obrigatório" }, { status: 400 });

  const doc = await readBriefDocument(briefId);
  if (!doc) return NextResponse.json({ error: "Brief não encontrado" }, { status: 404 });
  if (!doc.editingSpec?.currentJson) {
    return NextResponse.json({ error: "Secção B ainda não foi gerada" }, { status: 400 });
  }

  const elements = doc.editingSpec.currentJson.elements;
  const existingClips = doc.clips ?? [];
  const existingElementIds = new Set(existingClips.map((c) => c.elementId));

  const newClips: BriefClip[] = elements
    .filter((el) => !existingElementIds.has(el.id))
    .map(pendingClip);

  const updatedDoc = { ...doc, clips: [...existingClips, ...newClips] };
  await writeBriefDocument(updatedDoc);

  return NextResponse.json({ clips: updatedDoc.clips, imported: newClips.length });
}

/**
 * DELETE /api/clips?briefId=<id> — re-push do zero: apaga TODOS os clips do
 * brief + os ficheiros renderizados em disco, e re-importa de fresco a partir
 * da Secção B (editingSpec).
 */
export async function DELETE(request: NextRequest) {
  const briefId =
    request.nextUrl.searchParams.get("briefId") ||
    (await request.json().catch(() => ({}))).briefId;
  if (!briefId) return NextResponse.json({ error: "briefId obrigatório" }, { status: 400 });

  const doc = await readBriefDocument(briefId);
  if (!doc) return NextResponse.json({ error: "Brief não encontrado" }, { status: 404 });
  if (!doc.editingSpec?.currentJson) {
    return NextResponse.json({ error: "Secção B ainda não foi gerada" }, { status: 400 });
  }

  // Apagar ficheiros renderizados deste brief (órfãos após o reset).
  const briefDir = path.join(process.cwd(), "public", "remotion-output", safeSegment(briefId));
  fs.rmSync(briefDir, { recursive: true, force: true });

  // Re-import do zero a partir da Secção B.
  const newClips: BriefClip[] = doc.editingSpec.currentJson.elements.map(pendingClip);
  await writeBriefDocument({ ...doc, clips: newClips });

  return NextResponse.json({ clips: newClips, imported: newClips.length });
}

/** PATCH /api/clips — update a specific clip */
export async function PATCH(request: NextRequest) {
  const { briefId, clipId, patch } = await request.json().catch(() => ({}));
  if (!briefId || !clipId || !patch) {
    return NextResponse.json({ error: "briefId, clipId e patch obrigatórios" }, { status: 400 });
  }

  const doc = await readBriefDocument(briefId);
  if (!doc) return NextResponse.json({ error: "Brief não encontrado" }, { status: 404 });

  const clips = (doc.clips ?? []).map((c) => (c.id === clipId ? { ...c, ...patch } : c));
  await writeBriefDocument({ ...doc, clips });

  return NextResponse.json({ clip: clips.find((c) => c.id === clipId) });
}
