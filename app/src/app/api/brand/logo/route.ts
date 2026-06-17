import { NextResponse } from "next/server";
import { writeFileSync, mkdirSync } from "fs";
import path from "path";
import { readBrandIdentity, writeBrandIdentity } from "@/lib/brand-identity";

export const dynamic = "force-dynamic";

const EXT_BY_TYPE: Record<string, string> = {
  "image/png": "png",
  "image/svg+xml": "svg",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

/** POST FormData { file } → grava em public/logos/brand-logo.<ext> e guarda logoPath. */
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Ficheiro em falta" }, { status: 400 });
  }
  const ext = EXT_BY_TYPE[file.type];
  if (!ext) {
    return NextResponse.json({ error: "Tipo inválido (usa PNG, SVG, JPEG ou WebP)" }, { status: 400 });
  }
  if (file.size > 4 * 1024 * 1024) {
    return NextResponse.json({ error: "Ficheiro demasiado grande (máx 4MB)" }, { status: 400 });
  }

  const logosDir = path.join(process.cwd(), "public", "logos");
  mkdirSync(logosDir, { recursive: true });
  const filename = `brand-logo.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  writeFileSync(path.join(logosDir, filename), buffer);

  const logoPath = `/logos/${filename}`;
  writeBrandIdentity({ ...readBrandIdentity(), logoPath });
  return NextResponse.json({ path: logoPath });
}
