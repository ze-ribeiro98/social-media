import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { SystemBackground } from "../../components/SystemBackground";
import { entryProgress, entryStyle } from "../../components/helpers";
import { frostedFor, SYSTEMS, type VisualSystem } from "../../utils/colors";
import {
  EXIT_EASING,
  SPRING_SOFT_POP,
  SPRING_STANDARD_ENTRY,
} from "../../utils/spring-presets";
import { DURATIONS } from "../../utils/timing";
import { FONTS } from "../../utils/typography";

export type LowerThirdProps = {
  name: string;
  title: string;
  accentColor?: string;
  visualSystem: VisualSystem;
  position: "bottom-left" | "bottom-center" | "bottom-right";
  showBackground?: boolean;
}

export const LowerThird: React.FC<LowerThirdProps> = ({
  name,
  title,
  accentColor,
  visualSystem = "A",
  position = "bottom-left",
  showBackground = true,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const colors = SYSTEMS[visualSystem];
  const accent = accentColor ?? colors.accent;

  // Saída: tudo sai em 9 frames (300ms), anchor bottom.
  const exitStart = durationInFrames - DURATIONS.EXIT_CUBIC;
  const exit =
    frame < exitStart
      ? 1
      : interpolate(frame, [exitStart, durationInFrames - 1], [1, 0], {
          easing: EXIT_EASING,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

  const containerProgress = entryProgress(frame, fps, SPRING_STANDARD_ENTRY);
  const barProgress = entryProgress(frame, fps, SPRING_SOFT_POP, 2);
  const nameProgress = entryProgress(frame, fps, SPRING_SOFT_POP, 4);
  const titleProgress = entryProgress(frame, fps, SPRING_SOFT_POP, 6);

  const justify =
    position === "bottom-left"
      ? "flex-start"
      : position === "bottom-right"
        ? "flex-end"
        : "center";

  const glass = frostedFor(visualSystem, undefined, 28);

  return (
    <SystemBackground system={visualSystem} show={showBackground}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "flex-end",
          justifyContent: justify,
          padding: "0 80px 220px",
        }}
      >
        <div
          style={{
            ...glass,
            borderRadius: 999,
            display: "flex",
            alignItems: "stretch",
            gap: 34,
            padding: "30px 64px 30px 38px",
            transformOrigin: "center bottom",
            opacity: Math.min(1, containerProgress) * exit,
            transform: `translateY(${20 * (1 - containerProgress) + 14 * (1 - exit)}px) scale(${
              (0.9 + 0.1 * containerProgress) * (0.96 + 0.04 * exit)
            })`,
          }}
        >
          <div
            style={{
              width: 12,
              borderRadius: 999,
              background: accent,
              boxShadow: `0 0 ${18 * barProgress}px ${accent}66`,
              transform: `scaleY(${Math.min(1, barProgress)})`,
              transformOrigin: "center bottom",
            }}
          />
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "center" }}>
            <span
              style={{
                fontFamily: FONTS.display,
                fontSize: 44,
                fontWeight: 700,
                letterSpacing: -0.8,
                color: colors.text,
                lineHeight: 1.15,
                ...entryStyle(nameProgress, { fromScale: 1, fromY: 8 }),
              }}
            >
              {name}
            </span>
            <span
              style={{
                fontFamily: FONTS.body,
                fontSize: 30,
                fontWeight: 500,
                color: colors.textSecondary,
                marginTop: 4,
                lineHeight: 1.25,
                ...entryStyle(titleProgress, { fromScale: 1, fromY: 6 }),
              }}
            >
              {title}
            </span>
          </div>
        </div>
      </div>
    </SystemBackground>
  );
};
