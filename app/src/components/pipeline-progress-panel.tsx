"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Loader2,
  CheckCircle2,
  XCircle,
  Terminal,
  Film,
  ArrowRight,
  AlertTriangle,
} from "lucide-react";
import type { PipelineProgress } from "@/lib/types";

function formatViews(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, "") + "K";
  return n.toString();
}

interface PipelineProgressPanelProps {
  progress: PipelineProgress;
  totalProgress: number;
  accent?: "purple" | "teal";
  logEndRef?: React.RefObject<HTMLDivElement | null>;
}

export function PipelineProgressPanel({
  progress,
  totalProgress,
  accent = "purple",
  logEndRef,
}: PipelineProgressPanelProps) {
  const spinClass = accent === "teal" ? "text-teal-400" : "text-purple-400";
  const barRunning =
    accent === "teal"
      ? "bg-gradient-to-r from-teal-500 to-cyan-500"
      : "bg-gradient-to-r from-purple-500 to-indigo-500";

  return (
    <div className="space-y-4">
      <div className="glass rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            {progress.status === "running" && (
              <Loader2 className={`h-4 w-4 animate-spin ${spinClass}`} />
            )}
            {progress.status === "completed" && (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            )}
            {progress.status === "error" && <XCircle className="h-4 w-4 text-red-400" />}
            <h2 className="text-sm font-semibold">
              {progress.status === "running" && progress.phase === "scraping" && "A recolher..."}
              {progress.status === "running" && progress.phase === "analyzing" && "A analisar..."}
              {progress.status === "completed" && "Concluído"}
              {progress.status === "error" && "Falhou"}
            </h2>
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            {progress.phase === "scraping" && progress.creatorsTotal > 0 && (
              <span>
                Progresso:{" "}
                <span className="text-foreground">
                  {progress.creatorsScraped ?? progress.creatorsCompleted}/
                  {progress.creatorsTotal}
                </span>
              </span>
            )}
            {(progress.phase === "analyzing" || progress.phase === "done") && (
              <span>
                Vídeos:{" "}
                <span className="text-foreground">
                  {progress.videosAnalyzed}/{progress.videosTotal}
                </span>
              </span>
            )}
          </div>
        </div>

        <div className="h-2 rounded-full bg-white/[0.05] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              progress.status === "completed"
                ? "bg-gradient-to-r from-emerald-500 to-teal-500"
                : progress.status === "error"
                  ? "bg-gradient-to-r from-red-500 to-orange-500"
                  : barRunning
            }`}
            style={{ width: `${progress.status === "completed" ? 100 : totalProgress}%` }}
          />
        </div>

        {progress.activeTasks.length > 0 && (
          <div className="space-y-2">
            {progress.activeTasks.map((task) => (
              <div
                key={task.id}
                className="flex items-center gap-3 rounded-xl bg-white/[0.03] border border-white/[0.04] px-3 py-2"
              >
                <Loader2 className={`h-3 w-3 animate-spin shrink-0 ${spinClass}`} />
                <span className="text-xs font-medium text-foreground/80 truncate">
                  @{task.creator}
                </span>
                <span className="text-[11px] text-muted-foreground">{task.step}</span>
                {task.views !== undefined && task.views > 0 && (
                  <span className="ml-auto text-[11px] text-muted-foreground/60">
                    {formatViews(task.views)} views
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {progress.status === "completed" && progress.videosAnalyzed > 0 && (
          <Button
            asChild
            className="w-full rounded-xl h-11 bg-gradient-to-r from-emerald-500 to-teal-600 border-0 gap-2"
          >
            <Link href="/videos">
              <Film className="h-4 w-4" />
              Ver {progress.videosAnalyzed} vídeos
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        )}

        {progress.errors.length > 0 && (
          <div className="rounded-xl bg-red-500/5 border border-red-500/10 p-3 space-y-1">
            <p className="text-[11px] font-medium text-red-400 flex items-center gap-1">
              <AlertTriangle className="h-3 w-3" />
              Erros ({progress.errors.length})
            </p>
            {progress.errors.map((err, i) => (
              <p key={i} className="text-[11px] text-red-400/70 leading-relaxed">
                {err}
              </p>
            ))}
          </div>
        )}
      </div>

      <details className="glass rounded-2xl overflow-hidden">
        <summary className="p-4 flex items-center gap-2 cursor-pointer text-sm text-muted-foreground">
          <Terminal className="h-4 w-4" />
          <span className="font-medium">Log</span>
          <Badge variant="secondary" className="ml-auto text-[10px]">
            {progress.log.length}
          </Badge>
        </summary>
        <ScrollArea className="h-[280px] border-t border-white/[0.06] p-4">
          <div className="font-mono text-[11px] space-y-0.5">
            {progress.log.map((line, i) => (
              <div
                key={i}
                className={
                  line.includes("Error") || line.includes("Erro")
                    ? "text-red-400"
                    : line.includes("done") || line.includes("concluíd") || line.includes("complete")
                      ? "text-emerald-400/80"
                      : "text-muted-foreground"
                }
              >
                {line}
              </div>
            ))}
            <div ref={logEndRef} />
          </div>
        </ScrollArea>
      </details>
    </div>
  );
}
