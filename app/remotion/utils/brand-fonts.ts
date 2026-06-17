// Carrega TODAS as fontes curadas no projeto Remotion, para que qualquer fonte
// escolhida na Imagem de Marca (e a Space Grotesk dos skill templates) renderize
// de facto — em vez de cair em system-ui. Importado por remotion/Root.tsx e por
// remotion-custom/entry.tsx. Side-effect no load do módulo.
import { loadFont as loadSpaceGrotesk } from "@remotion/google-fonts/SpaceGrotesk";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadPlusJakarta } from "@remotion/google-fonts/PlusJakartaSans";
import { loadFont as loadManrope } from "@remotion/google-fonts/Manrope";
import { loadFont as loadSora } from "@remotion/google-fonts/Sora";
import { loadFont as loadOutfit } from "@remotion/google-fonts/Outfit";
import { loadFont as loadDMSans } from "@remotion/google-fonts/DMSans";
import { loadFont as loadBricolage } from "@remotion/google-fonts/BricolageGrotesque";
import { loadFont as loadGeist } from "@remotion/google-fonts/Geist";
import { loadFont as loadFigtree } from "@remotion/google-fonts/Figtree";

// loadFont() sem argumentos carrega os pesos por defeito de cada fonte (cada
// fonte tem um union de pesos diferente, por isso evitamos passar opções).
export const BRAND_FONT_FAMILIES: Record<string, string> = {
  "Space Grotesk": loadSpaceGrotesk().fontFamily,
  Inter: loadInter().fontFamily,
  "Plus Jakarta Sans": loadPlusJakarta().fontFamily,
  Manrope: loadManrope().fontFamily,
  Sora: loadSora().fontFamily,
  Outfit: loadOutfit().fontFamily,
  "DM Sans": loadDMSans().fontFamily,
  "Bricolage Grotesque": loadBricolage().fontFamily,
  Geist: loadGeist().fontFamily,
  Figtree: loadFigtree().fontFamily,
};

// Fontes de sistema (não Google) — usadas diretamente, sem loadFont.
const SYSTEM_FONTS = new Set(["Helvetica Neue"]);

export function brandFontFamily(key?: string): string {
  if (key && SYSTEM_FONTS.has(key)) {
    return `"${key}", -apple-system, BlinkMacSystemFont, sans-serif`;
  }
  const fam = (key && BRAND_FONT_FAMILIES[key]) || BRAND_FONT_FAMILIES["Space Grotesk"];
  return `"${fam}", system-ui, -apple-system, sans-serif`;
}
