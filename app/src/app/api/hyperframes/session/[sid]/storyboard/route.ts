import { NextResponse } from "next/server";
import { readFileSync, writeFileSync, existsSync } from "fs";
import path from "path";
import Anthropic from "@anthropic-ai/sdk";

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

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "ANTHROPIC_API_KEY not set" }, { status: 500 });

  const scriptPath = path.join(sessionDir, "SCRIPT.md");
  const designPath = path.join(sessionDir, "DESIGN.md");
  const briefPath = path.join(sessionDir, "brief.json");

  const script = existsSync(scriptPath) ? readFileSync(scriptPath, "utf-8") : "";
  const design = existsSync(designPath) ? readFileSync(designPath, "utf-8") : "";
  const brief = JSON.parse(readFileSync(briefPath, "utf-8"));

  const { targetDuration = "60s" } = await request.json().catch(() => ({})) as { targetDuration?: string };

  // Extract clip list from the filming guide (brief.filmingGuide) so Claude uses correct names
  const filmingGuide: string = brief.filmingGuide ?? "";
  const clipTableMatch = filmingGuide.match(/\|[^\n]*clip_1[^\n]*\n((?:\|[^\n]+\n)+)/i);
  const clipsContext = clipTableMatch
    ? `CLIPS PLANEADOS NO FILMING GUIDE (usa estes nomes exactos):\n${clipTableMatch[0].trim()}`
    : "CLIPS: usa slot names genéricos clip_1.mp4, clip_2.mp4, etc. (máx 5)";

  const prompt = `És um director criativo especializado em vídeo social curto. Cria o STORYBOARD.md para este vídeo.

FORMATO DO VÍDEO: Instagram Reels / TikTok — portrait 9:16 (1080×1920px). Vídeo vertical.

DESIGN:
${design || "(sem design gerado)"}

SCRIPT APROVADO:
${script || "(sem script)"}

${clipsContext}

DURAÇÃO ALVO: ${targetDuration}

Gera um STORYBOARD.md beat-by-beat no seguinte formato:

# STORYBOARD.md — ${brief.scriptTitle || "Vídeo"}
Duração total estimada: ${targetDuration}
Formato: Portrait 9:16 (1080×1920) — Instagram Reels / TikTok

---

## Beat 1 — [Nome do beat, ex: "Hook"]
**Duração:** [X segundos]
**Clip:** [clip_1.mp4 — o que acontece neste clip]
**Voiceover/Fala:** "[texto exacto do script que vai neste beat]"
**Visual:** [o que se vê: enquadramento vertical, movimento, expressão]
**Overlay de texto:** [texto a mostrar no ecrã, ou "Nenhum"]
**SFX:** [efeito sonoro se necessário, ou "Nenhum"]
**BGM:** [indicação de música de fundo se necessário, ou "Nenhum"]
**Mood:** [1-2 adjectivos]

---

## Beat 2 — [Nome]
...

---

## Ficheiros de Média Necessários
| Nome do ficheiro | O que filmar / gravar |
|-----------------|----------------------|
| clip_1.mp4 | [descrição] |
| clip_2.mp4 | [descrição] |
...

REGRAS:
- Máximo 5-6 beats para ${targetDuration}
- Usa os nomes de clips exactos do Filming Guide (acima)
- Cada beat tem duração concreta em segundos que some a ${targetDuration}
- Composição vertical 9:16 — todos os elementos devem ser pensados para ecrã portrait
- Baseias o ritmo e a estrutura na identidade visual do DESIGN.md acima`;

  const client = new Anthropic({ apiKey });
  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 3000,
    messages: [{ role: "user", content: prompt }],
  });

  const storyboardMd = message.content[0].type === "text" ? message.content[0].text : "";
  writeFileSync(path.join(sessionDir, "STORYBOARD.md"), storyboardMd, "utf-8");

  return NextResponse.json({ storyboard: storyboardMd });
}
