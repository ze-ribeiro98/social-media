import { NextResponse } from "next/server";
import { generateFilmingGuideV2 } from "@/lib/claude";
import { buildSectionParamsFromDoc } from "@/lib/production-inputs";
import { readBriefDocument, writeBriefDocument } from "@/lib/briefs";

export const maxDuration = 300;

/**
 * POST /api/production/filming-guide — Secção A. Exige finalScript guardado.
 * Pode correr em paralelo com /api/production/editing-spec.
 */
export async function POST(request: Request) {
  const body = (await request.json()) as { briefId?: string };
  if (!body.briefId) return NextResponse.json({ error: "briefId em falta" }, { status: 400 });

  const doc = readBriefDocument(body.briefId);
  if (!doc) return NextResponse.json({ error: "Brief não encontrado" }, { status: 404 });

  try {
    const params = buildSectionParamsFromDoc(doc);
    const filmingGuide = await generateFilmingGuideV2(params);

    // Reler antes de escrever: a Secção B pode ter terminado entretanto (geração paralela)
    const fresh = readBriefDocument(body.briefId) ?? doc;
    const history = fresh.filmingGuide?.history ?? [];
    fresh.filmingGuide = {
      current: filmingGuide,
      history: [
        ...history,
        { version: history.length + 1, timestamp: new Date().toISOString(), content: filmingGuide },
      ],
    };
    writeBriefDocument(fresh);

    return NextResponse.json({ filmingGuide });
  } catch (err) {
    console.error("[/api/production/filming-guide] Error:", err);
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: msg.includes("Script Final") ? 400 : 500 });
  }
}
