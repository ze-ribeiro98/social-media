import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { readVideos, readBrandProfile, readCategories, readProductionBriefs, readRefinements, appendRefinement } from "@/lib/csv";
import { readProductionTemplate } from "@/lib/production-template";
import { v4 as uuid } from "uuid";

export async function POST(request: Request) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "ANTHROPIC_API_KEY not set" }, { status: 500 });

  const body = await request.json() as {
    briefId: string;
    scriptReescrito: string;
    filmingGuide: string;
    userHint?: string;
    categories?: string[];
  };

  const { briefId, scriptReescrito, filmingGuide, userHint, categories = [] } = body;

  const template = readProductionTemplate();
  const brand = readBrandProfile();
  const allVideos = readVideos();

  // Gather reference videos from the selected categories
  const cats = readCategories();
  const refVideos = allVideos
    .filter(v => v.analysis && (categories.length === 0 || categories.includes(v.category)))
    .sort((a, b) => b.views - a.views)
    .slice(0, 8);

  const videosText = refVideos.map(v =>
    `@${v.creator} (${v.views.toLocaleString()} views) [${v.category}]:\n${v.analysis.slice(0, 800)}${v.visualAnalysis ? `\nVisual: ${v.visualAnalysis.slice(0, 300)}` : ""}`
  ).join("\n---\n");

  const brandSection = `Nome: ${brand.name}\nDescrição: ${brand.shortDescription}\nMissão: ${brand.mission}\nTom: ${brand.toneOfVoice}\nPúblico: ${brand.targetAudience}`;

  const hintSection = userHint?.trim()
    ? `\nFOCO ADICIONAL DO UTILIZADOR:\n${userHint}\n`
    : "";

  const prompt = `${template.rolePrompt}

MARCA:
${brandSection}

SCRIPT REESCRITO:
${scriptReescrito || "(sem script)"}

FILMING GUIDE (para contexto, não repetires):
${(filmingGuide || "").slice(0, 800)}

VÍDEOS DE REFERÊNCIA:
${videosText || "(nenhum)"}
${hintSection}
TAREFA — GERA O CREATIVE BRIEF:
${template.editingSpecInstructions}

REGRAS:
${template.rules}`;

  const client = new Anthropic({ apiKey });
  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 3000,
    messages: [{ role: "user", content: prompt }],
  });

  const editingSpec = message.content[0].type === "text" ? message.content[0].text : "";

  // Save as a new refinement with same fields but new editingSpec
  if (briefId) {
    const briefs = readProductionBriefs();
    const brief = briefs.find(b => b.id === briefId);
    const refinements = readRefinements(briefId);
    const latestVersion = refinements.length > 0 ? Math.max(...refinements.map(r => r.version)) : 0;

    if (brief) {
      const source = refinements.length > 0
        ? refinements.sort((a, b) => b.version - a.version)[0]
        : brief;

      appendRefinement({
        id: uuid(),
        briefId,
        version: latestVersion + 1,
        timestamp: new Date().toISOString(),
        userPrompt: userHint ? `[Regen Creative Brief] ${userHint}` : "[Regen Creative Brief]",
        scriptReescrito: source.scriptReescrito ?? scriptReescrito,
        filmingGuide: source.filmingGuide ?? filmingGuide,
        editingSpec,
      });

      return NextResponse.json({ editingSpec, version: latestVersion + 1 });
    }
  }

  return NextResponse.json({ editingSpec });
}
