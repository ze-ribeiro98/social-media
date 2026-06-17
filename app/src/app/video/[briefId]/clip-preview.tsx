"use client";

import React, { useMemo } from "react";
import { Player } from "@remotion/player";
import { COMPOSITION_COMPONENTS } from "../../../../remotion/registry";

// Error boundary: um componente que rebenta com props más mostra mensagem em
// vez de ecrã preto.
class PreviewBoundary extends React.Component<
  { children: React.ReactNode },
  { error: boolean }
> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  componentDidUpdate(prev: { children: React.ReactNode }) {
    if (prev.children !== this.props.children && this.state.error) this.setState({ error: false });
  }
  render() {
    if (this.state.error) {
      return (
        <div className="flex h-[420px] items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 text-center text-xs text-amber-400">
          Não foi possível pré-visualizar com estes valores — verifica os campos (provavelmente um valor inválido).
        </div>
      );
    }
    return this.props.children;
  }
}

export default function ClipPreview({
  compositionId,
  inputProps,
  durationInFrames,
  outputFile,
}: {
  compositionId?: string;
  inputProps: Record<string, unknown>;
  durationInFrames: number;
  /** Para custom TSX (sem componente no Player): mostra o ficheiro renderizado
   *  — é a pré-visualização fiel (idêntica ao download por definição). */
  outputFile?: string;
}) {
  const Comp = compositionId ? COMPOSITION_COMPONENTS[compositionId] : undefined;
  const propsKey = JSON.stringify(inputProps);
  const props = useMemo(() => inputProps, [propsKey]);

  // Duração EXATAMENTE igual à do render (clip.durationInFrames) — paridade
  // preview/download. Não estender por appear_sec: se um elemento aparece
  // depois do fim, isso é um problema de conteúdo que tem de se ver no preview
  // tal como sai no render.
  const frames = useMemo(() => Math.max(15, Math.round(durationInFrames || 90)), [durationInFrames]);

  if (!Comp) {
    // Custom TSX: mostra o ficheiro já renderizado (paridade perfeita com o
    // download). Se ainda não houver, pede para renderizar.
    if (outputFile) {
      return (
        <div
          className="overflow-hidden rounded-lg border border-zinc-700/50"
          style={{
            background:
              "repeating-conic-gradient(#2a2a2e 0% 25%, #1c1c20 0% 50%) 50% / 28px 28px, linear-gradient(160deg,#3a3340,#1b2230)",
          }}
        >
          <video
            key={outputFile}
            src={outputFile}
            className="h-[420px] w-full object-contain"
            autoPlay
            loop
            muted
            playsInline
          />
        </div>
      );
    }
    return (
      <div className="flex h-[420px] items-center justify-center rounded-lg border border-zinc-700/50 bg-zinc-900/40 text-center text-xs text-zinc-500">
        Preview do custom TSX aparece aqui depois de renderizares (Guardar e renderizar).
      </div>
    );
  }

  return (
    <div
      className="overflow-hidden rounded-lg border border-zinc-700/50"
      style={{
        background:
          "repeating-conic-gradient(#2a2a2e 0% 25%, #1c1c20 0% 50%) 50% / 28px 28px, linear-gradient(160deg,#3a3340,#1b2230)",
      }}
    >
      <PreviewBoundary>
        <Player
          component={Comp}
          inputProps={props}
          durationInFrames={frames}
          compositionWidth={1080}
          compositionHeight={1920}
          fps={30}
          style={{ width: "100%", height: 420 }}
          controls
          loop
          autoPlay
          acknowledgeRemotionLicense
        />
      </PreviewBoundary>
    </div>
  );
}
