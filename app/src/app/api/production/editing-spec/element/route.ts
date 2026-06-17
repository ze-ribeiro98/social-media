import { NextResponse } from "next/server";
import { readBriefDocument, writeBriefDocument } from "@/lib/briefs";
import { renderEditingSpecMarkdown } from "@/lib/editing-spec";
import type { EditingElement } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/production/editing-spec/element
 * Body: { briefId, elementId, patch: Partial<EditingElement> }
 * Edita um elemento da Secção B (antes de gerar o clip). A geração lê
 * element.content/appearance em runtime, por isso a edição reflete-se.
 */
export async function PATCH(request: Request) {
  const { briefId, elementId, patch } = await request.json().catch(() => ({}));
  if (!briefId || !elementId || !patch || typeof patch !== "object") {
    return NextResponse.json({ error: "briefId, elementId e patch obrigatórios" }, { status: 400 });
  }

  const doc = readBriefDocument(briefId);
  if (!doc) return NextResponse.json({ error: "Brief não encontrado" }, { status: 404 });
  const spec = doc.editingSpec?.currentJson;
  if (!spec) return NextResponse.json({ error: "Secção B não gerada" }, { status: 400 });

  const idx = spec.elements.findIndex((el) => el.id === elementId);
  if (idx === -1) return NextResponse.json({ error: "Elemento não encontrado" }, { status: 404 });

  // Aplicar apenas campos editáveis; nunca mexer no id.
  const allowed: (keyof EditingElement)[] = [
    "kind",
    "startSec",
    "durationSec",
    "sceneRef",
    "suggestedTemplate",
    "content",
    "appearance",
    "reason",
  ];
  const current = spec.elements[idx];
  const next = { ...current };
  for (const key of allowed) {
    if (key in patch) (next as Record<string, unknown>)[key] = patch[key];
  }
  spec.elements[idx] = next;

  const markdown = renderEditingSpecMarkdown(spec);
  doc.editingSpec = {
    currentJson: spec,
    currentMarkdown: markdown,
    history: doc.editingSpec?.history ?? [],
  };
  writeBriefDocument(doc);

  return NextResponse.json({ element: next });
}
