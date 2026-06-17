/**
 * GET /api/edit/doctor
 * Verifies all system dependencies for the Edição Completa pipeline.
 * Returns a list of checks with status + actionable error messages.
 */

import { NextResponse } from "next/server";
import { execSync } from "child_process";
import fs from "fs";
import path from "path";
import { readAppSettings } from "@/lib/app-settings";

export const dynamic = "force-dynamic";

interface Check {
  name: string;
  ok: boolean;
  value?: string;
  fix?: string;
}

function run(cmd: string): string | null {
  try {
    return execSync(cmd, { timeout: 5000, stdio: ["pipe", "pipe", "pipe"] })
      .toString()
      .trim();
  } catch {
    return null;
  }
}

function checkFfmpeg(): Check {
  const out = run("ffmpeg -version 2>&1 | head -1");
  if (!out) {
    return {
      name: "ffmpeg",
      ok: false,
      fix: "brew install ffmpeg",
    };
  }
  return { name: "ffmpeg", ok: true, value: out.split("\n")[0] };
}

function checkFfprobe(): Check {
  const out = run("ffprobe -version 2>&1 | head -1");
  if (!out) {
    return {
      name: "ffprobe",
      ok: false,
      fix: "brew install ffmpeg  (ffprobe is bundled with ffmpeg)",
    };
  }
  return { name: "ffprobe", ok: true, value: out.split("\n")[0] };
}

// Os scripts usam `from __future__ import annotations`, por isso 3.9+ chega.
const MIN_MINOR = 9;

function checkPython(): Check {
  // PYTHON_BIN (env) tem prioridade; senão python3 do PATH.
  const bin = process.env.PYTHON_BIN || "python3";
  const raw = run(`"${bin}" --version 2>&1`) ?? run("python --version 2>&1");
  if (!raw) {
    return {
      name: "python3",
      ok: false,
      fix: "Instala Python 3.9+ (já costuma vir no macOS) ou define PYTHON_BIN",
    };
  }
  const match = raw.match(/Python (\d+)\.(\d+)/);
  if (!match) return { name: "python3", ok: false, value: raw, fix: "python3 não encontrado" };
  const [, maj, min] = match;
  const ok = parseInt(maj) > 3 || (parseInt(maj) === 3 && parseInt(min) >= MIN_MINOR);
  return {
    name: "python3",
    ok,
    value: raw,
    fix: ok
      ? undefined
      : `Python 3.${MIN_MINOR}+ necessário (encontrado ${maj}.${min}). brew install python@3.11 ou define PYTHON_BIN`,
  };
}

function checkVenv(): Check {
  const venvPy = path.join(process.cwd(), "..", "scripts", "video-edit", ".venv", "bin", "python3");
  const exists = fs.existsSync(venvPy);
  return {
    name: "scripts/video-edit/.venv",
    ok: exists,
    value: exists ? venvPy : undefined,
    fix: exists
      ? undefined
      : 'cd scripts/video-edit && "${PYTHON_BIN:-python3}" -m venv .venv && .venv/bin/pip install -r requirements.txt',
  };
}

function checkWhisper(): Check {
  const venvPy = path.join(process.cwd(), "..", "scripts", "video-edit", ".venv", "bin", "python3");
  if (!fs.existsSync(venvPy)) {
    return { name: "faster-whisper", ok: false, fix: "Create .venv first (see scripts/video-edit/.venv check)" };
  }
  const out = run(`"${venvPy}" -c "import faster_whisper; print(faster_whisper.__version__)" 2>&1`);
  if (!out || out.includes("ModuleNotFoundError") || out.includes("No module")) {
    return {
      name: "faster-whisper",
      ok: false,
      fix: `cd scripts/video-edit && .venv/bin/pip install -r requirements.txt`,
    };
  }
  return { name: "faster-whisper", ok: true, value: `v${out}` };
}

function checkTranscribeScript(): Check {
  const scriptPath = path.join(process.cwd(), "..", "scripts", "video-edit", "scripts", "transcribe.py");
  const exists = fs.existsSync(scriptPath);
  return {
    name: "transcribe.py",
    ok: exists,
    value: exists ? scriptPath : undefined,
    fix: exists ? undefined : "scripts/video-edit/scripts/transcribe.py not found — check extraction",
  };
}

function checkAnthropicKey(): Check {
  const key = process.env.ANTHROPIC_API_KEY;
  const ok = Boolean(key && key.length > 10);
  return {
    name: "ANTHROPIC_API_KEY",
    ok,
    fix: ok ? undefined : "Add ANTHROPIC_API_KEY to .env",
  };
}

function checkGeminiKey(): Check {
  const key = process.env.GEMINI_API_KEY;
  const ok = Boolean(key && key.length > 10);
  return {
    name: "GEMINI_API_KEY",
    ok,
    fix: ok ? undefined : "Add GEMINI_API_KEY to .env (used for image generation)",
  };
}

function checkMusicDir(): Check {
  const { musicDir } = readAppSettings();
  if (!musicDir) {
    return { name: "musicDir", ok: false, fix: "Set musicDir in Configurações → Edição" };
  }
  const exists = fs.existsSync(musicDir);
  return {
    name: "musicDir",
    ok: exists,
    value: musicDir,
    fix: exists ? undefined : `Directory not found: ${musicDir}`,
  };
}

function checkSfxDir(): Check {
  const { sfxDir } = readAppSettings();
  if (!sfxDir) {
    return { name: "sfxDir", ok: false, fix: "Set sfxDir in Configurações → Edição" };
  }
  const exists = fs.existsSync(sfxDir);
  return {
    name: "sfxDir",
    ok: exists,
    value: sfxDir,
    fix: exists ? undefined : `Directory not found: ${sfxDir}`,
  };
}

export async function GET() {
  const checks: Check[] = [
    checkFfmpeg(),
    checkFfprobe(),
    checkPython(),
    checkVenv(),
    checkWhisper(),
    checkTranscribeScript(),
    checkAnthropicKey(),
    checkGeminiKey(),
    checkMusicDir(),
    checkSfxDir(),
  ];

  const allOk = checks.every((c) => c.ok);

  return NextResponse.json({ ok: allOk, checks });
}
