import "server-only";
import { eq } from "drizzle-orm";
import type { DB } from "@/db";
import {
  activities,
  auditIssues,
  auditPages,
  audits,
  automationRuns,
  automations,
  campaigns,
  channels,
  companies,
  deals,
  emailEvents,
  emailSends,
  goals,
  jobs,
  keywords,
  notes,
  outbox,
  pageviews,
  people,
  posts,
  researchCache,
  settings,
  socialPosts,
} from "@/db/schema";

/**
 * Content tables cleared by "Remove demo data", children before parents so foreign keys hold.
 * Users, sessions, settings and API keys are kept.
 */
const CONTENT_TABLES = [
  ["email_events", emailEvents],
  ["automation_runs", automationRuns],
  ["email_sends", emailSends],
  ["automations", automations],
  ["outbox", outbox],
  ["notes", notes],
  ["activities", activities],
  ["deals", deals],
  ["social_posts", socialPosts],
  ["channels", channels],
  ["campaigns", campaigns],
  ["posts", posts],
  ["people", people],
  ["companies", companies],
  ["pageviews", pageviews],
  ["goals", goals],
  ["audit_issues", auditIssues],
  ["audit_pages", auditPages],
  ["audits", audits],
  ["keywords", keywords],
  ["research_cache", researchCache],
] as const;

/**
 * Deletes all workspace content (and pending jobs) in one transaction and marks the demo as
 * removed. Returns the number of rows deleted per table.
 */
export async function removeDemoContent(db: DB): Promise<Record<string, number>> {
  return db.transaction(async (tx) => {
    const deleted: Record<string, number> = {};
    for (const [name, table] of CONTENT_TABLES) {
      const res = await tx.delete(table);
      deleted[name] = res.rowsAffected;
    }
    const pending = await tx.delete(jobs).where(eq(jobs.status, "pending"));
    deleted.jobs = pending.rowsAffected;
    await tx.delete(settings).where(eq(settings.key, "demoData"));
    await tx.insert(settings).values({ key: "demoData", value: false });
    return deleted;
  });
}
