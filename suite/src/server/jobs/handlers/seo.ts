import "server-only";
import type { JobHandler } from "../queue";

/** Owner: SEO module. Implements seo.run_audit, seo.check_ranks. */
export const seoHandlers: Record<string, JobHandler> = {
  /** Crawl a site and record pages + issues for an audit row ({ auditId }). */
  "seo.run_audit": async (payload) => {
    const auditId = typeof payload.auditId === "string" ? payload.auditId : null;
    if (!auditId) throw new Error("seo.run_audit needs an auditId");
    const { runAudit } = await import("@/server/seo/audit");
    await runAudit(auditId);
  },

  /** Refresh tracked keyword positions (needs a keyword data provider; a no-op without one). */
  "seo.check_ranks": async () => {
    const { checkRanks, ensureRankSchedule } = await import("@/server/seo/ranks");
    try {
      const result = await checkRanks();
      if ("skipped" in result) console.log(`[seo] rank check skipped: ${result.skipped}`);
    } finally {
      // Queue tomorrow's check (or drop the schedule when nothing is tracked / no provider).
      await ensureRankSchedule();
    }
  },
};
