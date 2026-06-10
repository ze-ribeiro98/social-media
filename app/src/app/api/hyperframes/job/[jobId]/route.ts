import { renderJobs } from "@/lib/render-jobs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;
  const job = renderJobs.get(jobId);
  if (!job) return Response.json({ error: "Job não encontrado" }, { status: 404 });
  return Response.json({ status: job.status, percent: job.percent, error: job.error, sid: job.sid });
}
