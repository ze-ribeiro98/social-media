import { NextResponse } from "next/server";
import { countLegacyVideos, deleteLegacyVideos } from "@/lib/csv";

export async function GET() {
  return NextResponse.json({ count: countLegacyVideos() });
}

export async function DELETE() {
  const removed = deleteLegacyVideos();
  return NextResponse.json({ removed });
}
