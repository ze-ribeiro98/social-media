import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { SystemBackground } from "../../components/SystemBackground";
import { entryProgress, entryStyle, useExitProgress } from "../../components/helpers";
import { frostedFor, SYSTEMS, type VisualSystem } from "../../utils/colors";
import { SPRING_SOFT_POP, SPRING_STANDARD_ENTRY } from "../../utils/spring-presets";
import { DURATIONS, staggerDelay } from "../../utils/timing";
import { FONTS } from "../../utils/typography";

export type IconGridProps = {
  items: Array<{ icon: string; label: string }>;
  columns: 2 | 3 | 4;
  visualSystem: VisualSystem;
  highlightIndex?: number; // item a destacar com glow
  showBackground?: boolean;
}

export const IconGrid: React.FC<IconGridProps> = ({
  items,
  columns = 2,
  visualSystem = "A",
  highlightIndex,
  showBackground = true,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const colors = SYSTEMS[visualSystem];
  const exit = useExitProgress(DURATIONS.EXIT_CUBIC);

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
          transformOrigin: "center center",
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${columns}, 1fr)`,
            gap: 36,
            width: columns >= 4 ? 960 : columns === 3 ? 880 : 760,
          }}
        >
          {items.map((item, i) => {
            const delay = staggerDelay(i, items.length);
            const progress = entryProgress(frame, fps, SPRING_STANDARD_ENTRY, delay);
            const isHighlighted = highlightIndex === i;

            // Destaque: pop extra 100% → 108% → 100% após a entrada.
            const popDelay = delay + 14;
            const pop = isHighlighted
              ? entryProgress(frame, fps, SPRING_SOFT_POP, popDelay)
              : 0;
            const popScale = isHighlighted
              ? 1 + 0.08 * Math.sin(Math.min(1, pop) * Math.PI)
              : 1;
            const glow = isHighlighted
              ? `0 0 ${interpolate(Math.min(1, pop), [0, 1], [0, 34])}px ${colors.accentGlow}`
              : "";

            const glass = frostedFor(visualSystem);
            return (
              <div
                key={`${item.label}-${i}`}
                style={{
                  ...glass,
                  borderRadius: 44,
                  padding: "52px 28px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 22,
                  border: isHighlighted
                    ? `2px solid ${colors.accent}55`
                    : (glass.border as string),
                  boxShadow: [glass.boxShadow, glow].filter(Boolean).join(", "),
                  ...entryStyle(progress, { fromScale: 0.88, fromY: 26 }),
                  transform: `${entryStyle(progress, { fromScale: 0.88, fromY: 26 }).transform} scale(${popScale})`,
                }}
              >
                <span style={{ fontSize: 92, lineHeight: 1 }}>{item.icon}</span>
                <span
                  style={{
                    fontFamily: FONTS.body,
                    fontSize: 32,
                    fontWeight: 600,
                    letterSpacing: -0.4,
                    color: colors.text,
                    textAlign: "center",
                    lineHeight: 1.25,
                  }}
                >
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </SystemBackground>
  );
};
