import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { readBriefDocument, writeBriefDocument } from "@/lib/briefs";
import { refineEditingSpecJson } from "@/lib/claude";
import { renderEditingSpecMarkdown } from "@/lib/editing-spec";
import { buildEditingTemplateCatalogContext } from "@/lib/template-catalog";
import { readBrandIdentity } from "@/lib/brand-identity";

export const maxDuration = 300;

const ANTI_SLOP_BRIEF = `PADRÕES PROIBIDOS: "Isso não é X, isso é Y", transições AI ("dito isto", "no fundo", "em essência"), adjectivos AI (robusto, abrangente, transformador), preenchimento (absolutamente, basicamente, essencialmente, obviamente). Cada frase de diálogo deve soar natural se lida em voz alta.`;

const FIDELITY_RULE = `REGRA FUNDAMENTAL — FIDELIDADE AO ORIGINAL:
Este é um refinamento cirúrgico, não uma reescrita criativa.
Preserva rigorosamente: a história central, os exemplos específicos, os dados, o tom, a estrutura narrativa.
Modifica APENAS o que o utilizador pediu de forma explícita.
Se a instrução for vaga ("reescreve completo", "refaz", "gera tudo de novo", "com toda a informação"):
interpreta como "reproduz fielmente o conteúdo existente, corrigindo formatação ou completando o que possa estar em falta" —
NÃO como licença para inventar novas histórias, novos exemplos ou novos ângulos.
Quando estiveres em dúvida se algo foi pedido: preserva o original.`;

type Section = "finalScript" | "filming" | "editing";

async function refineText(args: {
  label: string;
  current: string;
  instructions: string;
  scriptTitle: string;
  extraContext?: string;
}): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY not set");
  const client = new Anthropic({ apiKey });

  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 8192,
    messages: [
      {
        role: "user",
        content: `Tens ${args.label} de um production brief para o vídeo "${args.scriptTitle}".

${FIDELITY_RULE}

INSTRUÇÕES DO UTILIZADOR:
${args.instructions}
${args.extraContext ? `\n${args.extraContext}\n` : ""}
CONTEÚDO ACTUAL (base para o refinamento — preserva tudo o que não foi explicitamente pedido para mudar):
${args.current || "(vazio)"}

Aplica as modificações pedidas. Responde APENAS com o conteúdo refinado (sem headers de secção). Começa directamente com o conteúdo.

${ANTI_SLOP_BRIEF}`,
      },
    ],
  });
  return message.content[0].type === "text" ? message.content[0].text.trim() : "";
}

/**
 * POST /api/production/refine — refinamento por secção com histórico de versões.
 * Body: { briefId, section: "finalScript"|"filming"|"editing", instructions }
 * Briefs legacy são materializados em data/briefs/<id>.json no primeiro refinamento.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      briefId?: string;
      section?: Section;
      instructions?: string;
    };

    if (!body.briefId) return NextResponse.json({ error: "briefId em falta" }, { status: 400 });
    if (!body.section || !["finalScript", "filming", "editing"].includes(body.section)) {
      return NextResponse.json({ error: "section inválida" }, { status: 400 });
    }
    if (!body.instructions?.trim()) {
      return NextResponse.json({ error: "instructions são obrigatórias" }, { status: 400 });
    }

    const doc = readBriefDocument(body.briefId);
    if (!doc) return NextResponse.json({ error: "Brief não encontrado" }, { status: 404 });

    const timestamp = new Date().toISOString();

    if (body.section === "finalScript") {
      const current = doc.finalScript?.text || doc.legacy?.scriptReescrito || "";
      if (!current) return NextResponse.json({ error: "Sem script para refinar" }, { status: 400 });
      const refined = await refineText({
        label: "o Script Final (Secção 0)",
        current,
        instructions: body.instructions,
        scriptTitle: doc.scriptTitle,
      });
      doc.finalScript = { text: refined, savedAt: timestamp, composedByAI: true };
      writeBriefDocument(doc);
      return NextResponse.json({ finalScript: doc.finalScript });
    }

    if (body.section === "filming") {
      const current = doc.filmingGuide?.current || doc.legacy?.filmingGuide || "";
      if (!current) return NextResponse.json({ error: "Sem guia de filmagem para refinar" }, { status: 400 });
      const refined = await refineText({
        label: "o Guia de Filmagem (Secção A)",
        current,
        instructions: body.instructions,
        scriptTitle: doc.scriptTitle,
        extraContext: doc.finalScript?.text
          ? `SCRIPT FINAL (referência de timestamps e falas):\n${doc.finalScript.text}`
          : undefined,
      });
      const history = doc.filmingGuide?.history ?? [];
      doc.filmingGuide = {
        current: refined,
        history: [
          ...history,
          { version: history.length + 1, timestamp, userPrompt: body.instructions, content: refined },
        ],
      };
      writeBriefDocument(doc);
      return NextResponse.json({ filmingGuide: doc.filmingGuide.current, version: doc.filmingGuide.history.length });
    }

    // section === "editing"
    const currentJson = doc.editingSpec?.currentJson;
    const currentText = doc.legacy?.editingSpec;
    if (!currentJson && !currentText) {
      return NextResponse.json({ error: "Sem editing spec para refinar" }, { status: 400 });
    }
    const json = await refineEditingSpecJson({
      currentJson,
      currentText: currentJson ? undefined : currentText,
      instructions: body.instructions,
      scriptTitle: doc.scriptTitle,
      finalScript: doc.finalScript?.text,
      filmingGuide: doc.filmingGuide?.current || doc.legacy?.filmingGuide,
      templateCatalog: buildEditingTemplateCatalogContext(),
      brandIdentity: readBrandIdentity(),
    });
    const markdown = renderEditingSpecMarkdown(json);
    const history = doc.editingSpec?.history ?? [];
    doc.editingSpec = {
      currentJson: json,
      currentMarkdown: markdown,
      history: [
        ...history,
        { version: history.length + 1, timestamp, userPrompt: body.instructions, content: { json, markdown } },
      ],
    };
    writeBriefDocument(doc);
    return NextResponse.json({ editingSpec: { json, markdown }, version: doc.editingSpec.history.length });
  } catch (err) {
    console.error("[/api/production/refine] Error:", err);
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
