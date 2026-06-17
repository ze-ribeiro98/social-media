import React, { createContext, useContext } from "react";
import { AbsoluteFill, getInputProps } from "remotion";
import { brandFontFamily } from "./brand-fonts";

// Tema da marca resolvido a partir dos inputProps (injetados no render/preview
// a partir da Imagem de Marca, ou definidos por clip). Fallback aos valores
// históricos quando ausentes.
const DEFAULTS = { accent: "#CFFF05", dark: "#0F121A", light: "#F5F5F7", fontKey: "Helvetica Neue" };

export interface BrandTheme {
  accent: string;
  /** "r, g, b" do accent — para usar em rgba(${accentRgb}, alpha) */
  accentRgb: string;
  dark: string;
  light: string;
  /** Família CSS pronta a usar em fontFamily */
  font: string;
  /** Multiplicador de tamanho de texto/espaçamento por clip (0.6–1.4) */
  textScale: number;
}

function hexToRgb(hex: string): string {
  const m = hex.replace("#", "").match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return "207, 255, 5";
  return `${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}`;
}

function clampScale(v: unknown): number {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return 1;
  return Math.min(1.4, Math.max(0.6, n));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function resolveBrand(props: Record<string, any> = {}): BrandTheme {
  const accent = typeof props.accent === "string" && props.accent ? props.accent : DEFAULTS.accent;
  const dark = typeof props.dark === "string" && props.dark ? props.dark : DEFAULTS.dark;
  const light = typeof props.light === "string" && props.light ? props.light : DEFAULTS.light;
  const fontKey = typeof props.fontFamily === "string" && props.fontFamily ? props.fontFamily : DEFAULTS.fontKey;
  return {
    accent,
    accentRgb: hexToRgb(accent),
    dark,
    light,
    font: brandFontFamily(fontKey),
    textScale: clampScale(props.textScale),
  };
}

// Contexto usado pelo Player (onde getInputProps() é proibido). No render/Studio
// não há provider e usamos getInputProps().
const BrandContext = createContext<BrandTheme | null>(null);

/**
 * HOC que lê o tema dos próprios props (inputProps chegam como props no Player
 * E no render) e disponibiliza-o via contexto aos templates. Aplicado às
 * compositions no registry (caminho do Player).
 */
// Boundary render-safe: se um template lançar (props imperfeitos), renderiza um
// frame transparente em vez de falhar o render/preview inteiro.
class SafeBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) {
      return React.createElement(AbsoluteFill, { style: { backgroundColor: "transparent" } });
    }
    return this.props.children;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function withBrand<P extends Record<string, any>>(Comp: React.ComponentType<P>): React.FC<P> {
  const Wrapped: React.FC<P> = (props) =>
    React.createElement(
      BrandContext.Provider,
      { value: resolveBrand(props) },
      React.createElement(SafeBoundary, null, React.createElement(Comp, props)),
    );
  Wrapped.displayName = `withBrand(${Comp.displayName || Comp.name || "Comp"})`;
  return Wrapped;
}

/**
 * Tema da marca. No Player lê o contexto (fornecido por withBrand); no
 * render/Studio cai em getInputProps() (legal nesses contextos).
 */
export function useBrand(): BrandTheme {
  const ctx = useContext(BrandContext);
  if (ctx) return ctx;
  return resolveBrand(getInputProps() as Record<string, unknown>);
}
