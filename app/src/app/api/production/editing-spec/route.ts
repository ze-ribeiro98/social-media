import { NextResponse } from "next/server";
import { generateEditingSpecV2 } from "@/lib/claude";
import { renderEditingSpecMarkdown } from "@/lib/editing-spec";
import { buildSectionParamsFromDoc } from "@/lib/production-inputs";
import { readBriefDocument, writeBriefDocument } from "@/lib/briefs";
import { buildEditingTemplateCatalogContext } from "@/lib/template-catalog";

export const maxDuration = 300;

/**
 * POST /api/production/editing-spec — Secção B (JSON estruturado + markdown
 * derivado). Exige finalScript guardado. Pode correr em paralelo com a Secção A;
 * se o filming guide já existir, usa-o para os nomes de cena.
 */
export async function POST(request: Request) {
  const body = (await request.json()) as { briefId?: string; userHint?: string };
  if (!body.briefId) return NextResponse.json({ error: "briefId em falta" }, { status: 400 });

  const doc = readBriefDocument(body.briefId);
  if (!doc) return NextResponse.json({ error: "Brief não encontrado" }, { status: 404 });

  try {
    const params = buildSectionParamsFromDoc(doc);
    const json = await generateEditingSpecV2({
      ...params,
      template: body.userHint?.trim()
        ? {
            ...params.template,
            editingSpecInstructions: `${params.template.editingSpecInstructions}\n\nFOCO ADICIONAL DO UTILIZADOR (prioritário):\n${body.userHint.trim()}`,
          }
        : params.template,
      filmingGuide: doc.filmingGuide?.current,
      templateCatalog: buildEditingTemplateCatalogContext(),
    });
    const markdown = renderEditingSpecMarkdown(json);

    // Reler antes de escrever: a Secção A pode ter terminado entretanto (geração paralela)
    const fresh = readBriefDocument(body.briefId) ?? doc;
    const history = fresh.editingSpec?.history ?? [];
    fresh.editingSpec = {
      currentJson: json,
      currentMarkdown: markdown,
      history: [
        ...history,
        {
          version: history.length + 1,
          timestamp: new Date().toISOString(),
          content: { json, markdown },
        },
      ],
    };
    writeBriefDocument(fresh);

    return NextResponse.json({ editingSpec: { json, markdown } });
  } catch (err) {
    console.error("[/api/production/editing-spec] Error:", err);
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: msg.includes("Script Final") ? 400 : 500 });
  }
}
