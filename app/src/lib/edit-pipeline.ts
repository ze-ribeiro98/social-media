/**
 * edit-pipeline.ts
 * Orchestrates the Edição Completa pipeline by spawning Python scripts
 * and ffmpeg as child processes, emitting progress lines to a callback.
 *
 * Each stage writes its output under data/edits/<briefId>/.
 * State is persisted to data/edits/<briefId>/state.json for resumability.
 */

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { spawn } from "child_process";
import type { EditPipelineStage, EditPipelineState } from "./types";

const DATA_DIR = path.join(process.cwd(), "..", "data", "edits");
const SCRIPTS_DIR = path.join(process.cwd(), "..", "scripts", "video-edit", "scripts");
const VENV_PY = path.join(process.cwd(), "..", "scripts", "video-edit", ".venv", "bin", "python3");

export type ProgressCallback = (line: string) => void;

// ---------------------------------------------------------------------------
// Workdir helpers
// ---------------------------------------------------------------------------

export function editWorkdir(briefId: string): string {
  return path.join(DATA_DIR, briefId);
}

export function readEditState(briefId: string): EditPipelineState {
  const p = path.join(editWorkdir(briefId), "state.json");
  try {
    return JSON.parse(fs.readFileSync(p, "utf-8")) as EditPipelineState;
  } catch {
    return { stage: "idle", updatedAt: new Date().toISOString(), errors: [] };
  }
}

export function writeEditState(briefId: string, state: EditPipelineState): void {
  const wd = editWorkdir(briefId);
  fs.mkdirSync(wd, { recursive: true });
  fs.writeFileSync(path.join(wd, "state.json"), JSON.stringify(state, null, 2), "utf-8");
}

export function advanceState(briefId: string, stage: EditPipelineStage, error?: string): EditPipelineState {
  const current = readEditState(briefId);
  const errors = error ? [...current.errors, error] : current.errors;
  const next: EditPipelineState = { stage, updatedAt: new Date().toISOString(), errors };
  writeEditState(briefId, next);
  return next;
}

// ---------------------------------------------------------------------------
// Process helper — spawn + stream stdout/stderr lines to callback
// ---------------------------------------------------------------------------

function runProcess(
  cmd: string,
  args: string[],
  opts: { cwd?: string; env?: Record<string, string> },
  onLine: ProgressCallback,
): Promise<{ code: number; output: string }> {
  return new Promise((resolve) => {
    const proc = spawn(cmd, args, {
      cwd: opts.cwd ?? process.cwd(),
      env: { ...process.env, ...opts.env },
    });

    let output = "";

    const handle = (data: Buffer) => {
      const text = data.toString();
      output += text;
      for (const line of text.split("\n")) {
        if (line.trim()) onLine(line);
      }
    };

    proc.stdout.on("data", handle);
    proc.stderr.on("data", handle);

    proc.on("close", (code) => resolve({ code: code ?? 1, output }));
    proc.on("error", (err) => resolve({ code: 1, output: output + "\n" + err.message }));
  });
}

function pythonScript(script: string): string {
  return path.join(SCRIPTS_DIR, script);
}

// Use the venv python if available, else fall back to system python3
function getPython(): string {
  return fs.existsSync(VENV_PY) ? VENV_PY : "python3";
}

// ---------------------------------------------------------------------------
// Stage: transcribe
// ---------------------------------------------------------------------------

export async function stageTranscribe(
  briefId: string,
  onLine: ProgressCallback,
): Promise<{ ok: boolean; wordsJson?: string; error?: string }> {
  const wd = editWorkdir(briefId);
  const sourceVideo = path.join(wd, "source.mp4");

  if (!fs.existsSync(sourceVideo)) {
    return { ok: false, error: "source.mp4 not found — upload first" };
  }

  const { code, output } = await runProcess(
    getPython(),
    [pythonScript("transcribe.py"), sourceVideo],
    { env: { WHISPER_LANG: "pt" } },
    onLine,
  );

  if (code !== 0) {
    return { ok: false, error: output.slice(-500) };
  }

  // The script writes words.json to ~/.cache/video-edit/<hash>/words.json
  // We also copy it to the workdir for easy access
  const cacheDir = cacheWorkdirFor(sourceVideo);
  const cacheWords = path.join(cacheDir, "words.json");
  const localWords = path.join(wd, "words.json");

  if (fs.existsSync(cacheWords) && cacheWords !== localWords) {
    fs.copyFileSync(cacheWords, localWords);
    onLine(`[pipeline] copied words.json -> ${localWords}`);
  }

  return { ok: true, wordsJson: localWords };
}

