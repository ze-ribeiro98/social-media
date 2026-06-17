import { NextResponse } from "next/server";
import { composeFinalScript } from "@/lib/claude";
import { readBrandProfile } from "@/lib/csv";
import { readBriefDocument, writeBriefDocument } from "@/lib/briefs";

export const maxDuration = 120;

/** PUT /api/production/final-script — guarda o Script Final escrito/editado pelo José. */
export async function PUT(request: Request) {
  const body = (await request.json()) as { briefId?: string; text?: string };
  if (!body.briefId) return NextResponse.json({ error: "briefId em falta" }, { status: 400 });
  if (!body.text?.trim()) return NextResponse.json({ error: "O Script Final está vazio" }, { status: 400 });

  const doc = readBriefDocument(body.briefId);
  if (!doc) return NextResponse.json({ error: "Brief não encontrado" }, { status: 404 });

  doc.finalScript = { text: body.text.trim(), savedAt: new Date().toISOString() };
  writeBriefDocument(doc);
  return NextResponse.json({ ok: true, finalScript: doc.finalScript });
}

/**
 * POST /api/production/final-script — assistência AI: compõe o Script Final a
 * partir das 3 versões segundo a instrução ("usa o hook da V1, o meio da V3…").
 * O resultado é guardado mas continua editável (re-guardar via PUT).
 */
export async function POST(request: Request) {
  const body = (await request.json()) as { briefId?: string; instruction?: string };
  if (!body.briefId) return NextResponse.json({ error: "briefId em falta" }, { status: 400 });
  if (!body.instruction?.trim()) {
    return NextResponse.json({ error: "Indica como combinar as versões" }, { status: 400 });
  }

  const doc = readBriefDocument(body.briefId);
  if (!doc) return NextResponse.json({ error: "Brief não encontrado" }, { status: 404 });
  if (!doc.scriptVersions) {
    return NextResponse.json({ error: "Este brief não tem as 3 versões de script" }, { status: 400 });
  }

  try {
    const text = await composeFinalScript({
      versions: doc.scriptVersions,
      instruction: body.instruction,
      scriptTitle: doc.scriptTitle,
      brandProfile: readBrandProfile(),
    });
    doc.finalScript = { text, savedAt: new Date().toISOString(), composedByAI: true };
    writeBriefDocument(doc);
    return NextResponse.json({ finalScript: doc.finalScript });
  } catch (err) {
    console.error("[/api/production/final-script] Error:", err);
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
