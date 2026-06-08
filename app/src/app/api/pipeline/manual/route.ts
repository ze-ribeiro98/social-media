import { runManualPipeline } from "@/lib/pipeline";
import type { ManualPipelineParams } from "@/lib/types";

export const maxDuration = 300;

export async function POST(request: Request) {
  const params: ManualPipelineParams = await request.json();

  if (!params.urls?.length) {
    return new Response(JSON.stringify({ error: "Pelo menos um URL é obrigatório" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        await runManualPipeline(params, (progress) => {
          const data = `data: ${JSON.stringify(progress)}\n\n`;
          controller.enqueue(encoder.encode(data));
        });
      } catch (err) {
        const errorData = `data: ${JSON.stringify({
          status: "error",
          phase: "done",
          activeTasks: [],
          creatorsCompleted: 0,
          creatorsTotal: 0,
          creatorsScraped: 0,
          videosAnalyzed: 0,
          videosTotal: 0,
          errors: [err instanceof Error ? err.message : "Unknown error"],
          log: [],
        })}\n\n`;
        controller.enqueue(encoder.encode(errorData));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
