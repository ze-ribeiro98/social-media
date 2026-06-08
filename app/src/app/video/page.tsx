"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { Video, Upload, CheckCircle2, Circle, FileVideo, Music, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { MarkdownContent } from "@/components/markdown-content";
import type { ProductionBrief, ProductionRefinement } from "@/lib/types";

type BriefWithRefinements = ProductionBrief & { refinements: ProductionRefinement[] };

/** Parse video files from the shot table in the Filming Guide */
function parseVideoAssets(filmingGuide: string): { filename: string; isAudio: boolean }[] {
  const assets: { filename: string; isAudio: boolean }[] = [];
  const tableStart = filmingGuide.indexOf("| Nome do Ficheiro");
  if (tableStart === -1) return assets;
  const lines = filmingGuide.slice(tableStart).split("\n");
  for (const line of lines) {
    if (!line.startsWith("|") || line.includes("---") || line.includes("Nome do Ficheiro")) continue;
    const cols = line.split("|").map((c) => c.trim()).filter(Boolean);
    const name = cols[0]?.replace(/`/g, "").trim();
    if (name && /\.(mp4|mov|webm)$/i.test(name)) {
      assets.push({ filename: name, isAudio: false });
    }
  }
  return [...new Map(assets.map((a) => [a.filename, a])).values()];
}

/** Parse SFX files ONLY from the dedicated SFX table in the Editing Spec */
function parseSfxAssets(editingSpec: string): { filename: string; isAudio: boolean }[] {
  const assets: { filename: string; isAudio: boolean }[] = [];
  // Look for the SFX table header
  const tableStart = editingSpec.search(/\|\s*Ficheiro SFX\s*\|/i);
  if (tableStart === -1) return assets;
  const lines = editingSpec.slice(tableStart).split("\n");
  for (const line of lines) {
    if (!line.startsWith("|")) break; // stop at end of table
    if (line.includes("---") || /Ficheiro SFX/i.test(line)) continue;
    const cols = line.split("|").map((c) => c.trim()).filter(Boolean);
    const name = cols[0]?.replace(/`/g, "").trim();
    if (name && /\.(mp3|wav|aac|m4a)$/i.test(name)) {
      assets.push({ filename: name, isAudio: true });
    }
  }
  return [...new Map(assets.map((a) => [a.filename, a])).values()];
}

/** Parse background music from editing spec (src= on lines with data-track-index="3") */
function parseMusicAsset(editingSpec: string): { filename: string; isAudio: boolean }[] {
  const assets: { filename: string; isAudio: boolean }[] = [];
  const lines = editingSpec.split("\n");
  for (const line of lines) {
    if (/data-track-index[=:]\s*"?3"?/i.test(line)) {
      const srcMatch = line.match(/src[=:]\s*"?([^\s"]+\.(?:mp3|wav|aac|m4a))"?/i);
      if (srcMatch) assets.push({ filename: srcMatch[1], isAudio: true });
    }
  }
  return [...new Map(assets.map((a) => [a.filename, a])).values()];
}

function getLatestVersion(brief: BriefWithRefinements): {
  scriptReescrito: string; filmingGuide: string; editingSpec: string;
} {
  if (!brief.refinements.length) return brief;
  const latest = [...brief.refinements].sort((a, b) => b.version - a.version)[0];
  return latest;
}

