/**
 * POST /api/edit/approve
 * Body: { briefId }
 * Marks the brief as approved → stage "approved".
 * The /api/edit/run endpoint checks this before allowing "final" stage.
 */

import { NextRequest, NextResponse } from "next/server";
import { advanceState } from "@/lib/edit-pipeline";
import { readBriefDocument, writeBriefDocument } from "@/lib/briefs";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const { briefId } = await req.json().catch(() => ({}));
  if (!briefId) return NextResponse.json({ error: "briefId required" }, { status: 400 });

  const doc = await readBriefDocument(briefId);
  if (!doc) return NextResponse.json({ error: "brief not found" }, { status: 404 });

  const state = advanceState(briefId, "approved");
  await writeBriefDocument({ ...doc, editPipeline: state });

  return NextResponse.json({ ok: true, state });
}
