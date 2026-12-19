import { runDueJobs } from "@/server/jobs/queue";

/**
 * Runs due background jobs. Use when the in-process scheduler is off (serverless hosting):
 *   curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://your-mrkt/api/cron
 */
async function handle(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!secret && process.env.NODE_ENV === "production") {
    return Response.json({ error: "Set CRON_SECRET to use this endpoint in production" }, { status: 403 });
  }
  const result = await runDueJobs(100);
  return Response.json(result);
}

export const GET = handle;
export const POST = handle;
