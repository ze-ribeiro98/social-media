import { NextRequest, NextResponse } from "next/server";
import { readAppSettings, writeAppSettings } from "@/lib/app-settings";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(readAppSettings());
}

export async function PUT(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const current = readAppSettings();
  const updated = {
    ...current,
    musicDir: typeof body.musicDir === "string" ? body.musicDir : current.musicDir,
    sfxDir: typeof body.sfxDir === "string" ? body.sfxDir : current.sfxDir,
    pexelsApiKey: typeof body.pexelsApiKey === "string" ? body.pexelsApiKey : current.pexelsApiKey,
  };
  writeAppSettings(updated);
  return NextResponse.json(updated);
}
