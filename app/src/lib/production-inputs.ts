import { readFileSync, existsSync } from "fs";
import path from "path";
import { readBrandProfile, readCategories, readVideos } from "./csv";
import { readBrandIdentity } from "./brand-identity";
import { readProductionTemplate } from "./production-template";
import { readyInspirationVideos } from "./inspiration";
import type { CategoryGroup, InspirationVideoContext, SectionParams } from "./claude";
import type { BriefDocument } from "./types";

const FRAMEWORK_FILE = path.join(process.cwd(), "..", "data", "strategy", "framework.md");

export function readFrameworkContent(): string {
  return existsSync(FRAMEWORK_FILE) ? readFileSync(FRAMEWORK_FILE, "utf-8") : "";
}

/** Top 7 vídeos analisados por views em cada categoria seleccionada. */
export function buildCategoryGroups(categories: string[], onlyStructured: boolean): CategoryGroup[] {
  const allCategories = readCategories();
  const allVideos = readVideos();

  return categories
    .map((catName) => {
      const cat = allCategories.find((c) => c.name === catName);
      if (!cat) return null;

      const pool = allVideos
        .filter((v) => v.category === catName && v.analysis && (!onlyStructured || v.visualAnalysis))
        .sort((a, b) => b.views - a.views)
        .slice(0, 7);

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
    .filter(Boolean) as CategoryGroup[];
}

/** Vídeos de inspiração globais analisados (peso 2x). */
export function gatherInspiration(): InspirationVideoContext[] {
  return readyInspirationVideos().map((v) => ({
    url: v.url,
    weight: v.weight,
    analysis: v.analysis!,
  }));
}

function parseCategoriesUsed(categoriesUsed: string): string[] {
  try {
    const parsed = JSON.parse(categoriesUsed);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

/**
 * Monta os SectionParams (Secções A/B) a partir de um BriefDocument com
 * finalScript guardado. Lança erro se o Script Final ainda não existir.
 */
export function buildSectionParamsFromDoc(doc: BriefDocument): SectionParams {
  if (!doc.finalScript?.text?.trim()) {
    throw new Error("O Script Final ainda não foi guardado — guarda-o antes de gerar as Secções A/B");
  }
  const categories = parseCategoriesUsed(doc.categoriesUsed);
  const categoryGroups = buildCategoryGroups(categories, !!doc.onlyStructured);
  if (categoryGroups.length === 0) {
    throw new Error("Sem vídeos analisados nas categorias deste brief");
  }
  return {
    frameworkContent: readFrameworkContent(),
    brandProfile: readBrandProfile(),
    template: readProductionTemplate(),
    scriptTitle: doc.scriptTitle,
    finalScript: doc.finalScript.text,
    targetDuration: doc.targetDuration,
    platform: doc.platform,
    categoryGroups,
    inspirationVideos: gatherInspiration(),
    brandIdentity: readBrandIdentity(),
  };
}
