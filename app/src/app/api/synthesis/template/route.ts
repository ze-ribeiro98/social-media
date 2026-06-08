import { NextResponse } from "next/server";
import {
  readSynthesisTemplate,
  writeSynthesisTemplate,
  resetSynthesisTemplate,
  DEFAULT_SYNTHESIS_TEMPLATE,
} from "@/lib/synthesis-template";
import type { SynthesisTemplate } from "@/lib/types";

export async function GET() {
  const template = readSynthesisTemplate();
  return NextResponse.json({ template, default: DEFAULT_SYNTHESIS_TEMPLATE });
}

export async function PUT(request: Request) {
  const body = (await request.json()) as Partial<SynthesisTemplate>;
  const current = readSynthesisTemplate();
  const template: SynthesisTemplate = {
    rolePrompt: body.rolePrompt?.trim() ?? current.rolePrompt,
    structureInstructions: body.structureInstructions?.trim() ?? current.structureInstructions,
  };
  if (!template.rolePrompt || !template.structureInstructions) {
    return NextResponse.json(
      { error: "Papel e estrutura são obrigatórios" },
      { status: 400 }
    );
  }
  writeSynthesisTemplate(template);
  return NextResponse.json(template);
}

export async function DELETE() {
  const template = resetSynthesisTemplate();
  return NextResponse.json(template);
}
