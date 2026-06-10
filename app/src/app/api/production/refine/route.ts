import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { v4 as uuid } from "uuid";
import { readRefinements, appendRefinement } from "@/lib/csv";

export const maxDuration = 300;

const ANTI_SLOP_BRIEF = `PADRÕES PROIBIDOS: "Isso não é X, isso é Y", transições AI ("dito isto", "no fundo", "em essência"), adjectivos AI (robusto, abrangente, transformador), preenchimento (absolutamente, basicamente, essencialmente, obviamente). Cada frase de diálogo deve soar natural se lida em voz alta.`;

type RefineBody = {
  briefId?: string;
  scriptReescrito: string;
  filmingGuide: string;
  editingSpec: string;
  instructions: string;
  scriptTitle: string;
};

const FIDELITY_RULE = `REGRA FUNDAMENTAL — FIDELIDADE AO ORIGINAL:
Este é um refinamento cirúrgico, não uma reescrita criativa.
Preserva rigorosamente: a história central, os exemplos específicos, os dados, o tom, a estrutura narrativa.
Modifica APENAS o que o utilizador pediu de forma explícita.
Se a instrução for vaga ("reescreve completo", "refaz", "gera tudo de novo", "com toda a informação"):
interpreta como "reproduz fielmente o conteúdo existente, corrigindo formatação ou completando o que possa estar em falta" —
NÃO como licença para inventar novas histórias, novos exemplos ou novos ângulos.
Quando estiveres em dúvida se algo foi pedido: preserva o original.`;

async function refineScript(body: RefineBody, client: Anthropic): Promise<string> {
  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 4096,
    messages: [
      {
        role: "user",
        content: `Tens o script reescrito (Secção 0) de um production brief para o vídeo "${body.scriptTitle}".

${FIDELITY_RULE}

INSTRUÇÕES DO UTILIZADOR:
${body.instructions}

SCRIPT ACTUAL (base para o refinamento — preserva tudo o que não foi explicitamente pedido para mudar):
${body.scriptReescrito || "(sem script reescrito ainda)"}

Aplica as modificações pedidas. Responde APENAS com o conteúdo do script (sem headers de secção). Começa directamente com o conteúdo.

${ANTI_SLOP_BRIEF}`,
      },
    ],
  });
  return message.content[0].type === "text" ? message.content[0].text.trim() : "";
}

async function refineFilmingGuide(body: RefineBody, newScript: string, client: Anthropic): Promise<string> {
  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 8192,
    messages: [
      {
        role: "user",
        content: `Tens o filming guide (Secção A) de um production brief para o vídeo "${body.scriptTitle}".

${FIDELITY_RULE}

INSTRUÇÕES DO UTILIZADOR:
${body.instructions}

SCRIPT REESCRITO (já refinado — usa como referência para consistência de timestamps e cenas):
${newScript || "(sem script)"}

FILMING GUIDE ACTUAL (base para o refinamento — preserva tudo o que não foi explicitamente pedido para mudar):
${body.filmingGuide}

Aplica as modificações pedidas. Responde APENAS com o conteúdo do filming guide (sem headers de secção). Começa directamente com o conteúdo.

${ANTI_SLOP_BRIEF}`,
      },
    ],
  });
  return message.content[0].type === "text" ? message.content[0].text.trim() : "";
}

async function refineEditingSpec(body: RefineBody, newScript: string, newFilming: string, client: Anthropic): Promise<string> {
  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 8192,
    messages: [
      {
        role: "user",
        content: `Tens a editing spec (Secção B) de um production brief para o vídeo "${body.scriptTitle}".

${FIDELITY_RULE}

INSTRUÇÕES DO UTILIZADOR:
${body.instructions}

SCRIPT REESCRITO (já refinado — usa como referência para consistência):
${newScript || "(sem script)"}

FILMING GUIDE (já refinado — os src= da Editing Spec devem bater com os filenames abaixo):
${newFilming || "(sem filming guide)"}

EDITING SPEC ACTUAL (base para o refinamento — preserva tudo o que não foi explicitamente pedido para mudar):
${body.editingSpec}

Aplica as modificações pedidas. Responde APENAS com o conteúdo da editing spec (sem headers de secção). Começa directamente com o conteúdo.

${ANTI_SLOP_BRIEF}`,
      },
    ],
  });
  return message.content[0].type === "text" ? message.content[0].text.trim() : "";
}

export async function POST(request: Request) {
  try {
    const body: RefineBody = await request.json();

    if (!body.instructions?.trim()) {
      return NextResponse.json({ error: "instructions são obrigatórias" }, { status: 400 });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "ANTHROPIC_API_KEY not set" }, { status: 500 });

    const client = new Anthropic({ apiKey });

    const newScript = await refineScript(body, client);
    const newFilming = await refineFilmingGuide(body, newScript, client);
    const newEditing = await refineEditingSpec(body, newScript, newFilming, client);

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
