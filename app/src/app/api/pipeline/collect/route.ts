import { runCollectPipeline } from "@/lib/pipeline";
import type { CollectPipelineParams } from "@/lib/types";

export const maxDuration = 300;

export async function POST(request: Request) {
  const params: CollectPipelineParams = await request.json();

  if (!params.category && !params.urls?.length) {
    return new Response(
      JSON.stringify({ error: "Indica uma categoria ou pelo menos um URL" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        await runCollectPipeline(params, (progress) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(progress)}\n\n`));
        });
      } catch (err) {
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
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
            })}\n\n`
          )
        );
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
