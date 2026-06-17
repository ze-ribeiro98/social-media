"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Film, Upload, ChevronRight, CheckCircle2, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { BriefDocument, EditPipelineStage } from "@/lib/types";

const STAGE_LABELS: Record<EditPipelineStage, string> = {
  idle: "Aguarda upload",
  uploaded: "Clips carregados",
  transcribed: "Transcrito",
  planned: "Plano gerado",
  linted: "Plano validado",
  preview: "Preview pronto",
  approved: "Aprovado",
  final: "Final pronto",
};

const STAGE_COLORS: Partial<Record<EditPipelineStage, string>> = {
  final: "bg-green-500/20 text-green-400 border-green-500/30",
  approved: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  preview: "bg-amber-500/20 text-amber-400 border-amber-500/30",
};

export default function EdicaoPage() {
  const [briefs, setBriefs] = useState<BriefDocument[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/production")
      .then((r) => r.json())
      .then((d) => {
        setBriefs(
          (d.briefs ?? []).filter((b: BriefDocument) => b.finalScript?.text),
        );
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
          <Film className="h-7 w-7" /> Edição Completa
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Pipeline completo: upload de clips → transcrição → plano → preview → final.
        </p>
      </div>

      {loading && (
        <div className="text-sm text-muted-foreground">A carregar briefs…</div>
      )}

      {!loading && briefs.length === 0 && (
        <Card className="glass border-0">
          <CardContent className="py-10 text-center text-muted-foreground text-sm">
            Nenhum brief com Script Final. Gera um brief em{" "}
            <Link href="/producao" className="text-primary hover:underline">
              Produção
            </Link>{" "}
            primeiro.
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4">
        {briefs.map((brief) => {
          const stage = brief.editPipeline?.stage ?? "idle";
          const colorClass = STAGE_COLORS[stage] ?? "bg-muted/40 text-muted-foreground border-border";
          return (
            <Link key={brief.id} href={`/edicao/${brief.id}`}>
              <Card className="glass border-0 hover:bg-white/5 transition-colors cursor-pointer">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-3">
                    <CardTitle className="text-base font-medium line-clamp-2">
                      {brief.scriptTitle || brief.id}
                    </CardTitle>
                    <Badge className={`shrink-0 text-xs ${colorClass}`}>
                      {STAGE_LABELS[stage]}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(brief.dateGenerated).toLocaleDateString("pt-PT")}
                    </span>
                    {brief.editPipeline?.errors?.length ? (
                      <span className="text-red-400">
                        {brief.editPipeline.errors.length} erro(s)
                      </span>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
