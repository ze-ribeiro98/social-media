import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { readBriefDocument, writeBriefDocument } from "@/lib/briefs";
import { SKILL_TEMPLATE_CATALOG, TEMPLATE_MAP, validateInputProps, validInputPropKeys, describePropsSchema } from "@/lib/template-catalog";
import { buildDesignRules } from "@/lib/design-rules";
import { readBrandIdentity } from "@/lib/brand-identity";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const TEMPLATE_LIST = SKILL_TEMPLATE_CATALOG.map(
  (t) =>
    `- **${t.id}** (${Math.round(t.duration.default / 30)}s): ${t.description}\n  Props: ${JSON.stringify(t.propsSchema)}`,
).join("\n");

/**
 * Reparação de props quando a IA usou chaves erradas (drift). Pede ao Haiku
 * para refazer o JSON usando EXATAMENTE as chaves do schema do template.
 */
async function repairProps(
  client: Anthropic,
  compositionId: string,
  badProps: Record<string, unknown>,
  element: { content?: Record<string, unknown>; appearance?: string },
): Promise<Record<string, unknown> | null> {
  const resp = await client.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 1500,
    messages: [
      {
        role: "user",
        content: `O componente Remotion "${compositionId}" aceita SÓ estas props (chave: tipo):\n${describePropsSchema(compositionId)}\n\nUm modelo gerou props com chaves erradas:\n${JSON.stringify(badProps, null, 2)}\n\nConteúdo pretendido do elemento:\n${JSON.stringify(element.content ?? {})}\nAparência: ${element.appearance ?? ""}\n\nDevolve APENAS um objeto JSON válido com as props CORRETAS — chaves EXATAS do schema (sem chaves extra), cada array com o shape indicado, preenchidas com o conteúdo real. Sem texto à volta, sem markdown.`,
      },
    ],
  });
  const text = resp.content
    .filter((b) => b.type === "text")
    .map((b) => (b as { type: "text"; text: string }).text)
    .join("");
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * POST /api/clips/generate
 * Body: { briefId, clipId }
 * Calls Claude with two tools:
 *  - use_template: pick a catalog composition + fill props
 *  - custom_remotion: write a bespoke TSX component when no template fits
 */
