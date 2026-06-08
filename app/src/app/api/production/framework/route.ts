import { NextResponse } from "next/server";
import { readFileSync, writeFileSync, existsSync } from "fs";
import path from "path";

const FILE = path.join(process.cwd(), "..", "data", "strategy", "framework.md");

export async function GET() {
  const content = existsSync(FILE) ? readFileSync(FILE, "utf-8") : "";
  return NextResponse.json({ content });
}

export async function POST(request: Request) {
  const { content } = await request.json();
  writeFileSync(FILE, content, "utf-8");
  return NextResponse.json({ ok: true });
}
