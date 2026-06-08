import { NextResponse } from "next/server";
import {
  readProductionTemplate,
  writeProductionTemplate,
  DEFAULT_PRODUCTION_TEMPLATE,
} from "@/lib/production-template";
import type { ProductionTemplate } from "@/lib/types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.get("reset") === "true") {
    writeProductionTemplate(DEFAULT_PRODUCTION_TEMPLATE);
    return NextResponse.json(DEFAULT_PRODUCTION_TEMPLATE);
  }
  return NextResponse.json(readProductionTemplate());
}

export async function POST(request: Request) {
  const body: ProductionTemplate = await request.json();
  writeProductionTemplate(body);
  return NextResponse.json({ ok: true });
}
