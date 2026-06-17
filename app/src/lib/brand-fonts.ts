/**
 * Lista curada de fontes de marca (client-safe — sem imports do Remotion).
 * O `key` é guardado em BrandIdentity.fontFamily e usado como família CSS;
 * o módulo remotion/utils/brand-fonts.ts carrega cada uma via @remotion/google-fonts.
 */
export interface CuratedFont {
  /** Família CSS / chave guardada (ex.: "Space Grotesk") */
  key: string;
  label: string;
}

export const CURATED_FONTS: CuratedFont[] = [
  { key: "Helvetica Neue", label: "Helvetica Neue" },
  { key: "Space Grotesk", label: "Space Grotesk" },
  { key: "Inter", label: "Inter" },
  { key: "Plus Jakarta Sans", label: "Plus Jakarta Sans" },
  { key: "Manrope", label: "Manrope" },
  { key: "Sora", label: "Sora" },
  { key: "Outfit", label: "Outfit" },
  { key: "DM Sans", label: "DM Sans" },
  { key: "Bricolage Grotesque", label: "Bricolage Grotesque" },
  { key: "Geist", label: "Geist" },
  { key: "Figtree", label: "Figtree" },
];

export const CURATED_FONT_KEYS = CURATED_FONTS.map((f) => f.key);

/** Família CSS completa com fallbacks, a partir da chave da fonte. */
export function fontFamilyCss(key: string): string {
  const safe = CURATED_FONT_KEYS.includes(key) ? key : "Space Grotesk";
  return `"${safe}", system-ui, -apple-system, sans-serif`;
}
