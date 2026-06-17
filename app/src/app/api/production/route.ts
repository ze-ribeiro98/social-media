import { NextResponse } from "next/server";
import { readFileSync, writeFileSync, existsSync, readdirSync } from "fs";
import path from "path";
import { readBrandProfile, readCategories, readVideos } from "@/lib/csv";
import { readProductionTemplate } from "@/lib/production-template";
import {
  listBriefDocuments,
  readBriefDocument,
  deleteBriefDocument,
  toggleBriefDocumentReady,
} from "@/lib/briefs";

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

/** GET /api/production — scripts list; ?list=briefs; ?list=readiness; ?brief=<id> */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const list = searchParams.get("list");
  const briefId = searchParams.get("brief");

  if (briefId) {
    const doc = readBriefDocument(briefId);
    if (!doc) return NextResponse.json({ error: "Brief não encontrado" }, { status: 404 });
    return NextResponse.json(doc);
  }

  if (list === "briefs") {
    return NextResponse.json(listBriefDocuments());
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
        id: "template_script",
        group: "Template de Produção",
        label: "Instruções — Script (Secção 0)",
        status: template.scriptInstructions ? "ok" : "empty",
        preview: template.scriptInstructions ? template.scriptInstructions.slice(0, 80) + "…" : "Não configurado",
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

// A geração de briefs vive agora em rotas dedicadas:
//   POST /api/production/scripts       → Secção 0 (3 versões + cria o doc)
//   PUT/POST /api/production/final-script → Script Final (manual / AI-assist)
//   POST /api/production/filming-guide → Secção A
//   POST /api/production/editing-spec  → Secção B

/** PATCH /api/production — toggle readyForVideo */
export async function PATCH(request: Request) {
  const { id } = await request.json();
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const newValue = toggleBriefDocumentReady(id);
  if (newValue === null) return NextResponse.json({ error: "Brief not found" }, { status: 404 });
  return NextResponse.json({ readyForVideo: newValue });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  deleteBriefDocument(id);
  return NextResponse.json({ ok: true });
}
