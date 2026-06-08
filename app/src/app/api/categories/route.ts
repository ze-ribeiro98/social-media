import { NextResponse } from "next/server";
import { v4 as uuid } from "uuid";
import { readCategories, writeCategories, readCreators } from "@/lib/csv";
import type { Category } from "@/lib/types";

export async function GET() {
  const categories = readCategories();
  const creators = readCreators();
  const withCount = categories.map((cat) => ({
    ...cat,
    creatorsCount: creators.filter((c) => c.category === cat.name).length,
  }));
  return NextResponse.json(withCount);
}

export async function POST(request: Request) {
  const body: Omit<Category, "id"> = await request.json();
  const categories = readCategories();
  const newCat: Category = { id: uuid(), ...body };
  categories.push(newCat);
  writeCategories(categories);
  return NextResponse.json(newCat);
}

export async function PUT(request: Request) {
  const body: Category = await request.json();
  const categories = readCategories();
  const idx = categories.findIndex((c) => c.id === body.id);
  if (idx === -1) return NextResponse.json({ error: "Not found" }, { status: 404 });
  categories[idx] = body;
  writeCategories(categories);
  return NextResponse.json(body);
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const categories = readCategories().filter((c) => c.id !== id);
  writeCategories(categories);
  return NextResponse.json({ ok: true });
}