export default function VideoPage() {
  const [briefs, setBriefs] = useState<BriefWithRefinements[]>([]);
  const [selected, setSelected] = useState<BriefWithRefinements | null>(null);
  const [uploadedFiles, setUploadedFiles] = useState<Record<string, File>>({});
  const [extraNotes, setExtraNotes] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/production?list=briefs")
      .then((r) => r.json())
      .then((data: BriefWithRefinements[]) => {
        const ready = data.filter((b) => b.readyForVideo);
        setBriefs(ready);
        if (ready.length > 0) setSelected(ready[0]);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleFileUpload = useCallback((filename: string, file: File) => {
    setUploadedFiles((prev) => ({ ...prev, [filename]: file }));
  }, []);

  const requiredAssets = selected
    ? (() => {
        const latest = getLatestVersion(selected);
        const all = [
          ...parseVideoAssets(latest.filmingGuide),         // MP4s from shot table
          ...parseSfxAssets(latest.editingSpec),            // SFX from SFX table only
          ...parseMusicAsset(latest.editingSpec),           // background music (track-index 3)
        ];
        return [...new Map(all.map((a) => [a.filename, a])).values()];
      })()
    : [];

  const uploadedCount = requiredAssets.filter((a) => uploadedFiles[a.filename]).length;
  const allUploaded = requiredAssets.length > 0 && uploadedCount === requiredAssets.length;

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar — lista de projectos */}
      <div className="w-64 border-r border-white/[0.06] flex flex-col shrink-0">
        <div className="px-5 py-5 border-b border-white/[0.06]">
          <div className="flex items-center gap-2">
            <Video className="h-4 w-4 text-purple-400" />
            <h2 className="text-sm font-semibold">Editor de Vídeo</h2>
          </div>
          <p className="text-[11px] text-muted-foreground mt-1">Scripts prontos para produção</p>
        </div>
        <div className="flex-1 overflow-y-auto py-3 px-2 space-y-1">
          {loading ? (
            <div className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" /> A carregar...
            </div>
          ) : briefs.length === 0 ? (
            <div className="px-3 py-4 text-center">
              <p className="text-xs text-muted-foreground">Nenhum script marcado como</p>
              <p className="text-xs text-muted-foreground">"Pronto para Vídeo"</p>
              <p className="text-[11px] text-muted-foreground/60 mt-2">
                Vai a Produção → marca um script ✅
              </p>
            </div>
          ) : (
            briefs.map((b) => {
              const isActive = selected?.id === b.id;
              const hasRefinements = b.refinements.length > 0;
              return (
                <button
                  key={b.id}
                  onClick={() => { setSelected(b); setUploadedFiles({}); setExtraNotes(""); }}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors ${
                    isActive ? "bg-purple-500/15 text-purple-300" : "hover:bg-white/[0.04] text-foreground/70"
                  }`}
                >
                  <p className="text-[12px] font-medium leading-tight truncate">{b.scriptTitle}</p>
                  <div className="flex items-center gap-1.5 mt-1">
                    <Badge variant="outline" className="text-[9px] h-4 px-1.5">
                      {b.platform}
                    </Badge>
                    <span className="text-[10px] text-muted-foreground">{b.targetDuration}</span>
                    {hasRefinements && (
                      <span className="text-[10px] text-purple-400/70">v{b.refinements.length}</span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Main area */}
      <div className="flex-1 overflow-y-auto">
        {!selected ? (
          <div className="flex items-center justify-center h-full text-center px-8">
            <div>
              <Video className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
              <p className="text-muted-foreground text-sm">Seleciona um projecto à esquerda</p>
              <p className="text-muted-foreground/60 text-xs mt-1">
                Marca scripts como &ldquo;Pronto para Vídeo&rdquo; na página Produção
              </p>
            </div>
          </div>
        ) : (
          <ProjectView
            brief={selected}
            uploadedFiles={uploadedFiles}
            onFileUpload={handleFileUpload}
            requiredAssets={requiredAssets}
            uploadedCount={uploadedCount}
            allUploaded={allUploaded}
            extraNotes={extraNotes}
            onExtraNotesChange={setExtraNotes}
          />
        )}
      </div>
    </div>
  );
}

function ProjectView({
  brief,
  uploadedFiles,
  onFileUpload,
  requiredAssets,
  uploadedCount,
  allUploaded,
  extraNotes,
  onExtraNotesChange,
}: {
  brief: BriefWithRefinements;
  uploadedFiles: Record<string, File>;
  onFileUpload: (filename: string, file: File) => void;
  requiredAssets: { filename: string; isAudio: boolean }[];
  uploadedCount: number;
  allUploaded: boolean;
  extraNotes: string;
  onExtraNotesChange: (v: string) => void;
}) {
  const latest = getLatestVersion(brief);
  const version = brief.refinements.length > 0 ? `v${brief.refinements.length}` : "v0 original";

  return (
    <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold">{brief.scriptTitle}</h1>
            <div className="flex items-center gap-2 mt-1">
              <Badge variant="outline" className="text-[10px]">{brief.platform}</Badge>
              <Badge variant="outline" className="text-[10px]">{brief.targetDuration}</Badge>
              <span className="text-[11px] text-muted-foreground">{version}</span>
              {brief.refinements.length > 0 && (
                <span className="text-[11px] text-purple-400/70">
                  · {brief.refinements.length} refinamento{brief.refinements.length > 1 ? "s" : ""}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Editing Spec preview */}
      <Card className="border-white/[0.06]">
        <CardHeader className="pb-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Editing Spec</p>
        </CardHeader>
        <CardContent>
          <div className="max-h-48 overflow-y-auto">
            <MarkdownContent content={latest.editingSpec || "(sem editing spec)"} />
          </div>
        </CardContent>
      </Card>

      {/* Upload section */}
      <Card className="border-white/[0.06]">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Ficheiros Necessários
            </p>
            <span className="text-[11px] text-muted-foreground">
              {uploadedCount}/{requiredAssets.length} prontos
            </span>
          </div>
          {allUploaded && (
            <div className="flex items-center gap-1.5 text-emerald-400 text-xs">
              <CheckCircle2 className="h-3.5 w-3.5" /> Todos os ficheiros prontos
            </div>
          )}
        </CardHeader>
        <CardContent>
          {requiredAssets.length === 0 ? (
            <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
              <AlertCircle className="h-4 w-4" />
              Nenhum ficheiro detectado no Editing Spec. Verifica se o brief tem tabela de shots.
            </div>
          ) : (
            <div className="space-y-2">
              {requiredAssets.map((asset) => (
                <AssetUploader
                  key={asset.filename}
                  asset={asset}
                  uploaded={uploadedFiles[asset.filename]}
                  onUpload={(file) => onFileUpload(asset.filename, file)}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Extra notes */}
      <Card className="border-white/[0.06]">
        <CardHeader className="pb-2">
          <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Notas Adicionais (opcional)
          </Label>
        </CardHeader>
        <CardContent>
          <Textarea
            value={extraNotes}
            onChange={(e) => onExtraNotesChange(e.target.value)}
            placeholder="Alguma nota extra para o editor de vídeo? Ex: 'usar música mais enérgica', 'o clip hook.mp4 começa ao segundo 3'..."
            className="text-sm resize-none h-20 bg-white/[0.03] border-white/[0.06]"
          />
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex items-center gap-3 pb-8">
        <Button
          variant="outline"
          className="gap-2"
          onClick={() => {
            const url = `/api/video/composition?briefId=${brief.id}`;
            window.open(url, "_blank");
          }}
        >
          <Video className="h-4 w-4" /> Preview HTML
        </Button>
        <Button
          className="gap-2 bg-purple-600 hover:bg-purple-500"
          disabled={!allUploaded}
          title={!allUploaded ? "Faz upload de todos os ficheiros primeiro" : undefined}
        >
          <Upload className="h-4 w-4" /> Renderizar MP4
        </Button>
        {!allUploaded && requiredAssets.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Faz upload dos {requiredAssets.length - uploadedCount} ficheiros em falta para renderizar
          </p>
        )}
      </div>
    </div>
  );
}

function AssetUploader({
  asset,
  uploaded,
  onUpload,
}: {
  asset: { filename: string; isAudio: boolean };
  uploaded?: File;
  onUpload: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const accept = asset.isAudio ? "audio/*" : "video/*";
  const Icon = asset.isAudio ? Music : FileVideo;

  return (
    <div className="flex items-center gap-3 py-2 px-3 rounded-lg border border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.04] transition-colors">
      <div className={`h-7 w-7 rounded-md flex items-center justify-center shrink-0 ${uploaded ? "bg-emerald-500/15" : "bg-white/[0.06]"}`}>
        {uploaded ? (
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
        ) : (
          <Icon className="h-3.5 w-3.5 text-muted-foreground" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[12px] font-mono truncate">{asset.filename}</p>
        {uploaded && (
          <p className="text-[10px] text-emerald-400/70 truncate">{uploaded.name}</p>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onUpload(file);
        }}
      />
      <Button
        variant="outline"
        size="sm"
        className="h-7 text-[11px] px-2.5 shrink-0"
        onClick={() => inputRef.current?.click()}
      >
        {uploaded ? "Substituir" : <><Upload className="h-3 w-3 mr-1" />Upload</>}
      </Button>
    </div>
  );
}
