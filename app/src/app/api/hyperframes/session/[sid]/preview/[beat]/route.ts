import { existsSync, readFileSync } from "fs";
import path from "path";

const SESSIONS_DIR = path.join(process.cwd(), "..", "data", "hyperframes", "sessions");

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ sid: string; beat: string }> }
) {
  const { sid, beat } = await params;
  const beatFile = path.join(SESSIONS_DIR, sid, "compositions", `beat_${beat}.html`);

  if (!existsSync(beatFile)) {
    return new Response("Beat não encontrado", { status: 404 });
  }

  const html = readFileSync(beatFile, "utf-8");
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
