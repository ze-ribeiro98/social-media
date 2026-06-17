import React from "react";
import { fitText } from "@remotion/layout-utils";

/**
 * Texto que NUNCA transborda — mede-se com @remotion/layout-utils (fitText) e
 * reduz o fontSize até caber na largura dada. Resolve o problema crónico de
 * texto cortado/sobreposto nos templates.
 *
 * Usar sempre que houver texto dinâmico (vindo da IA / props do utilizador)
 * que possa ser maior do que o espaço disponível.
 */
export const AutoFitText: React.FC<{
  /** Texto a renderizar (uma linha). */
  text: string;
  /** Largura do container em px — o fontSize ajusta-se para caber aqui. */
  width: number;
  /** Tamanho máximo (px). O texto nunca fica maior que isto. */
  maxFontSize: number;
  /** Tamanho mínimo (px). Abaixo disto trunca com reticências. Default 0. */
  minFontSize?: number;
  fontFamily: string;
  fontWeight?: number | string;
  letterSpacing?: number | string;
  textTransform?: React.CSSProperties["textTransform"];
  /** Estilo extra (cor, etc.). fontSize/fontFamily/fontWeight são geridos aqui. */
  style?: React.CSSProperties;
}> = ({
  text,
  width,
  maxFontSize,
  minFontSize = 0,
  fontFamily,
  fontWeight = 400,
  letterSpacing = 0,
  textTransform,
  style,
}) => {
  const ls = typeof letterSpacing === "number" ? `${letterSpacing}px` : letterSpacing;
  // fitText só aceita um sub-conjunto de text-transform.
  const tt = (textTransform === "uppercase" || textTransform === "lowercase" || textTransform === "capitalize"
    ? textTransform
    : "none") as "none" | "uppercase" | "lowercase" | "capitalize";
  // fitText devolve o fontSize que faz o texto caber EXATAMENTE em `width`.
  const fitted = fitText({
    text: text || " ",
    withinWidth: width,
    fontFamily,
    fontWeight,
    letterSpacing: ls,
    textTransform: tt,
  });
  const reachedFloor = fitted.fontSize < minFontSize;
  const fontSize = Math.min(maxFontSize, Math.max(minFontSize, fitted.fontSize));
  return (
    <div
      style={{
        fontSize,
        fontFamily,
        fontWeight,
        letterSpacing: ls,
        textTransform,
        whiteSpace: "nowrap",
        // Se atingiu o floor, o texto ainda pode exceder — corta com reticências.
        overflow: reachedFloor ? "hidden" : "visible",
        textOverflow: reachedFloor ? "ellipsis" : "clip",
        maxWidth: width,
        ...style,
      }}
    >
      {text}
    </div>
  );
};

/**
 * Bloco de texto multi-linha que cabe numa caixa — usa fitText (largura de uma
 * linha) como base e permite N linhas via line-clamp, garantindo que nunca
 * transborda em altura. Para parágrafos / descrições / citações.
 */
export const AutoFitBlock: React.FC<{
  text: string;
  width: number;
  /** Nº máximo de linhas antes de truncar com reticências. */
  maxLines: number;
  maxFontSize: number;
  minFontSize?: number;
  lineHeight?: number;
  fontFamily: string;
  fontWeight?: number | string;
  letterSpacing?: number | string;
  textAlign?: React.CSSProperties["textAlign"];
  style?: React.CSSProperties;
}> = ({
  text,
  width,
  maxLines,
  maxFontSize,
  minFontSize = 12,
  lineHeight = 1.25,
  fontFamily,
  fontWeight = 400,
  letterSpacing = 0,
  textAlign = "left",
  style,
}) => {
  const ls = typeof letterSpacing === "number" ? `${letterSpacing}px` : letterSpacing;
  // Tamanho que faria o texto caber numa única linha em `width`.
  const single = fitText({
    text: text || " ",
    withinWidth: width,
    fontFamily,
    fontWeight,
    letterSpacing: ls,
  }).fontSize;
  // Com N linhas disponíveis, podemos crescer ~sqrt(maxLines) face à linha única
  // (área disponível escala linearmente, lado ~sqrt). Clamp ao máximo pedido.
  const grown = single * Math.sqrt(Math.max(1, maxLines));
  const fontSize = Math.min(maxFontSize, Math.max(minFontSize, grown));
  return (
    <div
      style={{
        width,
        fontSize,
        lineHeight,
        fontFamily,
        fontWeight,
        letterSpacing: ls,
        textAlign,
        display: "-webkit-box",
        WebkitLineClamp: maxLines,
        WebkitBoxOrient: "vertical",
        overflow: "hidden",
        wordBreak: "normal",
        overflowWrap: "break-word",
        ...style,
      }}
    >
      {text}
    </div>
  );
};
