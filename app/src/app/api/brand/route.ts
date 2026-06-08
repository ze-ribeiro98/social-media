import { NextResponse } from "next/server";
import { readBrandProfile, writeBrandProfile } from "@/lib/csv";
import type { BrandProfile } from "@/lib/types";

export async function GET() {
  const brand = readBrandProfile();
  return NextResponse.json(brand);
}

export async function POST(request: Request) {
  const body: BrandProfile = await request.json();
  writeBrandProfile(body);
  return NextResponse.json({ ok: true });
}
