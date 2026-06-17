import { loadFont } from "@remotion/google-fonts/Inter";

// Inter via Google Fonts (proxy do SF Pro). NUNCA Helvetica, Roboto ou Arial.
const { fontFamily: interFamily } = loadFont("normal", {
  weights: ["400", "500", "600", "700"],
  subsets: ["latin", "latin-ext"],
});

export const FONTS = {
  display: `"${interFamily}", -apple-system, sans-serif`,
  body: `"${interFamily}", -apple-system, sans-serif`,
};

export const TYPE_SCALE = {
  hero: { fontSize: 72, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05 },
  title: { fontSize: 48, fontWeight: 700, letterSpacing: -1.5, lineHeight: 1.1 },
  heading: { fontSize: 32, fontWeight: 600, letterSpacing: -0.5, lineHeight: 1.2 },
  body: { fontSize: 17, fontWeight: 400, letterSpacing: -0.2, lineHeight: 1.5 },
  caption: { fontSize: 13, fontWeight: 500, letterSpacing: 0, lineHeight: 1.4 },
  label: { fontSize: 11, fontWeight: 600, letterSpacing: 0.5, lineHeight: 1.3 },
} as const;

// Em 1080x1920 os tamanhos base (pensados para ~390pt de largura) são
// multiplicados — factor ~2.7 mantém proporções de UI iOS reais.
export const UI_SCALE = 2.7;

export const scaled = (style: { fontSize: number; fontWeight: number; letterSpacing: number; lineHeight: number }) => ({
  ...style,
  fontSize: style.fontSize * UI_SCALE,
  letterSpacing: style.letterSpacing * UI_SCALE,
});
