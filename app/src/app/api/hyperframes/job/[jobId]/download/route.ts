import { existsSync, statSync, createReadStream } from "fs";
import { Readable } from "stream";
import { renderJobs } from "@/lib/render-jobs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;
  const job = renderJobs.get(jobId);
  if (!job || job.status !== "done") {
    return new Response("Render não concluído", { status: 404 });
  }
  if (!job.outputPath || !existsSync(job.outputPath)) {
    return new Response("Ficheiro não encontrado", { status: 404 });
  }

  const size = statSync(job.outputPath).size;
  const stream = createReadStream(job.outputPath);
  return new Response(Readable.toWeb(stream) as ReadableStream, {
    headers: {
      "Content-Type": "video/mp4",
      "Content-Length": String(size),
      "Content-Disposition": `attachment; filename="video.mp4"`,
    },
  });
}
