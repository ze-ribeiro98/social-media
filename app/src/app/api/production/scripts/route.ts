import { NextResponse } from "next/server";
import { v4 as uuid } from "uuid";
import { generateScriptVersions } from "@/lib/claude";
import { readBrandProfile } from "@/lib/csv";
import { readProductionTemplate } from "@/lib/production-template";
import { buildCategoryGroups, gatherInspiration } from "@/lib/production-inputs";
import { writeBriefDocument } from "@/lib/briefs";
import type { BriefDocument } from "@/lib/types";

export const maxDuration = 300;

/**
 * POST /api/production/scripts — Secção 0: gera as 3 versões de script e cria
 * o BriefDocument draft. As Secções A/B só desbloqueiam após guardar o Script Final.
 */
export async function POST(request: Request) {
  let body: {
    mode?: "com-script" | "do-zero";
    scriptContent?: string;
    scriptTitle?: string;
    briefHint?: string;
    categories: string[];
    platform: "instagram" | "tiktok" | "both";
    targetDuration: string;
    onlyStructured: boolean;
    creativityLevel?: "fiel" | "equilibrado" | "criativo";
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload inválido" }, { status: 400 });
  }

  const mode = body.mode ?? "com-script";
  if (mode === "do-zero" && !body.briefHint?.trim()) {
    return NextResponse.json({ error: "briefHint é obrigatório no modo Do Zero" }, { status: 400 });
  }
  if (mode === "com-script" && !body.scriptContent?.trim()) {
    return NextResponse.json({ error: "scriptContent é obrigatório" }, { status: 400 });
  }
  if (!body.categories?.length) {
    return NextResponse.json({ error: "Seleciona pelo menos uma categoria" }, { status: 400 });
  }

  const categoryGroups = buildCategoryGroups(body.categories, body.onlyStructured);
  if (categoryGroups.length === 0) {
    return NextResponse.json(
      { error: "Sem vídeos analisados nas categorias selecionadas. Tenta desligar o filtro de structured analysis." },
      { status: 400 }
    );
  }

  const scriptTitle =
    mode === "do-zero" ? `Do Zero — ${body.briefHint!.slice(0, 50)}` : body.scriptTitle ?? "";

  let scriptVersions: [string, string, string];
  try {
    scriptVersions = await generateScriptVersions({
      mode,
      scriptTitle: body.scriptTitle,
      scriptContent: body.scriptContent,
      briefHint: body.briefHint,
      brandProfile: readBrandProfile(),
      template: readProductionTemplate(),
      targetDuration: body.targetDuration,
      platform: body.platform,
      creativityLevel: body.creativityLevel ?? "equilibrado",
      categoryGroups,
      inspirationVideos: gatherInspiration(),
    });
  } catch (err) {
    console.error("[/api/production/scripts] Error:", err);
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }

  const videosUsed = categoryGroups.reduce((sum, g) => sum + g.videos.length, 0);

  const doc: BriefDocument = {
    schemaVersion: 2,
    id: uuid(),
    dateGenerated: new Date().toISOString(),
    scriptTitle,
    categoriesUsed: JSON.stringify(body.categories),
    videosUsed,
    targetDuration: body.targetDuration,
    platform: body.platform,
    mode,
    ...(mode === "do-zero" ? { briefHint: body.briefHint } : {}),
    creativityLevel: body.creativityLevel ?? "equilibrado",
    onlyStructured: body.onlyStructured,
    readyForVideo: false,
    scriptVersions,
  };
  writeBriefDocument(doc);

  return NextResponse.json({ id: doc.id, scriptTitle, scriptVersions, videosUsed });
}
