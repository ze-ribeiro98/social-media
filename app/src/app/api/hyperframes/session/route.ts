import { mkdirSync, writeFileSync } from "fs";
import path from "path";
import { NextResponse } from "next/server";

const SESSIONS_DIR = path.join(process.cwd(), "..", "data", "hyperframes", "sessions");

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const sid = crypto.randomUUID();
  const sessionDir = path.join(SESSIONS_DIR, sid);

  mkdirSync(path.join(sessionDir, "media"), { recursive: true });
  mkdirSync(path.join(sessionDir, "compositions"), { recursive: true });
  mkdirSync(path.join(sessionDir, "renders"), { recursive: true });

  writeFileSync(
    path.join(sessionDir, "brief.json"),
    JSON.stringify({ sid, createdAt: new Date().toISOString(), ...body }, null, 2),
    "utf-8"
  );

  return NextResponse.json({ sid });
}
