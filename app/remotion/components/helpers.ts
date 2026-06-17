import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { SpringConfig } from "remotion";
import { EXIT_EASING } from "../utils/spring-presets";
import { DURATIONS } from "../utils/timing";

// Progresso de entrada com spring (0 → 1), com delay em frames.
export const entryProgress = (
  frame: number,
  fps: number,
  config: Partial<SpringConfig>,
  delay = 0,
): number => spring({ frame: frame - delay, fps, config });

// Progresso de saída (1 → 0) nos últimos `exitFrames` da composition.
// Regra: saída sempre mais rápida que a entrada (~300ms máx).
export const useExitProgress = (exitFrames: number = DURATIONS.EXIT_CUBIC) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const exitStart = durationInFrames - exitFrames;
  if (frame < exitStart) return 1;
  return interpolate(frame, [exitStart, durationInFrames - 1], [1, 0], {
    easing: EXIT_EASING,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
};

// Estilo de entrada: scale + opacity SEMPRE em simultâneo, anchor bottom/centre.
export const entryStyle = (
  progress: number,
  opts: {
    fromScale?: number; // 0.85–0.92
    fromY?: number; // px de deslocamento inicial
    anchor?: "center bottom" | "center center";
  } = {},
) => {
  const { fromScale = 0.88, fromY = 0, anchor = "center bottom" } = opts;
  const scale = fromScale + (1 - fromScale) * progress;
  const y = fromY * (1 - progress);
  return {
    opacity: Math.min(1, Math.max(0, progress)),
    transform: `translateY(${y}px) scale(${scale})`,
    transformOrigin: anchor,
  } as const;
};

// Sombra que escala com o motion: softness cresce durante a entrada.
export const animatedShadow = (
  progress: number,
  { fromBlur = 5, toBlur = 25, color = "rgba(0,0,0,0.18)" } = {},
): string => {
  const blur = fromBlur + (toBlur - fromBlur) * progress;
  const y = 2 + 6 * progress;
  return `0 ${y}px ${blur}px ${color}`;
};

// Micro motion-blur durante o troço rápido da animação (pico a meio, 1.5–3px).
export const motionBlurFilter = (progress: number, maxBlur = 2.5): string => {
  const mid = 1 - Math.abs(progress - 0.5) * 2; // 0 nas pontas, 1 a meio
  const blur = Math.max(0, mid * maxBlur * (progress < 0.97 ? 1 : 0));
  return blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : "none";
};

// Pulsação subtil de opacidade (95–100%) para elementos estáticos em loop.
export const idlePulse = (frame: number, fps: number): number =>
  0.975 + 0.025 * Math.sin((frame / fps) * Math.PI);
