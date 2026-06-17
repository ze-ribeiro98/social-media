import { NextResponse } from "next/server";
import { readBrandIdentity, writeBrandIdentity, type BrandIdentity } from "@/lib/brand-identity";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(readBrandIdentity());
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Partial<BrandIdentity>;
  const current = readBrandIdentity();
  const updated: BrandIdentity = {
    primaryColor: body.primaryColor ?? current.primaryColor,
    secondaryColor: body.secondaryColor ?? current.secondaryColor,
    accentColor: body.accentColor ?? current.accentColor,
    darkColor: body.darkColor ?? current.darkColor,
    lightColor: body.lightColor ?? current.lightColor,
    fontFamily: body.fontFamily ?? current.fontFamily,
    logoPath: body.logoPath ?? current.logoPath,
  };
  writeBrandIdentity(updated);
  return NextResponse.json(updated);
}
