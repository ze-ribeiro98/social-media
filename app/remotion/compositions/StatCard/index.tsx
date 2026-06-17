import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { SystemBackground } from "../../components/SystemBackground";
import {
  animatedShadow,
  entryProgress,
  entryStyle,
  useExitProgress,
} from "../../components/helpers";
import { frostedFor, SYSTEMS, type VisualSystem } from "../../utils/colors";
import { SPRING_SOFT_POP, SPRING_STANDARD_ENTRY } from "../../utils/spring-presets";
import { DURATIONS } from "../../utils/timing";
import { FONTS } from "../../utils/typography";

export type StatCardProps = {
  value: string; // "83%", "2.4M", etc.
  label: string;
  context?: string; // linha de contexto extra opcional
  visualSystem: VisualSystem;
  accentColor?: string; // cor do valor (por defeito accent do sistema)
  showBackground?: boolean;
}

export const StatCard: React.FC<StatCardProps> = ({
  value,
  label,
  context,
  visualSystem = "A",
  accentColor,
  showBackground = true,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const colors = SYSTEMS[visualSystem];
  const accent = accentColor ?? colors.accent;
  const exit = useExitProgress(DURATIONS.EXIT_CUBIC);

  // Card entra do baixo (+40px) com Standard Entry; sombra escala com o motion.
  const cardProgress = entryProgress(frame, fps, SPRING_STANDARD_ENTRY);
  // Valor numérico: Soft Pop com delay de 3 frames após o card.
  const valueProgress = entryProgress(frame, fps, SPRING_SOFT_POP, 3);
  const contextProgress = entryProgress(frame, fps, SPRING_SOFT_POP, 6);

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
            borderRadius: 56,
            padding: "88px 104px",
            minWidth: 620,
            textAlign: "center",
            boxShadow: `${glass.boxShadow}, ${animatedShadow(cardProgress, {
              fromBlur: 5,
              toBlur: 25,
              color: visualSystem === "A" ? "rgba(0,0,0,0.14)" : "rgba(0,0,0,0.45)",
            })}`,
            ...entryStyle(cardProgress, { fromScale: 0.88, fromY: 40 }),
          }}
        >
          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 176,
              fontWeight: 700,
              letterSpacing: -5,
              lineHeight: 1.05,
              color: accent,
              textShadow: `0 0 ${30 * valueProgress}px ${colors.accentGlow}`,
              ...entryStyle(valueProgress, { fromScale: 0.86, fromY: 14, anchor: "center center" }),
            }}
          >
            {value}
          </div>
          <div
            style={{
              fontFamily: FONTS.body,
              fontSize: 46,
              fontWeight: 600,
              letterSpacing: -0.8,
              marginTop: 22,
              color: colors.text,
              ...entryStyle(valueProgress, { fromScale: 0.92, fromY: 10 }),
            }}
          >
            {label}
          </div>
          {context ? (
            <div
              style={{
                fontFamily: FONTS.body,
                fontSize: 32,
                fontWeight: 400,
                marginTop: 14,
                color: colors.textSecondary,
                ...entryStyle(contextProgress, { fromScale: 0.94, fromY: 8 }),
              }}
            >
              {context}
            </div>
          ) : null}
        </div>
      </div>
    </SystemBackground>
  );
};
