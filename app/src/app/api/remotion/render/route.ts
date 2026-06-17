import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { VALID_COMPOSITION_IDS } from "@/lib/template-catalog";
import { mediaOptionsForFormat, CHROMIUM_OPTIONS } from "@/lib/remotion-options";
import { brandRenderProps } from "@/lib/brand-identity";

export const dynamic = "force-dynamic";
// Renders são demorados (headless browser + encoding frame a frame).
export const maxDuration = 300;

const OUTPUT_DIR = path.join(process.cwd(), "public", "remotion-output");
// Bundle pré-compilado por `npm run remotion:bundle` — o @remotion/bundler
// não pode correr dentro de uma API route (Webpack dentro de Webpack).
const BUNDLE_DIR = path.join(process.cwd(), "remotion-bundle");

function sanitizeFilename(name: string, format: "mov" | "mp4" | "webm"): string {
  const base = path.basename(name).replace(/[^a-zA-Z0-9._-]/g, "_");
  const stem = base.replace(/\.(mp4|webm|mov)$/i, "") || `clip_${Date.now()}`;
  return `${stem}.${format}`;
}

export async function GET() {
  try {
    if (!fs.existsSync(OUTPUT_DIR)) return NextResponse.json({ clips: [] });
    const clips = fs
      .readdirSync(OUTPUT_DIR)
      .filter((f) => /\.(mp4|webm|mov)$/i.test(f))
      .map((f) => {
        const stat = fs.statSync(path.join(OUTPUT_DIR, f));
        return {
          name: f,
          url: `/remotion-output/${f}`,
          sizeBytes: stat.size,
          createdAt: stat.mtime.toISOString(),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return NextResponse.json({ clips });
  } catch (error) {
    return NextResponse.json(
      { error: "Falha a listar clips", details: String(error) },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  const file = request.nextUrl.searchParams.get("file");
  if (!file) {
    return NextResponse.json({ error: "Parâmetro 'file' em falta" }, { status: 400 });
  }
  const safe = path.basename(file);
  const target = path.join(OUTPUT_DIR, safe);
  if (!fs.existsSync(target) || !/\.(mp4|webm|mov)$/i.test(safe)) {
    return NextResponse.json({ error: "Clip não encontrado" }, { status: 404 });
  }
  fs.unlinkSync(target);
  return NextResponse.json({ success: true });
}

export async function POST(request: NextRequest) {
  let body: {
    compositionId?: string;
    inputProps?: Record<string, unknown>;
    outputFilename?: string;
    format?: "mov" | "mp4" | "webm";
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body JSON inválido" }, { status: 400 });
  }

  const { compositionId, inputProps = {}, format = "mp4" } = body;

  if (!compositionId || !VALID_COMPOSITION_IDS.has(compositionId)) {
    return NextResponse.json(
      { error: `compositionId inválido: "${compositionId}". Consulta o catálogo de templates.` },
      { status: 400 },
    );
  }
  if (format !== "mov" && format !== "mp4" && format !== "webm") {
    return NextResponse.json({ error: "format deve ser 'mov', 'mp4' ou 'webm'" }, { status: 400 });
  }
  if (!fs.existsSync(path.join(BUNDLE_DIR, "index.html"))) {
    return NextResponse.json(
      {
        error:
          "Bundle Remotion não encontrado. Corre primeiro: npm run remotion:bundle (em app/)",
      },
      { status: 400 },
    );
  }

  const outputFilename = sanitizeFilename(
    body.outputFilename || `${compositionId.toLowerCase()}_${Date.now()}`,
    format,
  );

  const renderProps = { ...brandRenderProps(), ...inputProps };

  try {
    const { renderMedia, selectComposition } = await import("@remotion/renderer");

    const composition = await selectComposition({
      serveUrl: BUNDLE_DIR,
      id: compositionId,
      inputProps: renderProps,
      chromiumOptions: CHROMIUM_OPTIONS,
    });

    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    const outputPath = path.join(OUTPUT_DIR, outputFilename);

    await renderMedia({
      composition,
      serveUrl: BUNDLE_DIR,
      outputLocation: outputPath,
      inputProps: renderProps,
      chromiumOptions: CHROMIUM_OPTIONS,
      // WebM = overlay transparente (alpha channel) para compor sobre footage
      // no CapCut/DaVinci; MP4 = preview opaco. Concurrency limitada em
      // remotion-options para não saturar o CPU.
      ...mediaOptionsForFormat(format),
    });

    return NextResponse.json({
      success: true,
      url: `/remotion-output/${outputFilename}`,
      filename: outputFilename,
    });
  } catch (error) {
    console.error("Remotion render error:", error);
    return NextResponse.json(
      { error: "Render falhou", details: String(error) },
      { status: 500 },
    );
  }
}
