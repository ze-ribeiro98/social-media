import { NextResponse } from "next/server";
import { readBrandProfile, readCategories, readVideos } from "@/lib/csv";
import { readProductionTemplate } from "@/lib/production-template";
import {
  listBriefDocuments,
  readBriefDocument,
  deleteBriefDocument,
  toggleBriefDocumentReady,
} from "@/lib/briefs";

/** GET /api/production — ?list=briefs; ?list=context; ?list=readiness; ?brief=<id> */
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

    const analyzed = videos.filter((v) => v.analysis);
    const withStructured = videos.filter((v) => v.visualAnalysis);

    const brandFilled = [brand.name, brand.identity, brand.audience, brand.strategy].filter(Boolean).length;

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
        status: brandFilled === 4 ? "ok" : brandFilled > 0 ? "partial" : "empty",
        preview: brandFilled === 4 ? `${brand.name} — ${brand.identity.slice(0, 60)}…` : `${brandFilled}/4 campos preenchidos`,
        href: "/configuracoes?tab=marca",
      },
      {
        id: "template_role",
        group: "Template de Produção",
        label: "Papel & Regras do Claude",
        status: template.roleAndRules ? "ok" : "empty",
        preview: template.roleAndRules ? template.roleAndRules.slice(0, 80) + "…" : "Não configurado",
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
      categories: {
        total: categories.length,
        withProductionRole: categories.filter((c) => c.productionRole).length,
      },
    });
  }

  return NextResponse.json(listBriefDocuments());
}

// A geração de briefs vive agora em rotas dedicadas:
//   POST /api/production/scripts       → Secção 0 (3 versões + cria o doc)
//   PUT/POST /api/production/final-script → Script Final (manual / AI-assist)
//   POST /api/production/filming-guide → Secção A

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
