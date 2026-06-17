import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { SystemBackground } from "../../components/SystemBackground";
import {
  entryProgress,
  entryStyle,
  motionBlurFilter,
  useExitProgress,
} from "../../components/helpers";
import { SYSTEMS, type VisualSystem } from "../../utils/colors";
import { SPRING_PRESETS, type SpringPresetName } from "../../utils/spring-presets";
import { DURATIONS } from "../../utils/timing";
import { FONTS, TYPE_SCALE, UI_SCALE } from "../../utils/typography";

export type KineticTitleProps = {
  text: string;
  subtitle?: string;
  visualSystem: VisualSystem;
  springPreset: SpringPresetName;
  highlightWord?: string; // palavra a destacar com cor accent
  showBackground?: boolean;
}

const WORD_STAGGER = 3; // frames entre palavras (2-3)
const HIGHLIGHT_EXTRA_DELAY = 2;

export const KineticTitle: React.FC<KineticTitleProps> = ({
  text,
  subtitle,
  visualSystem = "A",
  springPreset = "standard",
  highlightWord,
  showBackground = true,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const colors = SYSTEMS[visualSystem];
  const config = SPRING_PRESETS[springPreset];
  const exit = useExitProgress(DURATIONS.EXIT_CUBIC);

  const words = text.split(/\s+/).filter(Boolean);
  const normalizedHighlight = highlightWord?.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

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
          padding: 80,
          // Saída: todas as palavras saem JUNTAS em 9 frames
          opacity: exit,
          transform: `scale(${0.96 + 0.04 * exit})`,
          transformOrigin: "center center",
        }}
      >
        <h1
          style={{
            ...TYPE_SCALE.title,
            fontSize: TYPE_SCALE.title.fontSize * (UI_SCALE * 0.78),
            letterSpacing: TYPE_SCALE.title.letterSpacing * 1.6,
            fontFamily: FONTS.display,
            color: colors.text,
            textAlign: "center",
            margin: 0,
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            columnGap: "0.28em",
            rowGap: "0.1em",
            maxWidth: 920,
          }}
        >
          {words.map((word, i) => {
            const isHighlight =
              normalizedHighlight !== undefined &&
              word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "") === normalizedHighlight;
            const delay = i * WORD_STAGGER + (isHighlight ? HIGHLIGHT_EXTRA_DELAY : 0);
            const progress = entryProgress(frame, fps, config, delay);
            return (
              <span
                key={`${word}-${i}`}
                style={{
                  display: "inline-block",
                  color: isHighlight ? colors.accent : colors.text,
                  textShadow: isHighlight
                    ? `0 0 ${24 * progress}px ${colors.accentGlow}`
                    : undefined,
                  filter: motionBlurFilter(progress),
                  ...entryStyle(progress, { fromScale: 0.88, fromY: 28 }),
                }}
              >
                {word}
              </span>
            );
          })}
        </h1>
        {subtitle ? (
          <p
            style={{
              ...TYPE_SCALE.heading,
              fontSize: TYPE_SCALE.heading.fontSize * 1.6,
              fontWeight: 500,
              fontFamily: FONTS.body,
              color: colors.textSecondary,
              textAlign: "center",
              margin: "36px 0 0",
              maxWidth: 860,
              ...entryStyle(
                entryProgress(frame, fps, config, words.length * WORD_STAGGER + 4),
                { fromScale: 0.92, fromY: 18 },
              ),
            }}
          >
            {subtitle}
          </p>
        ) : null}
      </div>
    </SystemBackground>
  );
};
