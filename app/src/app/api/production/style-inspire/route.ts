import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { v4 as uuid } from "uuid";
import { readRefinements, appendRefinement } from "@/lib/csv";

export const maxDuration = 120;

type StyleAnalysis = {
  creator: string;
  analysis: string;
  visualAnalysis?: string;
};

type StyleInspireBody = {
  briefId: string;
  scriptReescrito: string;
  filmingGuide: string;
  editingSpec: string;
  styleAnalyses: StyleAnalysis[];
};

export async function POST(request: Request) {
  try {
    const body: StyleInspireBody = await request.json();

    if (!body.briefId) {
      return NextResponse.json({ error: "briefId obrigatório" }, { status: 400 });
    }
    if (!body.styleAnalyses?.length) {
      return NextResponse.json({ error: "styleAnalyses não pode estar vazio" }, { status: 400 });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "ANTHROPIC_API_KEY not set" }, { status: 500 });

    const client = new Anthropic({ apiKey });

    const refBlocks = body.styleAnalyses
      .map(
        (v, i) => `
REFERÊNCIA ${i + 1}: @${v.creator}
ANÁLISE TEXTUAL:
${v.analysis}
${v.visualAnalysis ? `\nANÁLISE VISUAL ESTRUTURADA:\n${v.visualAnalysis}` : ""}`.trim()
      )
      .join("\n\n---\n\n");

    const message = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 8192,
      messages: [
        {
          role: "user",
          content: `Tens o seguinte Editing Spec actual de um vídeo para produção:

${body.editingSpec}

---

Tens ${body.styleAnalyses.length} vídeo(s) de referência viral analisados pelo sistema. O teu trabalho é adaptar EXCLUSIVAMENTE o estilo de edição do Editing Spec para replicar o estilo destes vídeos.

${refBlocks}

---

REGRAS ABSOLUTAS:
- PRESERVA INTEGRALMENTE: script falado, mensagem, nomes dos clips de vídeo (src:), props, localizações
- ADAPTA APENAS: timing de cortes (data-start, data-duration), pacing global, transições, SFX escolhidos, estilo das text-overlays (posição, tipografia, fade timing), ordenação de clips se justificada pelo ritmo das referências
- Mantém a ESTRUTURA LÓGICA do vídeo (hook → desenvolvimento → CTA) — só o estilo muda
- Mantém a SECÇÃO DE ASSETS no final, actualizando SFX se mudares os efeitos sonoros
- Responde APENAS com o Editing Spec completo actualizado. Sem introdução, sem explicação, sem texto antes ou depois.`,
        },
      ],
    });

    const newEditingSpec =
      message.content[0].type === "text" ? message.content[0].text.trim() : body.editingSpec;

    const existing = readRefinements(body.briefId);
    const version = existing.length + 1;
    const refinementId = uuid();
    const userPrompt = `Adaptação de estilo: ${body.styleAnalyses.map((v) => `@${v.creator}`).join(", ")}`;

    appendRefinement({
      id: refinementId,
      briefId: body.briefId,
      version,
      timestamp: new Date().toISOString(),
      userPrompt,
      scriptReescrito: body.scriptReescrito,
      filmingGuide: body.filmingGuide,
      editingSpec: newEditingSpec,
    });

    return NextResponse.json({ refinementId, version, editingSpec: newEditingSpec });
  } catch (err) {
    console.error("[/api/production/style-inspire] Error:", err);
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
