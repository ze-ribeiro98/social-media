import { NextResponse } from "next/server";
import { writeFileSync, existsSync } from "fs";
import path from "path";

const SESSIONS_DIR = path.join(process.cwd(), "..", "data", "hyperframes", "sessions");

export async function POST(
  request: Request,
  { params }: { params: Promise<{ sid: string }> }
) {
  const { sid } = await params;
  const sessionDir = path.join(SESSIONS_DIR, sid);

  if (!existsSync(sessionDir)) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const { script } = await request.json() as { script: string };
  if (!script?.trim()) {
    return NextResponse.json({ error: "script required" }, { status: 400 });
  }

  writeFileSync(path.join(sessionDir, "SCRIPT.md"), script.trim(), "utf-8");
  return NextResponse.json({ ok: true });
}
