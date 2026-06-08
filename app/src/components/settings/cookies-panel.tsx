"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Cookie,
  CheckCircle2,
  Save,
  Trash2,
  Loader2,
  ChevronDown,
} from "lucide-react";

export function CookiesPanel() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<{ exists: boolean; cookieCount: number } | null>(null);
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const loadStatus = () => {
    fetch("/api/cookies")
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => {});
  };

  useEffect(() => { loadStatus(); }, []);

  async function handleSave() {
    if (!content.trim()) return;
    setSaving(true);
    const res = await fetch("/api/cookies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
    setSaving(false);
    if (!res.ok) return;
    setContent("");
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
    loadStatus();
  }

  async function handleDelete() {
    if (!confirm("Remover os cookies guardados?")) return;
    await fetch("/api/cookies", { method: "DELETE" });
    loadStatus();
  }

  return (
    <div className="glass rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center gap-3 p-4 text-left"
      >
        <Cookie className="h-4 w-4 text-amber-400 shrink-0" />
        <div className="flex-1">
          <p className="text-sm font-medium">Login do Instagram (cookies)</p>
          <p className="text-[11px] text-muted-foreground">
            Necessário para recolher reels do Instagram. O TikTok não precisa.
          </p>
        </div>
        {status?.exists ? (
          <Badge className="bg-emerald-500/15 text-emerald-300 border border-emerald-500/20 text-[10px]">
            <CheckCircle2 className="h-3 w-3 mr-1" /> {status.cookieCount} cookies
          </Badge>
        ) : (
          <Badge className="bg-amber-500/15 text-amber-300 border border-amber-500/20 text-[10px]">
            Em falta
          </Badge>
        )}
        <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="border-t border-white/[0.06] p-4 space-y-3">
          <ol className="text-[11px] text-muted-foreground space-y-1 list-decimal pl-4">
            <li>Instala uma extensão de exportação de cookies (ex.: &quot;Get cookies.txt&quot;) no teu browser.</li>
            <li>Faz login em <span className="text-foreground/80">instagram.com</span> e exporta os cookies no formato Netscape.</li>
            <li>Cola o conteúdo do ficheiro <span className="font-mono">cookies.txt</span> aqui e guarda.</li>
          </ol>
          <p className="text-[10px] text-muted-foreground">
            Alternativa: define <span className="font-mono">YTDLP_COOKIES_FROM_BROWSER=chrome</span> (ou firefox/safari) no .env.
          </p>
          <Textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={6}
            placeholder="# Netscape HTTP Cookie File&#10;.instagram.com	TRUE	/	TRUE	...	sessionid	..."
            className="font-mono text-[10px]"
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={handleSave} disabled={saving || !content.trim()} className="gap-1.5">
              {saved ? (
                <><CheckCircle2 className="h-3.5 w-3.5" /> Guardado</>
              ) : (
                <><Save className="h-3.5 w-3.5" /> {saving ? "A guardar..." : "Guardar cookies"}</>
              )}
            </Button>
            {status?.exists && (
              <Button size="sm" variant="outline" onClick={handleDelete} className="gap-1.5 text-red-400">
                <Trash2 className="h-3.5 w-3.5" /> Remover
              </Button>
            )}
            {saving && <Loader2 className="h-4 w-4 animate-spin self-center text-muted-foreground" />}
          </div>
        </div>
      )}
    </div>
  );
}
