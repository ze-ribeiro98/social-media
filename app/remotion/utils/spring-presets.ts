import type { SpringConfig } from "remotion";
import { Easing } from "remotion";

// Standard Entry — cards, widgets, modais (~600ms, ~5% overshoot)
export const SPRING_STANDARD_ENTRY: Partial<SpringConfig> = {
  stiffness: 180,
  damping: 20,
  mass: 1,
  overshootClamping: false,
};

// Soft Pop — toggles, badges, chips de notificação (~450ms)
export const SPRING_SOFT_POP: Partial<SpringConfig> = {
  stiffness: 260,
  damping: 22,
  mass: 1.1,
  overshootClamping: false,
};

// Heavy Settle — elementos hero grandes (~800ms)
export const SPRING_HEAVY_SETTLE: Partial<SpringConfig> = {
  stiffness: 140,
  damping: 24,
  mass: 1.3,
  overshootClamping: false,
};

export type SpringPresetName = "standard" | "soft" | "heavy";

export const SPRING_PRESETS: Record<SpringPresetName, Partial<SpringConfig>> = {
  standard: SPRING_STANDARD_ENTRY,
  soft: SPRING_SOFT_POP,
  heavy: SPRING_HEAVY_SETTLE,
};

// Saída — sempre mais rápida que a entrada (~300ms = 9 frames a 30fps).
// Usar com interpolate(): easing EXIT_EASING, duração EXIT_CUBIC frames.
export const EXIT_EASING = Easing.bezier(0.32, 0, 0.67, 0);
