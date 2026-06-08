import { NextResponse } from "next/server";
import { v4 as uuid } from "uuid";
import {
  readSynthesis,
  writeSynthesis,
  appendSynthesis,
  readBrandProfile,
  readCategories,
  readVideos,
  readCreators,
} from "@/lib/csv";
import { generateSynthesis } from "@/lib/claude";
import { readSynthesisTemplate } from "@/lib/synthesis-template";

export async function GET() {
  const items = readSynthesis();
  return NextResponse.json(items);
}

export async function POST(request: Request) {
  const body: {
    categories: string[];
    videosPerCategory: number;
    source: "top_views" | "starred" | "recent";
  } = await request.json();

  const brandProfile = readBrandProfile();
  const allCategories = readCategories();
  const allVideos = readVideos();
  const creators = readCreators();

  const categoryGroups = body.categories
    .map((catName) => {
      const category = allCategories.find((c) => c.name === catName);
      if (!category) return null;

      const categoryCreatorNames = new Set(
        creators.filter((c) => c.category === catName).map((c) => c.username)
      );

      let pool = allVideos.filter((v) => categoryCreatorNames.has(v.creator) && v.analysis);

      if (body.source === "starred") {
        pool = pool.filter((v) => v.starred);
      } else if (body.source === "recent") {
        pool = [...pool].sort(
          (a, b) => new Date(b.dateAdded).getTime() - new Date(a.dateAdded).getTime()
        );
      } else {
        pool = [...pool].sort((a, b) => b.views - a.views);
      }

      const videos = pool.slice(0, body.videosPerCategory).map((v) => ({
        creator: v.creator,
        views: v.views,
        analysis: v.analysis,
      }));

      if (videos.length === 0) return null;

      return { category, videos };
    })
    .filter(Boolean) as Array<{
    category: ReturnType<typeof readCategories>[0];
    videos: Array<{ creator: string; views: number; analysis: string }>;
  }>;

  if (categoryGroups.length === 0) {
    return NextResponse.json(
      { error: "Sem vídeos disponíveis para as categorias selecionadas" },
      { status: 400 }
    );
  }

  const template = readSynthesisTemplate();
  const output = await generateSynthesis(categoryGroups, brandProfile, template);

  const totalVideos = categoryGroups.reduce((sum, g) => sum + g.videos.length, 0);
  const categoryNames = categoryGroups.map((g) => g.category.displayName).join(", ");
  const date = new Date().toLocaleDateString("pt-PT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const synthesis = {
    id: uuid(),
    dateGenerated: new Date().toISOString(),
    categories: JSON.stringify(body.categories),
    videosUsed: totalVideos,
    output,
    title: `Síntese: ${categoryNames} — ${date}`,
  };

  appendSynthesis(synthesis);

  return NextResponse.json(synthesis);
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const items = readSynthesis().filter((s) => s.id !== id);
  writeSynthesis(items);
  return NextResponse.json({ ok: true });
}
