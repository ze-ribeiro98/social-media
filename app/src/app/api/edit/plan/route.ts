/**
 * GET  /api/edit/plan?briefId=<id>  — returns broll_plan.json
 * PUT  /api/edit/plan               — body {briefId, plan[]}  — saves plan + re-aligns
 * POST /api/edit/plan               — body {briefId}          — regenerates via Claude + align/lint
 */

import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import Anthropic from "@anthropic-ai/sdk";
import {
  readBrollPlan,
  writeBrollPlan,
  stagePlanAlign,
  advanceState,
  editWorkdir,
} from "@/lib/edit-pipeline";
import { readBriefDocument, writeBriefDocument } from "@/lib/briefs";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const KNOWLEDGE_DIR = path.join(process.cwd(), "..", "scripts", "video-edit", "knowledge");

function readKnowledge(...files: string[]): string {
  return files
    .map((f) => {
      try {
        return `\n\n## ${f}\n${fs.readFileSync(path.join(KNOWLEDGE_DIR, f), "utf-8")}`;
      } catch {
        return "";
      }
    })
    .join("");
}

export async function GET(req: NextRequest) {
  const briefId = req.nextUrl.searchParams.get("briefId");
  if (!briefId) return NextResponse.json({ error: "briefId required" }, { status: 400 });

  const plan = readBrollPlan(briefId);
  const stateFile = path.join(editWorkdir(briefId), "state.json");
  const state = fs.existsSync(stateFile)
    ? JSON.parse(fs.readFileSync(stateFile, "utf-8"))
    : { stage: "idle" };

  return NextResponse.json({ plan, state });
}

export async function PUT(req: NextRequest) {
  const { briefId, plan } = await req.json().catch(() => ({}));
  if (!briefId || !Array.isArray(plan)) {
    return NextResponse.json({ error: "briefId and plan[] required" }, { status: 400 });
  }

  writeBrollPlan(briefId, plan);

  // Re-align + lint silently after manual edit
  const lines: string[] = [];
  const result = await stagePlanAlign(briefId, (l) => lines.push(l));

  const state = advanceState(briefId, result.ok ? "linted" : "planned", result.error);
  const doc = await readBriefDocument(briefId);
  if (doc) await writeBriefDocument({ ...doc, editPipeline: state });

  return NextResponse.json({ ok: result.ok, state, log: lines });
}

export async function POST(req: NextRequest) {
  const { briefId } = await req.json().catch(() => ({}));
  if (!briefId) return NextResponse.json({ error: "briefId required" }, { status: 400 });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "ANTHROPIC_API_KEY not set" }, { status: 500 });

  const doc = await readBriefDocument(briefId);
  if (!doc) return NextResponse.json({ error: "brief not found" }, { status: 404 });

  const wd = editWorkdir(briefId);
  const wordsJson = path.join(wd, "words.json");

  if (!fs.existsSync(wordsJson)) {
    return NextResponse.json({ error: "words.json not found — transcribe first" }, { status: 400 });
  }

  const words = JSON.parse(fs.readFileSync(wordsJson, "utf-8")) as { word: string; start: number; end: number }[];
  const transcript = words.map((w) => w.word).join(" ");

  const editingSpecJson = doc.editingSpec?.currentJson ? JSON.stringify(doc.editingSpec.currentJson, null, 2) : null;
  const filmingGuide = doc.filmingGuide?.current ?? "";
  const finalScript = doc.finalScript?.text ?? "";

  const knowledge = readKnowledge("editing_rules.md", "template_library.md", "non_negotiables.md");

  const systemPrompt = `You are a video editing AI that generates broll_plan.json for a social media Reels video.

A broll_plan is a JSON array of overlay/visual beats. Each beat has:
- id (string, unique)
- kind (one of the valid kinds from the template library)
- start_sec (float)
- end_sec (float)
- speech_anchor (the exact phrase spoken when this visual should appear)
- reason (why this visual helps here)
- content (object, varies by kind — title, subtitle, items, value, etc.)

Rules:
- 3–6 beats per video (not more)
- Each beat 2–4.5 seconds
- No two beats overlap
- First beat no earlier than 1.5s
- Beats must be anchored to real phrases in the transcript
- Use template_library kinds; prefer simpler over complex
- Only output the JSON array, no explanation

${knowledge}`;

  const userMsg = `TRANSCRIPT:
${transcript.slice(0, 3000)}

${editingSpecJson ? `EDITING SPEC (from production brief):\n${editingSpecJson.slice(0, 2000)}\n\n` : ""}${filmingGuide ? `FILMING GUIDE (context):\n${filmingGuide.slice(0, 800)}\n\n` : ""}${finalScript ? `FINAL SCRIPT:\n${finalScript.slice(0, 800)}\n\n` : ""}Generate the broll_plan.json array for this video. Respond ONLY with the JSON array.`;

  let planJson: unknown[];

  try {
    const client = new Anthropic({ apiKey });
    const resp = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 4096,
      system: systemPrompt,
      messages: [{ role: "user", content: userMsg }],
    });

    const text = resp.content
      .filter((b) => b.type === "text")
      .map((b) => (b as { type: "text"; text: string }).text)
      .join("")
      .trim()
      .replace(/^```(?:json)?\n?/m, "")
      .replace(/\n?```$/m, "");

    planJson = JSON.parse(text);
  } catch (err) {
    return NextResponse.json({ error: `Claude failed: ${err instanceof Error ? err.message : String(err)}` }, { status: 500 });
  }

  writeBrollPlan(briefId, planJson);

  const lines: string[] = [];
  const alignResult = await stagePlanAlign(briefId, (l) => lines.push(l));

  const state = advanceState(briefId, alignResult.ok ? "linted" : "planned", alignResult.error);
  await writeBriefDocument({ ...doc, editPipeline: state });

  return NextResponse.json({
    ok: true,
    plan: readBrollPlan(briefId),
    state,
    lintOk: alignResult.ok,
    log: lines,
  });
}
