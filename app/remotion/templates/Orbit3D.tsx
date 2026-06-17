import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useBrand } from "../utils/brand-theme";
import { useTypeBase } from "./motion";
import { AutoFitText } from "../components/AutoFitText";

export type Orbit3DProps = {
  /** Título 2D em cima do objecto 3D (opcional). */
  title?: string;
  /** Nº de satélites a orbitar o núcleo (3–8). */
  satellites?: number;
  /** Geometria do núcleo. */
  core?: "icosahedron" | "sphere" | "torus" | "box";
};

function hexToThree(hex: string, fallback: string): string {
  return /^#[0-9a-f]{6}$/i.test(hex) ? hex : fallback;
}

/**
 * Objecto 3D real (three.js via @remotion/three) — núcleo geométrico com
 * satélites a orbitar e câmara/grupo em rotação lenta. Overlay transparente:
 * só o objecto 3D + título, o resto deixa passar a footage.
 *
 * Usar para momentos "produto/tecnologia/sistema" onde profundidade 3D
 * comunica sofisticação muito além de cartões 2D.
 */
export const Orbit3D: React.FC<Orbit3DProps> = ({ title, satellites = 5, core = "icosahedron" }) => {
  const { width, height, fps, durationInFrames } = useVideoConfig();
  const frame = useCurrentFrame();
  const { accent, dark, light, font } = useBrand();
  const typeBase = useTypeBase();

  const accentColor = hexToThree(accent, "#CFFF05");
  const darkColor = hexToThree(dark, "#0F121A");
  const lightColor = hexToThree(light, "#F5F5F7");

  const n = Math.max(3, Math.min(8, Math.round(satellites)));

  // Entrada: o grupo cresce de 0 e a opacidade sobe.
  const enter = spring({ frame, fps, durationInFrames: 22, config: { damping: 18, stiffness: 120, mass: 0.9 } });
  const exit = interpolate(frame, [durationInFrames - 9, durationInFrames - 1], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const groupScale = 0.2 + 0.8 * enter;
  const spin = (frame / fps) * 0.5; // rad/s

  // Elemento de geometria (não um componente — evita recriar tipos por render).
  const coreGeometry =
    core === "sphere" ? (
      <sphereGeometry args={[1.1, 48, 48]} />
    ) : core === "torus" ? (
      <torusGeometry args={[0.9, 0.34, 24, 80]} />
    ) : core === "box" ? (
      <boxGeometry args={[1.5, 1.5, 1.5]} />
    ) : (
      <icosahedronGeometry args={[1.2, 0]} />
    );

  return (
    <AbsoluteFill style={{ opacity: exit }}>
      <ThreeCanvas
        width={width}
        height={height}
        camera={{ fov: 45, position: [0, 0, 6] }}
        style={{ position: "absolute", inset: 0, backgroundColor: "transparent" }}
        gl={{ alpha: true, antialias: true }}
      >
        <ambientLight intensity={0.55} />
        <directionalLight position={[4, 5, 6]} intensity={1.1} color={lightColor} />
        <pointLight position={[-5, -3, 2]} intensity={0.6} color={accentColor} />

        <group scale={groupScale} rotation={[0.25, spin, 0]}>
          {/* Núcleo */}
          <mesh>
            {coreGeometry}
            <meshStandardMaterial
              color={darkColor}
              emissive={accentColor}
              emissiveIntensity={0.12}
              metalness={0.45}
              roughness={0.25}
              flatShading
            />
          </mesh>
          {/* Satélites em órbita */}
          {Array.from({ length: n }).map((_, i) => {
            const a = (i / n) * Math.PI * 2;
            const r = 2.6;
            const x = Math.cos(a) * r;
            const z = Math.sin(a) * r;
            const y = Math.sin(a * 2) * 0.5;
            const isAccent = i % 2 === 0;
            return (
              <mesh key={i} position={[x, y, z]}>
                <sphereGeometry args={[0.28, 24, 24]} />
                <meshStandardMaterial
                  color={isAccent ? accentColor : lightColor}
                  metalness={0.3}
                  roughness={0.4}
                  emissive={isAccent ? accentColor : "#000000"}
                  emissiveIntensity={isAccent ? 0.3 : 0}
                />
              </mesh>
            );
          })}
        </group>
      </ThreeCanvas>

      {title ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-end", paddingBottom: height * 0.12 }}>
          <div style={{ opacity: enter, transform: `translateY(${interpolate(enter, [0, 1], [20, 0])}px)`, maxWidth: width * 0.84 }}>
            <AutoFitText
              text={title}
              width={width * 0.84}
              maxFontSize={Math.round(typeBase * 0.072)}
              minFontSize={Math.round(typeBase * 0.03)}
              fontFamily={font}
              fontWeight={700}
              letterSpacing={-1}
              style={{ color: lightColor, textAlign: "center", textShadow: "0 4px 30px rgba(0,0,0,0.5)" }}
            />
          </div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};