export async function POST(request: NextRequest) {
  const { briefId, clipId } = await request.json().catch(() => ({}));
  if (!briefId || !clipId) {
    return NextResponse.json({ error: "briefId e clipId obrigatórios" }, { status: 400 });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "ANTHROPIC_API_KEY not set" }, { status: 500 });

  const doc = await readBriefDocument(briefId);
  if (!doc) return NextResponse.json({ error: "Brief não encontrado" }, { status: 404 });

  const clip = (doc.clips ?? []).find((c) => c.id === clipId);
  if (!clip) return NextResponse.json({ error: "Clip não encontrado" }, { status: 404 });

  const spec = doc.editingSpec?.currentJson;
  if (!spec) return NextResponse.json({ error: "Secção B não gerada" }, { status: 400 });

  const element = spec.elements.find((el) => el.id === clip.elementId);
  if (!element) return NextResponse.json({ error: "Elemento não encontrado" }, { status: 404 });

  const finalScript = doc.finalScript?.text ?? "";
  const identity = readBrandIdentity();
  const client = new Anthropic({ apiKey });

  const systemPrompt = `You are a Remotion video composition expert. Given a video editing element from an EditingSpec, either select the best matching template from a catalog (preferred) or write a bespoke TSX component when none fit.

VISUAL SYSTEM: ${spec.visualSystem} (use when templates accept visualSystem)

AVAILABLE TEMPLATES (prefer these):
${TEMPLATE_LIST}

RULES FOR use_template:
- Pick the template whose purpose best matches the element's kind, appearance, and content
- Fill props with real content from element.content and element.appearance — never use placeholder text
- inputProps MUST use EXACTLY the keys in the template's propsSchema — no extra keys, no renamed keys (e.g. use "items", never "bullets"; do not invent "icon"/"pillBg"/"accentColor" if not in the schema). Each array item must follow the exact shape shown in the schema.
- durationInFrames = Math.round(element.durationSec * 30)
- For appear_sec values in arrays: use relative seconds (0-based within the clip duration)
- If element.suggestedTemplate matches a real template ID, strongly prefer it
- TRANSPARENT OVERLAY: when the template accepts a "showBackground" prop, set it to false (these clips are composited over live footage)

RULES FOR custom_remotion (only when NO template fits):
- Export MUST be named "GeneratedComposition" (React.FC, no props)
- Only import from "remotion" and "react"
- No fetch, fs, or external APIs (staticFile() from remotion IS allowed for the brand logo)
- Use the brand font + brand palette defined in the DESIGN RULES below — never hardcode other colors/fonts
- TRANSPARENT OVERLAY (critical): the root MUST be transparent — <AbsoluteFill style={{ backgroundColor: "transparent" }}>. NEVER fill the whole frame with an opaque color. These are OVERLAYS composited over real footage — draw ONLY the graphic elements (diagrams, arrows, bullets, charts) and leave everything else transparent.
- ICONS: never raw emojis — draw inline SVG icons (stroke ~2-3px, rounded, brand accent color)
- Canvas 1080×1920 @30fps — use useVideoConfig() for dimensions
- Animate with spring() + interpolate() from remotion — never CSS transitions or linear easing
- Must look professional and on-brand

${buildDesignRules(identity)}
`;

  // Re-gerar deve PRESERVAR edições manuais: se o clip já tem props/template,
  // passamo-los como âncora para a IA refinar em vez de deitar fora.
  const existingBlock =
    clip.compositionId && clip.inputProps
      ? `\n\nCURRENT PROPS (the user may have edited these — PRESERVE their intent, keep good values, only fix/complete what's wrong):
template: ${clip.compositionId}
${JSON.stringify(clip.inputProps, null, 2)}`
      : "";

  const userMsg = `SCRIPT CONTEXT (excerpt):
${finalScript.slice(0, 600)}

ELEMENT TO MAP:
${JSON.stringify(element, null, 2)}${existingBlock}

Prefer use_template STRONGLY — pick the closest catalog template even if the fit is approximate (templates are reliable and on-brand). Only use custom_remotion when NO template can plausibly represent this element. If element.suggestedTemplate is set, use it unless it is clearly wrong.`;

  try {
    const resp = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 4096,
      // System em bloco com cache_control: as DESIGN_RULES são grandes e fixas;
      // o generate corre uma vez por clip, por isso cachear poupa tokens.
      system: [{ type: "text", text: systemPrompt, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: userMsg }],
      tools: [
        {
          name: "use_template",
          description: "Use a catalog Remotion template for this element (preferred)",
          input_schema: {
            type: "object" as const,
            required: ["compositionId", "inputProps", "durationInFrames"],
            properties: {
              compositionId: { type: "string", description: "Template ID from the catalog" },
              inputProps: { type: "object", description: "Props matching the template's propsSchema" },
              durationInFrames: { type: "number", description: "Clip duration in frames at 30fps" },
            },
          },
        },
        {
          name: "custom_remotion",
          description: "Write a bespoke Remotion TSX component — only use when no catalog template fits",
          input_schema: {
            type: "object" as const,
            required: ["tsx", "durationInFrames"],
            properties: {
              tsx: {
                type: "string",
                description: 'Full TSX source. Must export "GeneratedComposition" as default-style named export.',
              },
              durationInFrames: { type: "number", description: "Clip duration in frames at 30fps" },
            },
          },
        },
      ],
      tool_choice: { type: "any" as const },
    });

    const toolUse = resp.content.find((b) => b.type === "tool_use");
    if (!toolUse || toolUse.type !== "tool_use") {
      return NextResponse.json({ error: "Claude não devolveu uma ferramenta" }, { status: 500 });
    }

    if (toolUse.name === "use_template") {
      const { compositionId, inputProps, durationInFrames } = toolUse.input as {
        compositionId: string;
        inputProps: Record<string, unknown>;
        durationInFrames: number;
      };

      if (!TEMPLATE_MAP[compositionId]) {
        return NextResponse.json({ error: `Template inválido: ${compositionId}` }, { status: 500 });
      }

      // Anti-drift: garantir que os props batem com o schema do template.
      let finalProps = (inputProps ?? {}) as Record<string, unknown>;
      let v = validateInputProps(compositionId, finalProps);
      if (!v.ok) {
        const repaired = await repairProps(client, compositionId, finalProps, element);
        if (repaired && validateInputProps(compositionId, repaired).ok) {
          finalProps = repaired;
        } else {
          // Stripar chaves desconhecidas (mantém o conteúdo que encaixa).
          const valid = validInputPropKeys(compositionId);
          finalProps = Object.fromEntries(
            Object.entries(repaired ?? finalProps).filter(([k]) => valid.has(k)),
          );
        }
        v = validateInputProps(compositionId, finalProps);
      }
      const propWarning = v.ok
        ? undefined
        : `Props incompletos para ${compositionId} (faltam: ${v.missingRequired.join(", ") || "—"}). Edita ou re-gera.`;

      const updatedClips = (doc.clips ?? []).map((c) =>
        c.id === clipId
          ? {
              ...c,
              status: "generated" as const,
              compositionId,
              inputProps: finalProps,
              durationInFrames,
              customTsx: undefined,
              lastError: propWarning,
            }
          : c,
      );

      await writeBriefDocument({ ...doc, clips: updatedClips });

      return NextResponse.json({
        clip: updatedClips.find((c) => c.id === clipId),
        mode: "template",
        compositionId,
        durationInFrames,
      });
    }

    if (toolUse.name === "custom_remotion") {
      const { tsx, durationInFrames } = toolUse.input as {
        tsx: string;
        durationInFrames: number;
      };

      const updatedClips = (doc.clips ?? []).map((c) =>
        c.id === clipId
          ? {
              ...c,
              status: "generated" as const,
              compositionId: undefined,
              inputProps: undefined,
              customTsx: tsx,
              durationInFrames,
              lastError: undefined,
            }
          : c,
      );

      await writeBriefDocument({ ...doc, clips: updatedClips });

      return NextResponse.json({
        clip: updatedClips.find((c) => c.id === clipId),
        mode: "custom",
        durationInFrames,
      });
    }

    return NextResponse.json({ error: `Ferramenta desconhecida: ${toolUse.name}` }, { status: 500 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const updatedClips = (doc.clips ?? []).map((c) =>
      c.id === clipId ? { ...c, lastError: msg } : c,
    );
    await writeBriefDocument({ ...doc, clips: updatedClips });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
