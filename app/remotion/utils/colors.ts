import type { CSSProperties } from "react";

// ============================================
// SYSTEM A — Light / iOS
// ============================================
export const SYSTEM_A = {
  background: "#F5F5F7", // pale grey (NUNCA branco puro #FFF como fundo plano)
  backgroundRadial:
    "radial-gradient(ellipse at 50% 0%, #FFFFFF 0%, #F0F0F2 100%)",
  surface: "rgba(255,255,255,0.85)", // frosted glass base
  text: "#1d1d1f", // NUNCA #000000
  textSecondary: "#86868b",
  accent: "#007AFF", // iOS blue (ligeiramente dessaturado do azul primário)
  accentGlow: "rgba(0,122,255,0.3)",
  border: "rgba(255,255,255,0.3)", // inner border 30% white
};

// ============================================
// SYSTEM B — Dark
// ============================================
export const SYSTEM_B = {
  background: "#0a0a0a",
  backgroundRadial:
    "radial-gradient(ellipse at 50% 0%, #161618 0%, #0a0a0a 100%)",
  surface: "rgba(30,30,30,0.85)",
  text: "#F5F5F7",
  textSecondary: "rgba(245,245,247,0.6)",
  accent: "#007AFF",
  accentGlow: "rgba(0,122,255,0.4)",
  innerHighlight: "rgba(255,255,255,0.08)",
  border: "rgba(255,255,255,0.12)",
};

// ============================================
// SYSTEM C — Hero / Gradient
// ============================================
export const SYSTEM_C = {
  background: "#13111c",
  backgroundRadial:
    "radial-gradient(ellipse at 50% 0%, #1d1930 0%, #13111c 100%)",
  gradient1: "linear-gradient(135deg, #6366F1 0%, #8B5CF6 50%, #EC4899 100%)",
  gradient2: "linear-gradient(135deg, #3B82F6 0%, #06B6D4 100%)",
  glowHalo: "rgba(139,92,246,0.5)",
  surface: "rgba(255,255,255,0.1)",
  text: "#FFFFFF",
  textSecondary: "rgba(255,255,255,0.65)",
  accent: "#8B5CF6",
  accentGlow: "rgba(139,92,246,0.45)",
  border: "rgba(255,255,255,0.2)",
};

export type VisualSystem = "A" | "B" | "C";

export const SYSTEMS: Record<VisualSystem, typeof SYSTEM_A> = {
  A: SYSTEM_A,
  B: { ...SYSTEM_B } as typeof SYSTEM_A,
  C: { ...SYSTEM_C } as unknown as typeof SYSTEM_A,
};

// ============================================
// UNIVERSAL MATERIALS (mixins CSS)
// ============================================
export const MATERIALS = {
  // Frosted glass: 20-30px backdrop-filter, 70-85% opacity, 1px inner border
  frostedGlass: (opacity = 0.8, blur = 24): CSSProperties => ({
    background: `rgba(255,255,255,${opacity})`,
    backdropFilter: `blur(${blur}px)`,
    WebkitBackdropFilter: `blur(${blur}px)`,
    boxShadow:
      "inset 0 1px 0 rgba(255,255,255,0.3), 0 4px 24px rgba(0,0,0,0.08)",
    border: "1px solid rgba(255,255,255,0.3)",
  }),
  frostedGlassDark: (opacity = 0.85, blur = 24): CSSProperties => ({
    background: `rgba(10,10,10,${opacity})`,
    backdropFilter: `blur(${blur}px)`,
    WebkitBackdropFilter: `blur(${blur}px)`,
    boxShadow:
      "inset 0 1px 0 rgba(255,255,255,0.08), 0 4px 24px rgba(0,0,0,0.5)",
    border: "1px solid rgba(255,255,255,0.12)",
  }),
};

// Material frosted glass adequado ao sistema visual
export const frostedFor = (
  system: VisualSystem,
  opacity?: number,
  blur?: number,
): CSSProperties =>
  system === "A"
    ? MATERIALS.frostedGlass(opacity, blur)
    : MATERIALS.frostedGlassDark(opacity, blur);