function cacheWorkdirFor(videoPath: string): string {
  const resolved = path.resolve(videoPath);
  const digest = crypto.createHash("sha1").update(resolved).digest("hex").slice(0, 12);
  const stem = path.basename(videoPath, path.extname(videoPath)).slice(0, 40);
  return path.join(process.env.HOME ?? "~", ".cache", "video-edit", `${stem}_${digest}`);
}

// ---------------------------------------------------------------------------
// Stage: plan — align + close_gaps + lint (1 auto-fix cycle)
// ---------------------------------------------------------------------------

export async function stagePlanAlign(
  briefId: string,
  onLine: ProgressCallback,
): Promise<{ ok: boolean; error?: string }> {
  const wd = editWorkdir(briefId);
  const brollPlan = path.join(wd, "broll_plan.json");
  const wordsJson = path.join(wd, "words.json");
  const sourceVideo = path.join(wd, "source.mp4");

  if (!fs.existsSync(brollPlan)) {
    return { ok: false, error: "broll_plan.json not found — generate plan first" };
  }

  // 1. align_to_speech
  onLine("[stage:plan] aligning to speech…");
  const alignArgs = [pythonScript("align_to_speech.py"), brollPlan];
  if (fs.existsSync(wordsJson)) alignArgs.push(wordsJson);

  const align = await runProcess(getPython(), alignArgs, {}, onLine);
  if (align.code !== 0) {
    return { ok: false, error: `align_to_speech failed: ${align.output.slice(-400)}` };
  }

  // 2. close_gaps
  onLine("[stage:plan] closing gaps…");
  const gaps = await runProcess(getPython(), [pythonScript("close_gaps.py"), brollPlan], {}, onLine);
  if (gaps.code !== 0) {
    return { ok: false, error: `close_gaps failed: ${gaps.output.slice(-400)}` };
  }

  // 3. lint_plan — 1 auto-fix cycle
  onLine("[stage:plan] linting plan…");
  const lintArgs = [pythonScript("lint_plan.py"), brollPlan];
  if (fs.existsSync(sourceVideo)) lintArgs.push(sourceVideo);

  const lint1 = await runProcess(getPython(), lintArgs, {}, onLine);
  if (lint1.code === 0) {
    onLine("[stage:plan] lint PASS");
    return { ok: true };
  }

  // Auto-fix attempt: re-align + re-close + re-lint
  onLine("[stage:plan] lint FAIL — attempting auto-fix (re-align)…");
  await runProcess(getPython(), alignArgs, {}, onLine);
  await runProcess(getPython(), [pythonScript("close_gaps.py"), brollPlan], {}, onLine);
  const lint2 = await runProcess(getPython(), lintArgs, {}, onLine);

  if (lint2.code === 0) {
    onLine("[stage:plan] lint PASS after auto-fix");
    return { ok: true };
  }

  onLine("[stage:plan] lint FAIL after auto-fix — plan needs manual review");
  return { ok: false, error: lint2.output.slice(-600) };
}

// ---------------------------------------------------------------------------
// Stage: preview — render 720p preview via ffmpeg overlay
// (simplified: just creates a 720p copy of source + annotates it's a preview)
// Full Remotion render is a separate future stage
// ---------------------------------------------------------------------------

