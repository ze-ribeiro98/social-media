import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { SystemBackground } from "../../components/SystemBackground";
import {
  entryProgress,
  entryStyle,
  idlePulse,
} from "../../components/helpers";
import { frostedFor, SYSTEMS, type VisualSystem } from "../../utils/colors";
import { EXIT_EASING, SPRING_SOFT_POP } from "../../utils/spring-presets";
import { DURATIONS } from "../../utils/timing";
import { FONTS } from "../../utils/typography";

export type NotificationChipProps = {
  icon?: string; // emoji ou char
  text: string;
  subtext?: string;
  visualSystem: VisualSystem;
  glowColor?: string;
  showBackground?: boolean;
}

export const NotificationChip: React.FC<NotificationChipProps> = ({
  icon,
  text,
  subtext,
  visualSystem = "A",
  glowColor,
  showBackground = true,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const colors = SYSTEMS[visualSystem];

  // Soft Pop: 14 frames in, 8 frames out (saída mais rápida que entrada).
  const progress = entryProgress(frame, fps, SPRING_SOFT_POP);
  const exitStart = durationInFrames - DURATIONS.NOTIFICATION_CHIP_OUT;
  const exit =
    frame < exitStart
      ? 1
      : interpolate(frame, [exitStart, durationInFrames - 1], [1, 0], {
          easing: EXIT_EASING,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

  // Pulsação subtil (95-100%) quando estático.
  const settled = progress > 0.98 && frame < exitStart;
  const pulse = settled ? idlePulse(frame, fps) : 1;

  const glow = glowColor
    ? `0 0 ${36 * progress}px ${glowColor}, 0 0 ${90 * progress}px ${glowColor}40`
    : "";
  const glass = frostedFor(visualSystem, undefined, 28);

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
          transform: `scale(${0.94 + 0.06 * exit})`,
          transformOrigin: "center center",
        }}
      >
        <div
          style={{
            ...glass,
            borderRadius: 999,
            display: "flex",
            alignItems: "center",
            gap: 30,
            padding: subtext ? "34px 60px" : "30px 56px",
            boxShadow: [glass.boxShadow, glow].filter(Boolean).join(", "),
            ...entryStyle(progress, {
              fromScale: 0.86,
              fromY: 24,
              anchor: "center center",
            }),
            opacity: Math.min(1, progress) * pulse,
          }}
        >
          {icon ? <span style={{ fontSize: 72, lineHeight: 1 }}>{icon}</span> : null}
          <div style={{ textAlign: "left" }}>
            <div
              style={{
                fontFamily: FONTS.display,
                fontSize: 42,
                fontWeight: 600,
                letterSpacing: -0.7,
                color: colors.text,
                lineHeight: 1.2,
              }}
            >
              {text}
            </div>
            {subtext ? (
              <div
                style={{
                  fontFamily: FONTS.body,
                  fontSize: 32,
                  fontWeight: 400,
                  color: colors.textSecondary,
                  marginTop: 6,
                  lineHeight: 1.3,
                }}
              >
                {subtext}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </SystemBackground>
  );
};
