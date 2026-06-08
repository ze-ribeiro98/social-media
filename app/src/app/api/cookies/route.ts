import { NextResponse } from "next/server";
import { existsSync, writeFileSync, readFileSync, mkdirSync, unlinkSync } from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "..", "data");
const COOKIES_FILE = path.join(DATA_DIR, "cookies.txt");

export async function GET() {
  const exists = existsSync(COOKIES_FILE);
  let lines = 0;
  if (exists) {
    const content = readFileSync(COOKIES_FILE, "utf-8");
    lines = content.split("\n").filter((l) => l.trim() && !l.startsWith("#")).length;
  }
  return NextResponse.json({ exists, cookieCount: lines });
}

export async function POST(request: Request) {
  const { content } = await request.json();
  if (typeof content !== "string" || !content.trim()) {
    return NextResponse.json({ error: "Conteúdo de cookies vazio" }, { status: 400 });
  }
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(COOKIES_FILE, content, "utf-8");
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  if (existsSync(COOKIES_FILE)) unlinkSync(COOKIES_FILE);
  return NextResponse.json({ ok: true });
}
