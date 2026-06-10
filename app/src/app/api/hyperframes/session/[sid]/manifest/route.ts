import { NextResponse } from "next/server";
import { existsSync, writeFileSync } from "fs";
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
  const body = await request.json().catch(() => ({}));
  writeFileSync(
    path.join(sessionDir, "media", "manifest.json"),
    JSON.stringify(body, null, 2),
    "utf-8"
  );
  return NextResponse.json({ ok: true });
}
