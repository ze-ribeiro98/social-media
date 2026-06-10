import { NextResponse } from "next/server";
import { readFileSync, writeFileSync, readdirSync, existsSync } from "fs";
import path from "path";
import Anthropic from "@anthropic-ai/sdk";

const SESSIONS_DIR = path.join(process.cwd(), "..", "data", "hyperframes", "sessions");

const GSAP_CDN = "https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js";

interface ManifestSfx { filename: string; funcao: string; quando: string }
interface ManifestBgm { filename: string; instrucao: string }
interface Manifest {
  clips?: { slot: string; uploaded: boolean }[];
  sfx?: ManifestSfx[];
  bgm?: ManifestBgm | null;
}

function buildCompositionPrompt(
  beatNum: number,
  beatDescription: string,
  design: string,
  mediaFiles: string[],
  totalBeats: number,
  manifest: Manifest
): string {
  const sfxContext = manifest.sfx?.length
    ? manifest.sfx.map(s => `- ${s.filename} — Função: "${s.funcao}" — Quando usar: "${s.quando}"`).join("\n")
    : null;
  const bgmContext = manifest.bgm
    ? `- ${manifest.bgm.filename} — ${manifest.bgm.instrucao}`
    : null;

  const mediaContext = [
    ...mediaFiles.filter(f => f !== "manifest.json").map(f => `- media/${f}`),
    sfxContext ? `\nSFX disponíveis:\n${sfxContext}` : null,
    bgmContext ? `\nMúsica de fundo:\n${bgmContext}` : null,
  ].filter(Boolean).join("\n") || "- (nenhum ficheiro — usa placeholder CSS)";

  return `És um developer front-end especializado em HyperFrames (framework de vídeo HTML). Gera um ficheiro HTML de composição para o Beat ${beatNum}/${totalBeats}.

FORMATO: Instagram Reels / TikTok — PORTRAIT 9:16 (1080×1920px). Todos os elementos devem ser pensados para ecrã vertical.

DESIGN DO PROJECTO:
${design}

DESCRIÇÃO DO BEAT:
${beatDescription}

FICHEIROS DE MÉDIA DISPONÍVEIS (na pasta media/):
${mediaContext}

REGRAS DO FORMATO HYPERFRAMES:
- O HTML deve ter exactamente: <meta name="viewport" content="width=1080, height=1920">
- O #root deve ter: data-composition-id="beat_${beatNum}" data-start="0" data-duration="[duração em segundos]" data-width="1080" data-height="1920"
- Elementos com data-start e data-duration para sincronização
- Elementos de vídeo: <video class="clip" src="media/clip_X.mp4" muted playsinline data-track-index="0" data-start="0" data-duration="X" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
- Elementos de áudio voiceover: <audio src="media/voiceover.mp3" data-track-index="2" data-start="0" data-duration="X" data-volume="0.9">
- SFX: <audio src="media/sfx_1.mp3" data-track-index="3" data-start="X" data-duration="Y" data-volume="0.7"> (usa o momento indicado em "Quando usar")
- BGM: <audio src="media/bgm.mp3" data-track-index="4" data-start="0" data-duration="[duração do beat]" data-volume="0.25" loop> (usa a indicação de uso)
- Overlays de texto: <div class="clip" data-start="X" data-duration="Y" style="position:absolute;...">TEXTO</div>
- GSAP para animações: usa gsap.from() dentro de window.addEventListener('load', ...)
- Layout deve ser portrait — todos os elementos dentro de 1080×1920
- Usa a paleta de cores e tipografia do DESIGN.md

Gera APENAS o HTML completo, sem explicações, sem markdown, sem \`\`\`. Começa directamente com <!DOCTYPE html>.`;
}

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

  const storyboardPath = path.join(sessionDir, "STORYBOARD.md");
  const designPath = path.join(sessionDir, "DESIGN.md");
  const mediaDir = path.join(sessionDir, "media");

  if (!existsSync(storyboardPath)) {
    return NextResponse.json({ error: "Gera o Storyboard primeiro" }, { status: 400 });
  }

  const storyboard = readFileSync(storyboardPath, "utf-8");
  const design = existsSync(designPath) ? readFileSync(designPath, "utf-8") : "";
  const mediaFiles = existsSync(mediaDir) ? readdirSync(mediaDir).filter(f => f !== "manifest.json") : [];

  const manifestPath = path.join(mediaDir, "manifest.json");
  const manifest: Manifest = existsSync(manifestPath)
    ? JSON.parse(readFileSync(manifestPath, "utf-8"))
    : {};

  // Parse beats from storyboard (## Beat N sections)
  const beatSections = storyboard.split(/^## Beat \d+/m).slice(1);
  const beats = beatSections.map((s, i) => ({ num: i + 1, description: s.trim() }));

  if (!beats.length) {
    return NextResponse.json({ error: "Não foi possível extrair beats do Storyboard" }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: object) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      const client = new Anthropic({ apiKey });

      for (const beat of beats) {
        send({ type: "beat_start", beatNum: beat.num, total: beats.length });

        try {
          const prompt = buildCompositionPrompt(beat.num, beat.description, design, mediaFiles, beats.length, manifest);

          const message = await client.messages.create({
            model: "claude-sonnet-4-6",
            max_tokens: 4096,
            messages: [{ role: "user", content: prompt }],
          });

          let html = message.content[0].type === "text" ? message.content[0].text : "";

          // Ensure GSAP is loaded
          if (!html.includes("gsap")) {
            html = html.replace("</head>", `  <script src="${GSAP_CDN}"></script>\n</head>`);
          }

          const beatFile = path.join(sessionDir, "compositions", `beat_${beat.num}.html`);
          writeFileSync(beatFile, html, "utf-8");

          send({ type: "beat_done", beatNum: beat.num, filename: `beat_${beat.num}.html` });
        } catch (e) {
          send({ type: "beat_error", beatNum: beat.num, error: (e as Error).message });
        }
      }

      send({ type: "done", totalBeats: beats.length });
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
