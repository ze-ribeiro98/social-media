import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";
import { evolvePath } from "@remotion/paths";
import { useBrand } from "../utils/brand-theme";
import { useTypeBase } from "./motion";
import { AutoFitText } from "../components/AutoFitText";

export type DrawDiagramNode = {
  /** Rótulo do nó. */
  label: string;
  /** Posição relativa (0–1) no frame. */
  x: number;
  y: number;
  /** Destaca o nó (cor accent). */
  highlight?: boolean;
};

export type DrawDiagramEdge = {
  /** Índice do nó de origem. */
  from: number;
  /** Índice do nó de destino. */
  to: number;
};

export type DrawDiagramProps = {
  title?: string;
  nodes: DrawDiagramNode[];
  edges: DrawDiagramEdge[];
};

/**
 * Diagrama cujas LIGAÇÕES se desenham sozinhas (evolvePath de @remotion/paths)
 * e cujos nós entram com spring. Muito mais vivo que diagramas que só fazem
 * fade. Overlay transparente. Usar para fluxos / arquitecturas / relações.
 */
export const DrawDiagram: React.FC<DrawDiagramProps> = ({ title, nodes, edges }) => {
  const { width, height, fps, durationInFrames } = useVideoConfig();
  const frame = useCurrentFrame();
  const { accent, accentRgb, dark, light, font } = useBrand();
  const typeBase = useTypeBase();

  const ns = Array.isArray(nodes) ? nodes.slice(0, 8) : [];
  const es = Array.isArray(edges) ? edges : [];
  const px = (rx: number) => Math.max(0.08, Math.min(0.92, rx)) * width;
  const py = (ry: number) => Math.max(0.14, Math.min(0.88, ry)) * height;

  const totalSec = durationInFrames / fps;
  // As linhas desenham-se na primeira metade; os nós aparecem ao longo dela.
  const edgeStartSec = 0.25;
  const edgeSpanSec = Math.max(0.6, totalSec * 0.45);
  const exit = interpolate(frame, [durationInFrames - 9, durationInFrames - 1], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const nodeW = Math.round(width * 0.24);
  const nodeH = Math.round(height * 0.072);

  return (
    <AbsoluteFill style={{ opacity: exit }}>
      {title ? (
        <div
          style={{
            position: "absolute",
            top: height * 0.06,
            left: 0,
            right: 0,
            display: "flex",
            justifyContent: "center",
          }}
        >
          <AutoFitText
            text={title}
            width={width * 0.8}
            maxFontSize={Math.round(typeBase * 0.05)}
            minFontSize={Math.round(typeBase * 0.026)}
            fontFamily={font}
            fontWeight={700}
            letterSpacing={-0.5}
            textTransform="uppercase"
            style={{ color: light, textAlign: "center", textShadow: "0 2px 16px rgba(0,0,0,0.4)" }}
          />
        </div>
      ) : null}

      {/* Linhas que se desenham */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        {es.map((e, i) => {
          const a = ns[e.from];
          const b = ns[e.to];
          if (!a || !b) return null;
          const x1 = px(a.x);
          const y1 = py(a.y);
          const x2 = px(b.x);
          const y2 = py(b.y);
          // Curva suave (controlo a meio, ligeiramente puxado).
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2 - Math.abs(x2 - x1) * 0.12;
          const d = `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`;
          const startFrame = Math.round((edgeStartSec + (i / Math.max(1, es.length)) * edgeSpanSec * 0.4) * fps);
          const prog = interpolate(frame - startFrame, [0, Math.round(edgeSpanSec * fps)], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const { strokeDasharray, strokeDashoffset } = evolvePath(prog, d);
          return (
            <path
              key={i}
              d={d}
              fill="none"
              stroke={accent}
              strokeWidth={Math.max(3, Math.round(typeBase * 0.006))}
              strokeLinecap="round"
              strokeDasharray={strokeDasharray}
              strokeDashoffset={strokeDashoffset}
              opacity={0.85}
              style={{ filter: `drop-shadow(0 0 ${Math.round(typeBase * 0.01)}px rgba(${accentRgb},0.5))` }}
            />
          );
        })}
      </svg>

      {/* Nós */}
      {ns.map((node, i) => {
        const appearFrame = Math.round((edgeStartSec + 0.15 + (i / Math.max(1, ns.length)) * edgeSpanSec) * fps);
        const en = spring({
          frame: frame - appearFrame,
          fps,
          durationInFrames: 14,
          config: { damping: 15, stiffness: 160, mass: 0.7 },
        });
        const left = px(node.x) - nodeW / 2;
        const top = py(node.y) - nodeH / 2;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left,
              top,
              width: nodeW,
              minHeight: nodeH,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: `0 ${Math.round(typeBase * 0.012)}px`,
              borderRadius: Math.round(typeBase * 0.014),
              backgroundColor: node.highlight ? accent : dark,
              border: `2px solid ${node.highlight ? accent : `rgba(${accentRgb},0.5)`}`,
              boxShadow: `0 ${Math.round(typeBase * 0.008)}px ${Math.round(typeBase * 0.024)}px rgba(0,0,0,0.35)`,
              opacity: Math.min(1, en),
              transform: `scale(${0.8 + 0.2 * Math.min(1, en)})`,
              transformOrigin: "center center",
            }}
          >
            <AutoFitText
              text={node.label}
              width={nodeW - Math.round(typeBase * 0.024)}
              maxFontSize={Math.round(typeBase * 0.03)}
              minFontSize={Math.round(typeBase * 0.018)}
              fontFamily={font}
              fontWeight={600}
              style={{ color: node.highlight ? dark : light, textAlign: "center" }}
            />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
