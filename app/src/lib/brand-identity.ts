import fs from "fs";
import path from "path";

/**
 * Identidade visual da marca — alimenta a geração de clips (cores/fonte/logo).
 * Persistida em data/brand-identity.json. As cores são hex; fontFamily é uma
 * das chaves curadas em src/lib/brand-fonts.ts (carregadas no Remotion).
 */
export interface BrandIdentity {
  /** Cor principal / accent dos elementos */
  primaryColor: string;
  /** Cor secundária (superfícies/realces secundários) */
  secondaryColor: string;
  /** Cor de ênfase/destaque (keywords) */
  accentColor: string;
  /** Superfície escura (raisin) */
  darkColor: string;
  /** Texto/superfície clara */
  lightColor: string;
  /** Chave da fonte curada (ex.: "Space Grotesk") */
  fontFamily: string;
  /** Caminho público do logótipo (ex.: /logos/brand-logo.png) */
  logoPath?: string;
}

const FILE = path.join(process.cwd(), "..", "data", "brand-identity.json");

export const DEFAULT_BRAND_IDENTITY: BrandIdentity = {
  primaryColor: "#CFFF05",
  secondaryColor: "#1E2434",
  accentColor: "#f7c204",
  darkColor: "#0F121A",
  lightColor: "#F5F5F7",
  fontFamily: "Helvetica Neue",
  logoPath: "",
};

export function readBrandIdentity(): BrandIdentity {
  try {
    const raw = fs.readFileSync(FILE, "utf-8");
    return { ...DEFAULT_BRAND_IDENTITY, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_BRAND_IDENTITY };
  }
}

export function writeBrandIdentity(identity: BrandIdentity): void {
  fs.writeFileSync(FILE, JSON.stringify(identity, null, 2), "utf-8");
}

/**
 * Props da marca para injetar nos inputProps de render/preview. Os templates
 * leem accent/dark/light/fontFamily via resolveBrand(). Props por clip têm
 * prioridade (faz spread destes ANTES dos do clip).
 */
export function brandRenderProps(): Record<string, unknown> {
  const b = readBrandIdentity();
  return {
    accent: b.primaryColor,
    dark: b.darkColor,
    light: b.lightColor,
    fontFamily: b.fontFamily,
  };
}
