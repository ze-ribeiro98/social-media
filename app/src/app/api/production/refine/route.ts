import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { v4 as uuid } from "uuid";
import { readRefinements, appendRefinement } from "@/lib/csv";

export const maxDuration = 300;

const ANTI_SLOP_BRIEF = `PADRÕES PROIBIDOS: "Isso não é X, isso é Y", transições AI ("dito isto", "no fundo", "em essência"), adjectivos AI (robusto, abrangente, transformador), preenchimento (absolutamente, basicamente, essencialmente, obviamente). Cada frase de diálogo deve soar natural se lida em voz alta.`;

export async function POST(request: Request) {
  try {
    const body: {
      briefId?: string;
      scriptReescrito: string;
      filmingGuide: string;
      editingSpec: string;
      instructions: string;
      scriptTitle: string;
    } = await request.json();

    if (!body.instructions?.trim()) {
      return NextResponse.json({ error: "instructions são obrigatórias" }, { status: 400 });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "ANTHROPIC_API_KEY not set" }, { status: 500 });

    const client = new Anthropic({ apiKey });

    const prompt = `Tens um production brief para o vídeo "${body.scriptTitle}". O utilizador quer fazer modificações com base nas seguintes instruções:

INSTRUÇÕES DO UTILIZADOR:
${body.instructions}

BRIEF ACTUAL — SECÇÃO 0 (SCRIPT REESCRITO):
${body.scriptReescrito || "(sem script reescrito ainda)"}

BRIEF ACTUAL — SECÇÃO A (FILMING GUIDE):
${body.filmingGuide}

BRIEF ACTUAL — SECÇÃO B (EDITING SPEC):
${body.editingSpec}

Reescreve o brief aplicando as instruções do utilizador. Mantém tudo o que não foi mencionado. Output em TRÊS SECÇÕES com exactamente estes headers:

SECÇÃO 0 — SCRIPT REESCRITO
SECÇÃO A — FILMING GUIDE
SECÇÃO B — EDITING SPEC

${ANTI_SLOP_BRIEF}`;

    const message = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 8192,
      messages: [{ role: "user", content: prompt }],
    });

    const fullText = message.content[0].type === "text" ? message.content[0].text : "";

    const sectionAIndex = fullText.search(/SECÇÃO A\s*[—–-]/i);
    const sectionBIndex = fullText.search(/SECÇÃO B\s*[—–-]/i);

    const newScript = sectionAIndex === -1 ? "" : fullText.slice(0, sectionAIndex).trim();
    const newFilming =
      sectionAIndex === -1
        ? fullText.trim()
        : fullText.slice(sectionAIndex, sectionBIndex === -1 ? undefined : sectionBIndex).trim();
    const newEditing = sectionBIndex === -1 ? "" : fullText.slice(sectionBIndex).trim();

    // Persist refinement if briefId provided
    let version = 1;
    let refinementId: string | undefined;
    if (body.briefId) {
      const existing = readRefinements(body.briefId);
      version = existing.length + 1;
      refinementId = uuid();
      appendRefinement({
        id: refinementId,
        briefId: body.briefId,
        version,
        timestamp: new Date().toISOString(),
        userPrompt: body.instructions,
        scriptReescrito: newScript,
        filmingGuide: newFilming,
        editingSpec: newEditing,
      });
    }

    return NextResponse.json({
      scriptReescrito: newScript,
      filmingGuide: newFilming,
      editingSpec: newEditing,
      ...(refinementId && { refinementId, version }),
    });
  } catch (err) {
    console.error("[/api/production/refine] Error:", err);
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
