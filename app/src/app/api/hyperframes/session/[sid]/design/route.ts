import { NextResponse } from "next/server";
import { readFileSync, writeFileSync, existsSync } from "fs";
import path from "path";
import Anthropic from "@anthropic-ai/sdk";
import { readBrandProfile } from "@/lib/csv";

const SESSIONS_DIR = path.join(process.cwd(), "..", "data", "hyperframes", "sessions");

export async function POST(
  request: Request,
  { params }: { params: Promise<{ sid: string }> }
) {
  const { sid } = await params;
  const sessionDir = path.join(SESSIONS_DIR, sid);

  if (!existsSync(sessionDir)) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const { captures = [] } = await request.json().catch(() => ({ captures: [] })) as {
    captures: Array<{ creator: string; views: number; analysis: string; visualAnalysis?: string }>;
  };

  const brief = JSON.parse(readFileSync(path.join(sessionDir, "brief.json"), "utf-8"));
  const brand = readBrandProfile();

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "ANTHROPIC_API_KEY not set" }, { status: 500 });

  const capturesText = captures.length > 0
    ? captures.map(c => `@${c.creator} (${c.views.toLocaleString()} views):\n${c.analysis.slice(0, 800)}${c.visualAnalysis ? `\nVisual: ${c.visualAnalysis.slice(0, 400)}` : ""}`).join("\n---\n")
    : "(nenhuma referência seleccionada)";

  const prompt = `És um director de arte especializado em vídeo social. Cria um DESIGN.md (brand cheat sheet) para este projecto de vídeo.

MARCA:
Nome: ${brand.name}
Descrição: ${brand.shortDescription}
Tom de voz: ${brand.toneOfVoice}
Público-alvo: ${brand.targetAudience}
Posicionamento: ${brand.positioning}

BRIEF DO VÍDEO:
Título: ${brief.scriptTitle || "(sem título)"}
Script: ${brief.script ? brief.script.slice(0, 600) : "(sem script ainda)"}

REFERÊNCIAS DE ESTILO (vídeos analisados):
${capturesText}

Gera um DESIGN.md no seguinte formato markdown:

# DESIGN.md — ${brand.name || "Marca"}

## Paleta de Cores
- Primária: [hex] — [uso]
- Secundária: [hex] — [uso]
- Fundo: [hex] — [uso]
- Texto: [hex] — [uso]

## Tipografia
- Título: [família, peso, tamanho sugerido]
- Corpo: [família, peso]
- Destaque/Overlay: [família, peso, uppercase/normal]

## Identidade Visual
- Estilo geral: [1-2 frases]
- Mood: [3-4 adjectivos separados por vírgulas]
- Referência visual: [descreve 1-2 referências de marcas ou criadores conhecidos]

## Padrões Extraídos das Referências
- Ritmo de cortes: [observação concreta]
- Estilo de hook: [observação concreta]
- Uso de texto/overlay: [observação concreta]
- Cor dominante nos vídeos de referência: [observação concreta]

## Notas para Composição HTML
- Resolução alvo: 1080x1920 (portrait Instagram Reels)
- Font stack CSS sugerido: [código CSS]
- Cor de fundo CSS: [hex]
- Animação recomendada: [tipo: fade, slide, scale, etc.]`;

  const client = new Anthropic({ apiKey });
  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 2048,
    messages: [{ role: "user", content: prompt }],
  });

  const designMd = message.content[0].type === "text" ? message.content[0].text : "";
  writeFileSync(path.join(sessionDir, "DESIGN.md"), designMd, "utf-8");

  return NextResponse.json({ design: designMd });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ sid: string }> }
) {
  const { sid } = await params;
  const sessionDir = path.join(SESSIONS_DIR, sid);
  if (!existsSync(sessionDir)) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }
  const { design } = await request.json().catch(() => ({ design: "" })) as { design: string };
  writeFileSync(path.join(sessionDir, "DESIGN.md"), design ?? "", "utf-8");
  return NextResponse.json({ ok: true });
}
