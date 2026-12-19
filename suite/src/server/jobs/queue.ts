import "server-only";
import { and, asc, eq, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { jobs } from "@/db/schema";

/**
 * Background job queue (table `jobs`). Modules never call each other directly for slow or
 * scheduled work; they enqueue a typed job and the owning module's handler runs it.
 *
 * Job types and owners (payload shapes in ./types.ts):
 *   email.send_campaign      email     send a campaign now
 *   email.post_newsletter    email     send a website post as a newsletter campaign
 *   automation.trigger       email     start automation runs for a person + trigger
 *   automation.continue      email     resume a waiting automation run
 *   social.publish           social    publish one social post to its channel
 *   social.from_post         social    queue social posts announcing a website post
 *   site.publish_scheduled   site      publish a scheduled website post
 *   seo.run_audit            seo       crawl a site and record audit issues
 *   seo.check_ranks          seo       refresh tracked keyword positions (needs a data provider)
 */

export type EnqueueOptions = { runAt?: Date; dedupeKey?: string };

export async function enqueue(type: string, payload: Record<string, unknown> = {}, opts: EnqueueOptions = {}): Promise<string | null> {
  const db = await getDb();
  if (opts.dedupeKey) {
    const [existing] = await db
      .select({ id: jobs.id })
      .from(jobs)
      .where(and(eq(jobs.dedupeKey, opts.dedupeKey), eq(jobs.status, "pending")))
      .limit(1);
    if (existing) {
      if (opts.runAt) await db.update(jobs).set({ runAt: opts.runAt, payload }).where(eq(jobs.id, existing.id));
      return existing.id;
    }
  }
  const [row] = await db
    .insert(jobs)
    .values({ type, payload, runAt: opts.runAt ?? new Date(), dedupeKey: opts.dedupeKey })
    .returning({ id: jobs.id });
  return row?.id ?? null;
}

/** Cancels pending jobs with this dedupe key (e.g. when a scheduled send is unscheduled). */
export async function cancelJobs(dedupeKey: string): Promise<void> {
  const db = await getDb();
  await db.delete(jobs).where(and(eq(jobs.dedupeKey, dedupeKey), eq(jobs.status, "pending")));
}

export type JobHandler = (payload: Record<string, unknown>) => Promise<void>;

const MAX_ATTEMPTS = 3;
let running = false;

/** Runs every due job once. Safe to call concurrently (a module-level lock + atomic claim). */
export async function runDueJobs(limit = 25): Promise<{ ran: number; failed: number }> {
  if (running) return { ran: 0, failed: 0 };
  running = true;
  let ran = 0;
  let failed = 0;
  try {
    const { HANDLERS } = await import("./registry");
    const db = await getDb();
    const due = await db
      .select()
      .from(jobs)
      .where(and(eq(jobs.status, "pending"), lte(jobs.runAt, new Date())))
      .orderBy(asc(jobs.runAt))
      .limit(limit);
    for (const job of due) {
      const claimed = await db
        .update(jobs)
        .set({ status: "running", attempts: job.attempts + 1 })
        .where(and(eq(jobs.id, job.id), eq(jobs.status, "pending")))
        .returning({ id: jobs.id });
      if (!claimed.length) continue;
      const handler = HANDLERS[job.type];
      try {
        if (!handler) throw new Error(`No handler for job type "${job.type}"`);
        await handler(job.payload ?? {});
        await db.update(jobs).set({ status: "done", lastError: null }).where(eq(jobs.id, job.id));
        ran += 1;
      } catch (err) {
        failed += 1;
        const message = err instanceof Error ? err.message : String(err);
        const retry = job.attempts + 1 < MAX_ATTEMPTS;
        await db
          .update(jobs)
          .set({
            status: retry ? "pending" : "failed",
            lastError: message,
            runAt: retry ? new Date(Date.now() + 60_000 * (job.attempts + 1)) : job.runAt,
          })
          .where(eq(jobs.id, job.id));
        console.error(`[jobs] ${job.type} ${job.id} failed: ${message}`);
      }
    }
  } finally {
    running = false;
  }
  return { ran, failed };
}
