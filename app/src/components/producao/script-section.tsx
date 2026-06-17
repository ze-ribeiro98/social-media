"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Loader2, Save, Sparkles, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "./copy-button";
import type { BriefDocument } from "@/lib/types";

/**
 * Secção 0 — mostra as 3 versões de script geradas e a caixa "Script Final"
 * onde o José compõe o Frankenstein (manual ou com assistência AI).
 */
export function ScriptSection({
  doc,
  onDocChange,
}: {
  doc: BriefDocument;
  onDocChange: (doc: BriefDocument) => void;
}) {
  const [finalText, setFinalText] = useState(doc.finalScript?.text ?? "");
  const [combineInput, setCombineInput] = useState("");
  const [refineInput, setRefineInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [combining, setCombining] = useState(false);
  const [refining, setRefining] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setFinalText(doc.finalScript?.text ?? "");
  }, [doc.id, doc.finalScript?.text]);

  const versions = doc.scriptVersions;
  const isDirty = finalText.trim() !== (doc.finalScript?.text ?? "").trim();

  async function reloadDoc() {
    const res = await fetch(`/api/production?brief=${doc.id}`);
    if (res.ok) onDocChange(await res.json());
  }

  async function handleSave() {
    if (!finalText.trim()) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/production/final-script", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ briefId: doc.id, text: finalText }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Erro ao guardar"); return; }
      await reloadDoc();
    } finally {
      setSaving(false);
    }
  }

  async function handleCombine() {
    if (!combineInput.trim()) return;
    setCombining(true);
    setError("");
    try {
      const res = await fetch("/api/production/final-script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ briefId: doc.id, instruction: combineInput }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Erro ao combinar"); return; }
      setFinalText(data.finalScript.text);
      setCombineInput("");
      await reloadDoc();
    } finally {
      setCombining(false);
    }
  }

  async function handleRefine() {
    if (!refineInput.trim()) return;
    setRefining(true);
    setError("");
    try {
      const res = await fetch("/api/production/refine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ briefId: doc.id, section: "finalScript", instructions: refineInput }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Erro ao refinar"); return; }
      setFinalText(data.finalScript.text);
      setRefineInput("");
      await reloadDoc();
    } finally {
      setRefining(false);
    }
  }

  return (
    <div className="rounded-xl border border-indigo-500/25 bg-indigo-950/20">
      <div className="flex items-center justify-between px-4 py-3 border-b border-indigo-500/10">
        <span className="text-xs font-semibold uppercase tracking-wide text-indigo-300">
          Secção 0 — Script (3 versões + Script Final)
        </span>
        {doc.finalScript?.text && <CopyButton text={doc.finalScript.text} label="Copiar Final" />}
      </div>

      <div className="p-4 space-y-4">
        {/* 3 versões */}
        {versions ? (
          <div className="grid gap-3 lg:grid-cols-3">
            {versions.map((v, i) => (
              <div key={i} className="rounded-lg border border-white/[0.08] bg-white/[0.03] flex flex-col">
                <div className="flex items-center justify-between px-3 py-2 border-b border-white/[0.06]">
                  <span className="text-xs font-semibold text-indigo-300/80">Versão {i + 1}</span>
                  <CopyButton text={v} label="Copiar" />
                </div>
                <pre className="p-3 text-xs text-zinc-200 whitespace-pre-wrap font-mono leading-relaxed flex-1 max-h-72 overflow-y-auto">
                  {v}
                </pre>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground/60 italic">
            Este brief não tem as 3 versões de script (gerado antes da reestruturação).
          </p>
        )}

        {/* Combinar com AI */}
        {versions && (
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              Combinar com AI <span className="text-muted-foreground/50 font-normal">— opcional; o resultado fica editável abaixo</span>
            </p>
            <div className="flex gap-2">
              <Textarea
                value={combineInput}
                onChange={(e) => setCombineInput(e.target.value)}
                placeholder='Ex: "usa o hook da V1, o meio da V3 e o fecho da V2"'
                className="text-xs font-mono resize-none h-12 flex-1"
              />
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 shrink-0 self-end border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/10"
                disabled={combining || !combineInput.trim()}
                onClick={handleCombine}
              >
                {combining ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                Combinar
              </Button>
            </div>
          </div>
        )}

        {/* Script Final */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-200">
              Script Final {doc.finalScript?.composedByAI && <span className="text-muted-foreground/50 normal-case font-normal">(composto com AI — edita à vontade)</span>}
            </p>
            {doc.finalScript?.savedAt && !isDirty && (
              <span className="text-xs text-green-400/60">
                guardado {new Date(doc.finalScript.savedAt).toLocaleString("pt-PT")}
              </span>
            )}
          </div>
          <Textarea
            value={finalText}
            onChange={(e) => setFinalText(e.target.value)}
            placeholder="Compõe aqui o teu script final — copia/cola os momentos que mais gostas de cada versão..."
            rows={8}
            className="font-mono text-xs resize-y"
          />
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              size="sm"
              className="gap-1.5 bg-indigo-600 hover:bg-indigo-500"
              disabled={saving || !finalText.trim() || !isDirty}
              onClick={handleSave}
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Guardar Script Final
            </Button>
            {isDirty && finalText.trim() && (
              <span className="text-xs text-amber-400/70">Alterações por guardar — as Secções A/B usam a versão guardada</span>
            )}
          </div>
        </div>

        {/* Refinar Script Final */}
        {doc.finalScript?.text && (
          <div className="flex gap-2">
            <Textarea
              value={refineInput}
              onChange={(e) => setRefineInput(e.target.value)}
              placeholder='Refinar o Script Final com AI: ex. "torna o hook mais agressivo"'
              className="text-xs font-mono resize-none h-12 flex-1"
            />
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5 shrink-0 self-end"
              disabled={refining || !refineInput.trim()}
              onClick={handleRefine}
            >
              {refining ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
              Refinar
            </Button>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2">
            <AlertCircle className="h-3.5 w-3.5 text-red-400 shrink-0" />
            <p className="text-xs text-red-400">{error}</p>
          </div>
        )}
      </div>
    </div>
  );
}
