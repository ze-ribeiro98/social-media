import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { SystemBackground } from "../../components/SystemBackground";
import { entryProgress, useExitProgress } from "../../components/helpers";
import { frostedFor, SYSTEMS, type VisualSystem } from "../../utils/colors";
import { SPRING_STANDARD_ENTRY } from "../../utils/spring-presets";
import { DURATIONS } from "../../utils/timing";
import { FONTS } from "../../utils/typography";

export type SplitRevealProps = {
  // Conteúdo React directo (uso programático) ou texto (uso via inputProps JSON)
  topContent?: React.ReactNode;
  bottomContent?: React.ReactNode;
  topText?: string;
  bottomText?: string;
  delayBetweenHalves?: number; // em frames, sugerido ~4 (120ms)
  visualSystem: VisualSystem;
  showBackground?: boolean;
}

const Half: React.FC<{
  progress: number;
  visualSystem: VisualSystem;
  children: React.ReactNode;
}> = ({ progress, visualSystem, children }) => {
  const clip = interpolate(progress, [0, 1], [100, 0]); // clip-path 0% → 100% height
  const glass = frostedFor(visualSystem);
  return (
    <div
      style={{
        ...glass,
        borderRadius: 48,
        padding: "64px 72px",
        width: 820,
        clipPath: `inset(${clip}% 0% 0% 0%)`,
        opacity: Math.min(1, progress * 1.4),
        transform: `translateY(${(1 - progress) * 30}px) scale(${0.92 + 0.08 * progress})`,
        transformOrigin: "center bottom",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {children}
    </div>
  );
};

export const SplitReveal: React.FC<SplitRevealProps> = ({
  topContent,
  bottomContent,
  topText,
  bottomText,
  delayBetweenHalves = 4,
  visualSystem = "A",
  showBackground = true,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const colors = SYSTEMS[visualSystem];
  const exit = useExitProgress(DURATIONS.EXIT_CUBIC);

  const topProgress = entryProgress(frame, fps, SPRING_STANDARD_ENTRY);
  const bottomProgress = entryProgress(
    frame,
    fps,
    SPRING_STANDARD_ENTRY,
    delayBetweenHalves,
  );

  const textStyle: React.CSSProperties = {
    fontFamily: FONTS.display,
    fontSize: 52,
    fontWeight: 600,
    letterSpacing: -1,
    lineHeight: 1.25,
    color: colors.text,
    textAlign: "center",
  };

  return (
    <SystemBackground system={visualSystem} show={showBackground}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 36,
          opacity: exit,
          transform: `scale(${0.97 + 0.03 * exit})`,
          transformOrigin: "center center",
        }}
      >
        <Half progress={topProgress} visualSystem={visualSystem}>
          {topContent ?? <span style={textStyle}>{topText}</span>}
        </Half>
        <Half progress={bottomProgress} visualSystem={visualSystem}>
          {bottomContent ?? <span style={textStyle}>{bottomText}</span>}
        </Half>
      </div>
    </SystemBackground>
  );
};
