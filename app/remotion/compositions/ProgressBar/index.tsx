import React from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { SystemBackground } from "../../components/SystemBackground";
import {
  entryProgress,
  entryStyle,
  useExitProgress,
} from "../../components/helpers";
import { frostedFor, SYSTEMS, type VisualSystem } from "../../utils/colors";
import { SPRING_STANDARD_ENTRY } from "../../utils/spring-presets";
import { DURATIONS } from "../../utils/timing";
import { FONTS } from "../../utils/typography";

export type ProgressBarProps = {
  label: string;
  percentage: number; // 0-100
  color?: string;
  animated: boolean; // se true, fill anima de 0% → percentage%
  showGlow: boolean; // glow de 8-12px além da barra durante animação
  visualSystem: VisualSystem;
  showBackground?: boolean;
}

const LABEL_LEAD_FRAMES = 6; // label entra 6 frames antes do fill
const FILL_DURATION = 45; // ~1500ms a 30fps (dentro de 1200-1800ms)

export const ProgressBar: React.FC<ProgressBarProps> = ({
  label,
  percentage,
  color,
  animated = true,
  showGlow = true,
  visualSystem = "A",
  showBackground = true,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const colors = SYSTEMS[visualSystem];
  const accent = color ?? colors.accent;
  const exit = useExitProgress(DURATIONS.EXIT_CUBIC);

  const containerProgress = entryProgress(frame, fps, SPRING_STANDARD_ENTRY);
  const fillStart = LABEL_LEAD_FRAMES;

  // Fill: ease-out cubic, ~1500ms.
  const fillT = animated
    ? interpolate(frame, [fillStart, fillStart + FILL_DURATION], [0, 1], {
        easing: Easing.out(Easing.cubic),
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 1;
  const fillPct = Math.max(0, Math.min(100, percentage)) * fillT;

  // Glow forte durante o fill, diminui ao estabilizar.
  const glowStrength = showGlow ? interpolate(fillT, [0, 0.75, 1], [0.4, 1, 0.35]) : 0;

  const glass = frostedFor(visualSystem);

  return (
    <SystemBackground system={visualSystem} show={showBackground}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          opacity: exit,
          transform: `scale(${0.97 + 0.03 * exit})`,
          transformOrigin: "center bottom",
        }}
      >
        <div
          style={{
            ...glass,
            borderRadius: 48,
            padding: "70px 84px",
            width: 840,
            ...entryStyle(containerProgress, { fromScale: 0.9, fromY: 36 }),
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              marginBottom: 34,
            }}
          >
            <span
              style={{
                fontFamily: FONTS.display,
                fontSize: 42,
                fontWeight: 600,
                letterSpacing: -0.7,
                color: colors.text,
              }}
            >
              {label}
            </span>
            <span
              style={{
                fontFamily: FONTS.display,
                fontSize: 48,
                fontWeight: 700,
                letterSpacing: -1,
                color: accent,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {Math.round(fillPct)}%
            </span>
          </div>
          <div
            style={{
              height: 30,
              borderRadius: 999,
              background:
                visualSystem === "A" ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.1)",
              overflow: "visible",
            }}
          >
            <div
              style={{
                width: `${fillPct}%`,
                height: "100%",
                borderRadius: 999,
                background: `linear-gradient(90deg, ${accent} 0%, ${accent}E6 100%)`,
                filter:
                  glowStrength > 0
                    ? `drop-shadow(0 0 ${10 * glowStrength}px ${accent})`
                    : "none",
              }}
            />
          </div>
        </div>
      </div>
    </SystemBackground>
  );
};
