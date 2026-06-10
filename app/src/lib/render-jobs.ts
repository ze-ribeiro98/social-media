export interface RenderJob {
  status: "running" | "done" | "error";
  percent: number;
  error: string | null;
  outputPath: string | null;
  sid: string;
}

declare global {
  // eslint-disable-next-line no-var
  var __hfRenderJobs: Map<string, RenderJob> | undefined;
}

// globalThis persists across Next.js module re-instantiations in dev mode
export const renderJobs: Map<string, RenderJob> =
  globalThis.__hfRenderJobs ?? (globalThis.__hfRenderJobs = new Map());
