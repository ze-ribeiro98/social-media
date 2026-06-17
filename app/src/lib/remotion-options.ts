import os from "os";

/**
 * Limite de paralelismo para os renders Remotion.
 *
 * O WebM transparente (VP8 + alpha `yuva420p`) é o codec mais pesado que há;
 * à concurrency default do Remotion (~metade dos cores) satura o CPU e aquece
 * a máquina (problema num MacBook Air M4 sem ventoinha). Modo "equilibrado":
 * limitamos a ~metade dos cores de performance (≈ um quarto do total) para o
 * Mac ficar utilizável e fresco sem render demasiado lento.
 *
 * Override com a env `REMOTION_CONCURRENCY` (ex.: `REMOTION_CONCURRENCY=2`).
 */
export function renderConcurrency(): number {
  const env = Number(process.env.REMOTION_CONCURRENCY);
  if (Number.isFinite(env) && env >= 1) return Math.floor(env);
  const cores = os.cpus()?.length ?? 4;
  return Math.max(2, Math.floor(cores / 4));
}

export type RenderFormat = "mov" | "webm" | "mp4";

/**
 * Opções de Chromium partilhadas por todos os renders. `gl: "angle"` é
 * OBRIGATÓRIO para WebGL/three.js (templates 3D como Orbit3D) — sem isto o
 * headless shell não cria contexto WebGL e o render falha.
 * Ver https://www.remotion.dev/docs/three
 */
export const CHROMIUM_OPTIONS = { gl: "angle" } as const;

/**
 * Opções de codec/qualidade/concurrency para `renderMedia`, partilhadas por
 * todas as rotas de render.
 *  - MOV  = ProRes 4444 com alpha — overlay transparente, melhor compat. CapCut/DaVinci.
 *  - WebM = VP8 + alpha (yuva420p) — overlay transparente, ficheiros pequenos.
 *  - MP4  = H.264 opaco (preview).
 * imageFormat "png" é obrigatório para preservar o canal alpha (mov/webm).
 */
export function mediaOptionsForFormat(format: RenderFormat) {
  const concurrency = renderConcurrency();
  if (format === "mov") {
    return {
      codec: "prores" as const,
      proResProfile: "4444" as const,
      imageFormat: "png" as const,
      concurrency,
    };
  }
  if (format === "webm") {
    return {
      codec: "vp8" as const,
      imageFormat: "png" as const,
      pixelFormat: "yuva420p" as const,
      concurrency,
    };
  }
  return { codec: "h264" as const, concurrency };
}
