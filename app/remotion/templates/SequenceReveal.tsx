import React from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { TransitionSeries, springTiming, linearTiming } from "@remotion/transitions";
import type { TransitionPresentation } from "@remotion/transitions";
import { slide } from "@remotion/transitions/slide";
import { fade } from "@remotion/transitions/fade";
import { wipe } from "@remotion/transitions/wipe";
import { useBrand } from "../utils/brand-theme";
import { useTypeBase } from "./motion";
import { AutoFitText } from "../components/AutoFitText";

export type SequenceRevealStep = {
  /** Linha pequena por cima (kicker). */
  kicker?: string;
  /** Frase principal do passo. */
  text: string;
  /** Destaca este passo (cartão accent). */
  highlight?: boolean;
};

export type SequenceRevealProps = {
  steps: SequenceRevealStep[];
  /** Tipo de transição entre passos. */
  transition?: "slide" | "fade" | "wipe";
};

const PRESENT = {
  slide: () => slide({ direction: "from-bottom" }),
  fade: () => fade(),
  wipe: () => wipe({ direction: "from-left" }),
};

/**
 * Sequência de passos/frases que se sucedem com transições reais
 * (TransitionSeries de @remotion/transitions) — slide/fade/wipe — em vez de
 * tudo aparecer de uma vez. Overlay transparente. Usar para enumerar passos,
 * revelar uma ideia faseada, ou contar uma micro-história.
 */
export const SequenceReveal: React.FC<SequenceRevealProps> = ({ steps, transition = "slide" }) => {
  const { durationInFrames, width } = useVideoConfig();
  const { accent, accentRgb, dark, light, font } = useBrand();
  const typeBase = useTypeBase();

  const items = (Array.isArray(steps) ? steps : []).slice(0, 6);
  if (items.length === 0) return <AbsoluteFill />;

  // Distribui a duração: cada passo fica visível um troço + sobreposição da
  // transição. transitionDuration ~10 frames; cada sequência divide o resto.
  const tDur = 10;
  const totalTransitions = items.length - 1;
  const seqDur = Math.max(
    18,
    Math.floor((durationInFrames + totalTransitions * tDur) / items.length),
  );

  // Presentations têm props diferentes (slide/fade/wipe) — uniformizamos o tipo
  // para o TransitionSeries.Transition aceitar qualquer uma.
  const present = (PRESENT[transition] ?? PRESENT.slide)() as TransitionPresentation<Record<string, unknown>>;
  const timing =
    transition === "wipe"
      ? linearTiming({ durationInFrames: tDur })
      : springTiming({ config: { damping: 200 }, durationInFrames: tDur });

  const cardW = Math.round(width * 0.82);

  return (
    <AbsoluteFill>
      <TransitionSeries>
        {items.flatMap((step, i) => {
          const seq = (
            <TransitionSeries.Sequence key={`s${i}`} durationInFrames={seqDur}>
              <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
                <div
                  style={{
                    width: cardW,
                    padding: `${Math.round(typeBase * 0.05)}px ${Math.round(typeBase * 0.045)}px`,
                    borderRadius: Math.round(typeBase * 0.02),
                    backgroundColor: step.highlight ? accent : dark,
                    border: `2px solid ${step.highlight ? accent : `rgba(${accentRgb},0.45)`}`,
                    boxShadow: `0 ${Math.round(typeBase * 0.012)}px ${Math.round(typeBase * 0.04)}px rgba(0,0,0,0.4)`,
                    display: "flex",
                    flexDirection: "column",
                    gap: Math.round(typeBase * 0.016),
                    alignItems: "flex-start",
                  }}
                >
                  {step.kicker ? (
                    <AutoFitText
                      text={step.kicker}
                      width={cardW - Math.round(typeBase * 0.09)}
                      maxFontSize={Math.round(typeBase * 0.028)}
                      minFontSize={Math.round(typeBase * 0.018)}
                      fontFamily={font}
                      fontWeight={700}
                      letterSpacing={1}
                      textTransform="uppercase"
                      style={{ color: step.highlight ? dark : accent }}
                    />
                  ) : null}
                  <AutoFitText
                    text={step.text}
                    width={cardW - Math.round(typeBase * 0.09)}
                    maxFontSize={Math.round(typeBase * 0.066)}
                    minFontSize={Math.round(typeBase * 0.03)}
                    fontFamily={font}
                    fontWeight={700}
                    letterSpacing={-1}
                    style={{ color: step.highlight ? dark : light }}
                  />
                </div>
              </AbsoluteFill>
            </TransitionSeries.Sequence>
          );
          if (i === items.length - 1) return [seq];
          return [
            seq,
            <TransitionSeries.Transition key={`t${i}`} presentation={present} timing={timing} />,
          ];
        })}
      </TransitionSeries>
    </AbsoluteFill>
  );
};
