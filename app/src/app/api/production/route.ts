import { NextResponse } from "next/server";
import { v4 as uuid } from "uuid";
import { readFileSync, writeFileSync, existsSync, readdirSync } from "fs";
import path from "path";
import {
  readBrandProfile,
  readCategories,
  readVideos,
  appendProductionBrief,
  readProductionBriefs,
  deleteProductionBrief,
  toggleBriefReadyForVideo,
  readRefinements,
} from "@/lib/csv";
import { generateProductionBrief, generateProductionBriefFromScratch } from "@/lib/claude";
import { readProductionTemplate } from "@/lib/production-template";

const DATA_DIR = path.join(process.cwd(), "..", "data");
const STRATEGY_DIR = path.join(DATA_DIR, "strategy");
const SCRIPTS_DIR = path.join(STRATEGY_DIR, "scripts");
const FRAMEWORK_FILE = path.join(STRATEGY_DIR, "framework.md");

function parseScriptFrontmatter(content: string): {
  title: string;
  mode: string;
  ctaLevel: string;
  hook: string;
  body: string;
} {
  const fmMatch = content.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!fmMatch) return { title: "", mode: "", ctaLevel: "", hook: "", body: content };

  const fm = fmMatch[1];
  const body = fmMatch[2].replace(/<!--[\s\S]*?-->/g, "").trim();

  const get = (key: string) => {
    const m = fm.match(new RegExp(`^${key}:\\s*(.*)$`, "m"));
    return m ? m[1].trim() : "";
  };

  return {
    title: get("title"),
    mode: get("mode"),
    ctaLevel: get("cta_level"),
    hook: get("hook"),
    body,
  };
}

function loadScripts() {
  if (!existsSync(SCRIPTS_DIR)) return [];
  const files = readdirSync(SCRIPTS_DIR)
    .filter((f) => f.match(/^v\d+\.md$/))
    .sort((a, b) => {
      const na = parseInt(a.match(/\d+/)?.[0] || "0");
      const nb = parseInt(b.match(/\d+/)?.[0] || "0");
      return na - nb;
    });
  return files.map((filename) => {
    const id = filename.replace(".md", "");
    const content = readFileSync(path.join(SCRIPTS_DIR, filename), "utf-8");
    const parsed = parseScriptFrontmatter(content);
    const isPlaceholder = parsed.title.startsWith("[PREENCHER") || parsed.body.startsWith("[PREENCHER");
    return { id, filename, ...parsed, isPlaceholder };
  });
}

