/**
 * Starts the in-process job scheduler when the Node.js server boots (`next dev` / `next start`).
 * Disable with MRKT_SCHEDULER=off (then call POST /api/cron from an external scheduler instead).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.MRKT_SCHEDULER === "off") return;
  const g = globalThis as unknown as { __mrktScheduler?: ReturnType<typeof setInterval> };
  if (g.__mrktScheduler) return;
  const { runDueJobs } = await import("./server/jobs/queue");
  const tick = () => {
    runDueJobs().catch((err) => console.error("[scheduler]", err));
  };
  g.__mrktScheduler = setInterval(tick, 15_000);
  setTimeout(tick, 3_000);
}
