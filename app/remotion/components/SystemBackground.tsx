import React from "react";
import { AbsoluteFill } from "remotion";
import { SYSTEMS, type VisualSystem } from "../utils/colors";

// Fundo com gradiente subtil do Visual System. Quando `show` é false a
// composition fica transparente (overlay para compor sobre footage).
export const SystemBackground: React.FC<{
  system: VisualSystem;
  show?: boolean;
  children?: React.ReactNode;
}> = ({ system, show = true, children }) => {
  const colors = SYSTEMS[system];
  return (
    <AbsoluteFill
      style={show ? { backgroundImage: colors.backgroundRadial } : undefined}
    >
      {children}
    </AbsoluteFill>
  );
};