/** GET /api/production — scripts list; ?list=briefs; ?list=readiness */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const list = searchParams.get("list");

  if (list === "briefs") {
    const briefs = readProductionBriefs();
    const withRefinements = briefs.map((b) => ({
      ...b,
      refinements: readRefinements(b.id),
    }));
    return NextResponse.json(withRefinements);
  }

  if (list === "context") {
    const brand = readBrandProfile();
    const categories = readCategories();
    const videos = readVideos();
    const template = readProductionTemplate();
    const scripts = loadScripts();
    const framework = existsSync(FRAMEWORK_FILE) ? readFileSync(FRAMEWORK_FILE, "utf-8") : "";

    const analyzed = videos.filter((v) => v.analysis);
    const withStructured = videos.filter((v) => v.visualAnalysis);

    const brandFilled = [
      brand.name, brand.shortDescription, brand.mission, brand.positioning,
      brand.targetAudience, brand.differentials, brand.toneOfVoice, brand.extraContext,
    ].filter(Boolean).length;

    const configuredScripts = scripts.filter((s) => !s.isPlaceholder);

    type Status = "ok" | "partial" | "empty";
    interface ContextField {
      id: string;
      group: string;
      label: string;
      status: Status;
      preview: string;
      href: string;
    }

    const fields: ContextField[] = [
      {
        id: "brand",
        group: "Contexto da Marca",
        label: "Perfil da marca (brand.json)",
        status: brandFilled === 8 ? "ok" : brandFilled > 0 ? "partial" : "empty",
        preview: brandFilled === 8 ? `${brand.name} — ${brand.shortDescription.slice(0, 60)}…` : `${brandFilled}/8 campos preenchidos`,
        href: "/configuracoes?tab=marca",
      },
      {
        id: "framework",
        group: "Framework Estratégico",
        label: "Framework DOORS (framework.md)",
        status: framework.trim().length > 50 ? "ok" : framework.trim() ? "partial" : "empty",
        preview: framework.trim() ? framework.trim().slice(0, 80) + "…" : "Não preenchido",
        href: "/configuracoes?tab=producao",
      },
      {
        id: "template_role",
        group: "Template de Produção",
        label: "Papel do Claude (rolePrompt)",
        status: template.rolePrompt ? "ok" : "empty",
        preview: template.rolePrompt ? template.rolePrompt.slice(0, 80) + "…" : "Não configurado",
        href: "/configuracoes?tab=producao",
      },
      {
        id: "template_filming",
        group: "Template de Produção",
        label: "Instruções — Filming Guide",
        status: template.filmingGuideInstructions ? "ok" : "empty",
        preview: template.filmingGuideInstructions ? template.filmingGuideInstructions.slice(0, 80) + "…" : "Não configurado",
        href: "/configuracoes?tab=producao",
      },
      {
        id: "template_editing",
        group: "Template de Produção",
        label: "Instruções — Editing Spec",
        status: template.editingSpecInstructions ? "ok" : "empty",
        preview: template.editingSpecInstructions ? template.editingSpecInstructions.slice(0, 80) + "…" : "Não configurado",
        href: "/configuracoes?tab=producao",
      },
      {
        id: "template_rules",
        group: "Template de Produção",
        label: "Regras de produção",
        status: template.rules ? "ok" : "empty",
        preview: template.rules ? template.rules.slice(0, 80) + "…" : "Não configurado",
        href: "/configuracoes?tab=producao",
      },
      {
        id: "scripts",
        group: "Scripts V1–V8",
        label: `Scripts (${configuredScripts.length}/${scripts.length} preenchidos)`,
        status: configuredScripts.length === 0 ? "empty" : configuredScripts.length < scripts.length ? "partial" : "ok",
        preview: configuredScripts.length > 0
          ? configuredScripts.map((s) => s.title).slice(0, 3).join(", ") + (configuredScripts.length > 3 ? "…" : "")
          : "Nenhum script preenchido",
        href: "/configuracoes?tab=scripts",
      },
      ...categories.map((cat) => {
        const catVideos = videos.filter((v) => v.category === cat.name && v.analysis);
        return {
          id: `cat_${cat.name}`,
          group: "Categorias",
          label: `${cat.displayName} — Papel na Produção`,
          status: (cat.productionRole ? "ok" : "empty") as Status,
          preview: cat.productionRole
            ? cat.productionRole.slice(0, 80) + (cat.productionRole.length > 80 ? "…" : "")
            : `Sem papel definido · ${catVideos.length} vídeos analisados`,
          href: "/configuracoes?tab=categorias",
        };
      }),
      {
        id: "video_analysis",
        group: "Vídeos de Referência",
        label: `Análises Gemini (${analyzed.length}/${videos.length} analisados)`,
        status: analyzed.length === 0 ? "empty" : analyzed.length < videos.length ? "partial" : "ok",
        preview: analyzed.length > 0
          ? `Top criadores: ${[...new Set(analyzed.map((v) => v.creator))].slice(0, 3).join(", ")}`
          : "Nenhum vídeo analisado ainda",
        href: "/videos",
      },
      {
        id: "video_structured",
        group: "Vídeos de Referência",
        label: `Análise visual estruturada (${withStructured.length}/${analyzed.length} com visual)`,
        status: withStructured.length === 0 ? "empty" : withStructured.length < analyzed.length ? "partial" : "ok",
        preview: withStructured.length > 0
          ? `${withStructured.length} vídeos com hook timestamp, transitions, pacing`
          : "Nenhum — activa Structured Analysis na Config e analisa novamente",
        href: "/videos",
      },
    ];

    return NextResponse.json(fields);
  }

  if (list === "readiness") {
    const categories = readCategories();
    const videos = readVideos();
    const scripts = loadScripts();

    const byCategory: Record<string, { total: number; analyzed: number; withStructured: number }> = {};
    for (const cat of categories) {
      const cv = videos.filter((v) => v.category === cat.name);
      byCategory[cat.name] = {
        total: cv.length,
        analyzed: cv.filter((v) => v.analysis).length,
        withStructured: cv.filter((v) => v.visualAnalysis).length,
      };
    }

    return NextResponse.json({
      videos: {
        total: videos.length,
        analyzed: videos.filter((v) => v.analysis).length,
        withStructured: videos.filter((v) => v.visualAnalysis).length,
        byCategory,
      },
      scripts: {
        total: scripts.length,
        configured: scripts.filter((s) => !s.isPlaceholder).length,
      },
      categories: {
        total: categories.length,
        withProductionRole: categories.filter((c) => c.productionRole).length,
      },
    });
  }

  return NextResponse.json(loadScripts());
}

/** PUT /api/production — save a script file */
export async function PUT(request: Request) {
  const body: {
    id: string;
    title: string;
    mode: string;
    ctaLevel: string;
    hook: string;
    body: string;
  } = await request.json();

  if (!body.id?.match(/^v\d+$/)) {
    return NextResponse.json({ error: "Invalid script id" }, { status: 400 });
  }

  const filepath = path.join(SCRIPTS_DIR, `${body.id}.md`);
  if (!existsSync(filepath)) {
    return NextResponse.json({ error: "Script not found" }, { status: 404 });
  }

  const content = `---\ntitle: ${body.title}\nmode: ${body.mode}\ncta_level: ${body.ctaLevel}\nhook: ${body.hook}\n---\n\n${body.body}\n`;
  writeFileSync(filepath, content, "utf-8");
  return NextResponse.json({ ok: true });
}