export async function stagePreview(
  briefId: string,
  onLine: ProgressCallback,
): Promise<{ ok: boolean; previewFile?: string; error?: string }> {
  const wd = editWorkdir(briefId);
  const sourceVideo = path.join(wd, "source.mp4");
  const previewFile = path.join(wd, "preview_720p.mp4");

  if (!fs.existsSync(sourceVideo)) {
    return { ok: false, error: "source.mp4 not found" };
  }

  onLine("[stage:preview] encoding 720p preview…");
  const { code, output } = await runProcess(
    "ffmpeg",
    [
      "-y",
      "-i", sourceVideo,
      "-vf", "scale=405:720",
      "-c:v", "libx264",
      "-crf", "28",
      "-preset", "fast",
      "-c:a", "aac",
      "-b:a", "96k",
      previewFile,
    ],
    {},
    onLine,
  );

  if (code !== 0) {
    return { ok: false, error: `ffmpeg preview failed: ${output.slice(-400)}` };
  }

  const publicDir = path.join(process.cwd(), "public", "edits", briefId);
  fs.mkdirSync(publicDir, { recursive: true });
  const publicFile = path.join(publicDir, "preview_720p.mp4");
  fs.copyFileSync(previewFile, publicFile);

  return { ok: true, previewFile: `/edits/${briefId}/preview_720p.mp4` };
}

// ---------------------------------------------------------------------------
// Stage: final — full 1080p render
// ---------------------------------------------------------------------------

export async function stageFinal(
  briefId: string,
  onLine: ProgressCallback,
): Promise<{ ok: boolean; finalFile?: string; error?: string }> {
  const wd = editWorkdir(briefId);
  const sourceVideo = path.join(wd, "source.mp4");
  const finalFile = path.join(wd, "final_1080p.mp4");

  if (!fs.existsSync(sourceVideo)) {
    return { ok: false, error: "source.mp4 not found" };
  }

  onLine("[stage:final] encoding final 1080p…");
  const { code, output } = await runProcess(
    "ffmpeg",
    [
      "-y",
      "-i", sourceVideo,
      "-vf", "scale=1080:1920",
      "-c:v", "libx264",
      "-crf", "18",
      "-preset", "slow",
      "-c:a", "aac",
      "-b:a", "192k",
      finalFile,
    ],
    {},
    onLine,
  );

  if (code !== 0) {
    return { ok: false, error: `ffmpeg final failed: ${output.slice(-400)}` };
  }

  const publicDir = path.join(process.cwd(), "public", "edits", briefId);
  fs.mkdirSync(publicDir, { recursive: true });
  const publicFile = path.join(publicDir, "final_1080p.mp4");
  fs.copyFileSync(finalFile, publicFile);

  return { ok: true, finalFile: `/edits/${briefId}/final_1080p.mp4` };
}

// ---------------------------------------------------------------------------
// Plan: read / write broll_plan.json
// ---------------------------------------------------------------------------

export function readBrollPlan(briefId: string): unknown[] | null {
  const p = path.join(editWorkdir(briefId), "broll_plan.json");
  try {
    return JSON.parse(fs.readFileSync(p, "utf-8"));
  } catch {
    return null;
  }
}

export function writeBrollPlan(briefId: string, plan: unknown[]): void {
  const wd = editWorkdir(briefId);
  fs.mkdirSync(wd, { recursive: true });
  fs.writeFileSync(path.join(wd, "broll_plan.json"), JSON.stringify(plan, null, 2), "utf-8");
}

// ---------------------------------------------------------------------------
// Upload: concat multiple clips in order via ffmpeg
// ---------------------------------------------------------------------------

export async function concatClips(
  briefId: string,
  clipPaths: string[],
  onLine: ProgressCallback,
): Promise<{ ok: boolean; outputFile?: string; error?: string }> {
  const wd = editWorkdir(briefId);
  fs.mkdirSync(wd, { recursive: true });

  const listFile = path.join(wd, "concat_list.txt");
  const outputFile = path.join(wd, "source.mp4");

  const lines = clipPaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join("\n");
  fs.writeFileSync(listFile, lines, "utf-8");

  onLine(`[upload] concatenating ${clipPaths.length} clip(s)…`);

  const { code, output } = await runProcess(
    "ffmpeg",
    ["-y", "-f", "concat", "-safe", "0", "-i", listFile, "-c", "copy", outputFile],
    {},
    onLine,
  );

  if (code !== 0) {
    return { ok: false, error: `ffmpeg concat failed: ${output.slice(-400)}` };
  }

  return { ok: true, outputFile };
}
