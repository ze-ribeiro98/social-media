import { NextResponse } from "next/server";
import { writeFileSync, readdirSync, existsSync } from "fs";
import path from "path";

const SESSIONS_DIR = path.join(process.cwd(), "..", "data", "hyperframes", "sessions");

export async function POST(
  request: Request,
  { params }: { params: Promise<{ sid: string }> }
) {
  const { sid } = await params;
  const sessionDir = path.join(SESSIONS_DIR, sid);
  const mediaDir = path.join(sessionDir, "media");

  if (!existsSync(sessionDir)) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const form = await request.formData();
  const uploaded: string[] = [];

  for (const [slotName, value] of form.entries()) {
    if (!(value instanceof File)) continue;
    const buffer = Buffer.from(await value.arrayBuffer());
    const filename = slotName; // slot name IS the target filename (e.g. clip_1.mp4)
    writeFileSync(path.join(mediaDir, filename), buffer);
    uploaded.push(filename);
  }

  return NextResponse.json({ uploaded });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ sid: string }> }
) {
  const { sid } = await params;
  const mediaDir = path.join(SESSIONS_DIR, sid, "media");

  if (!existsSync(mediaDir)) return NextResponse.json({ files: [] });

  const files = readdirSync(mediaDir);
  return NextResponse.json({ files });
}