/** POST /api/production — generate a production brief */
export async function POST(request: Request) {
  let body: {
    mode?: "script" | "scratch";
    scriptContent?: string;
    scriptTitle?: string;
    briefHint?: string;
    categories: string[];
    platform: "instagram" | "tiktok" | "both";
    targetDuration: string;
    onlyStructured: boolean;
    creativityLevel?: "fiel" | "equilibrado" | "criativo";
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload inválido" }, { status: 400 });
  }

  const mode = body.mode ?? "script";

  if (mode === "scratch") {
    if (!body.briefHint?.trim()) {
      return NextResponse.json({ error: "briefHint é obrigatório no modo Do Zero" }, { status: 400 });
    }
  } else {
    if (!body.scriptContent?.trim()) {
      return NextResponse.json({ error: "scriptContent é obrigatório" }, { status: 400 });
    }
  }
  if (!body.categories?.length) {
    return NextResponse.json({ error: "Seleciona pelo menos uma categoria" }, { status: 400 });
  }

  const frameworkContent = existsSync(FRAMEWORK_FILE)
    ? readFileSync(FRAMEWORK_FILE, "utf-8")
    : "";

  const brandProfile = readBrandProfile();
  const allCategories = readCategories();
  const allVideos = readVideos();

  const categoryGroups = body.categories
    .map((catName) => {
      const cat = allCategories.find((c) => c.name === catName);
      if (!cat) return null;

      let pool = allVideos.filter(
        (v) =>
          v.category === catName &&
          v.analysis &&
          (!body.onlyStructured || v.visualAnalysis)
      );
      pool = [...pool].sort((a, b) => b.views - a.views).slice(0, 7);

      if (pool.length === 0) return null;

      return {
        displayName: cat.displayName,
        productionRole: cat.productionRole || "",
        synthesisPrompt: cat.synthesisPrompt || "",
        videos: pool.map((v) => ({
          creator: v.creator,
          views: v.views,
          analysis: v.analysis,
          visualAnalysis: v.visualAnalysis || undefined,
        })),
      };
    })
    .filter(Boolean) as Array<{
    displayName: string;
    productionRole: string;
    synthesisPrompt: string;
    videos: Array<{ creator: string; views: number; analysis: string; visualAnalysis?: string }>;
  }>;

  if (categoryGroups.length === 0) {
    return NextResponse.json(
      { error: "Sem vídeos analisados nas categorias selecionadas. Tenta desligar o filtro de structured analysis." },
      { status: 400 }
    );
  }

  const template = readProductionTemplate();

  const sharedParams = {
    frameworkContent,
    brandProfile,
    template,
    targetDuration: body.targetDuration,
    platform: body.platform,
    creativityLevel: body.creativityLevel ?? "equilibrado" as const,
    categoryGroups,
  };

  let scriptReescrito: string;
  let filmingGuide: string;
  let editingSpec: string;
  let scriptTitle: string;

  try {
    if (mode === "scratch") {
      const result = await generateProductionBriefFromScratch({
        ...sharedParams,
        briefHint: body.briefHint!,
      });
      scriptReescrito = result.scriptReescrito;
      filmingGuide = result.filmingGuide;
      editingSpec = result.editingSpec;
      scriptTitle = `Do Zero — ${body.briefHint!.slice(0, 50)}`;
    } else {
      const result = await generateProductionBrief({
        ...sharedParams,
        scriptTitle: body.scriptTitle ?? "",
        scriptContent: body.scriptContent!,
      });
      scriptReescrito = result.scriptReescrito;
      filmingGuide = result.filmingGuide;
      editingSpec = result.editingSpec;
      scriptTitle = body.scriptTitle ?? "";
    }
  } catch (err) {
    console.error("[/api/production POST] Error:", err);
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }

  const videosUsed = categoryGroups.reduce((sum, g) => sum + g.videos.length, 0);

  const brief = {
    id: uuid(),
    dateGenerated: new Date().toISOString(),
    scriptTitle,
    categoriesUsed: JSON.stringify(body.categories),
    videosUsed,
    targetDuration: body.targetDuration,
    platform: body.platform,
    scriptReescrito,
    filmingGuide,
    editingSpec,
  };

  appendProductionBrief(brief);

  return NextResponse.json({ id: brief.id, scriptReescrito, filmingGuide, editingSpec, videosUsed });
}

/** PATCH /api/production — toggle readyForVideo */
export async function PATCH(request: Request) {
  const { id } = await request.json();
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const newValue = toggleBriefReadyForVideo(id);
  if (newValue === null) return NextResponse.json({ error: "Brief not found" }, { status: 404 });
  return NextResponse.json({ readyForVideo: newValue });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  deleteProductionBrief(id);
  return NextResponse.json({ ok: true });
}
