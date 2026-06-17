import React from "react";
import { AbsoluteFill } from "remotion";

// Composition vazia de base — template para clips custom criados pelo
// Claude Code. Fundo transparente (overlay sobre footage).
export type BlankProps = {
  children?: React.ReactNode;
};

export const Blank: React.FC<BlankProps> = ({ children }) => {
  return <AbsoluteFill>{children}</AbsoluteFill>;
};
