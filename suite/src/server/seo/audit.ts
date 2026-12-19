import "server-only";
import dns from "node:dns";
import net from "node:net";
import { and, eq, inArray, lt } from "drizzle-orm";
import { getDb } from "@/db";
import { auditIssues, auditPages, audits } from "@/db/schema";
import { logActivity } from "@/server/activity";
import { getSettings } from "@/server/settings";
import { DEFAULT_AUDIT_PAGES, healthScore, urlDomain } from "@/components/app-pages/seo/constants";
import { crawlSite } from "./crawler";
import { assertPublicHost, errorMessage, type HostPolicy } from "./http";

/** Most pages one audit may crawl. */
export const MAX_AUDIT_PAGES = 200;
/** Time budget for crawling (link checks get a little extra). */
const CRAWL_BUDGET_MS = 4 * 60_000;
/** Audits still queued/running after this long are treated as abandoned (e.g. server restart). */
const STALE_MS = 15 * 60_000;

function stripWww(host: string): string {
  return host.toLowerCase().replace(/^www\./, "");
}

/** SSRF policy: private addresses only for the workspace's own domain or with MRKT_AUDIT_ALLOW_PRIVATE=true. */
export async function auditPolicy(): Promise<HostPolicy> {
  const { siteDomain } = await getSettings();
  const trusted = new Set<string>();
  const d = String(siteDomain ?? "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/[/:].*$/, "");
  if (d) {
    trusted.add(stripWww(d));
    trusted.add(`www.${stripWww(d)}`);
  }
  return { allowPrivate: process.env.MRKT_AUDIT_ALLOW_PRIVATE === "true", trustedHosts: trusted };
}

/** Normalizes user input ("example.com/blog") to an http(s) URL, or returns an error message. */
export function normalizeAuditUrl(raw: string): { url: string } | { error: string } {
  let v = raw.trim();
  if (!v) return { error: "Enter the address of the site to audit." };
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) v = `https://${v}`;
  let u: URL;
  try {
    u = new URL(v);
  } catch {
    return { error: "That doesn't look like a web address." };
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return { error: "Only http and https addresses can be audited." };
  if (u.username || u.password) return { error: "Remove the user name and password from the address." };
  if (!u.hostname.includes(".") && u.hostname !== "localhost") return { error: "Enter a full domain, like example.com." };
  u.hash = "";
  return { url: u.toString() };
}

/** Checks the start URL against the SSRF policy before an audit is queued. */
export async function checkAuditTarget(url: string): Promise<string | null> {
  const host = new URL(url).hostname;
  try {
    await assertPublicHost(new URL(url), await auditPolicy());
    // Trusted hosts skip the address check; still make sure the name resolves at all.
    if (!net.isIP(host.replace(/^\[|\]$/g, ""))) await dns.promises.lookup(host);
    return null;
  } catch (err) {
    const msg = errorMessage(err);
    if (/private network/.test(msg)) {
      return `${new URL(url).hostname} is on a private network. Audits only crawl public sites (set MRKT_AUDIT_ALLOW_PRIVATE=true on the server to allow local hosts).`;
    }
    if (msg === "Domain not found") return `${new URL(url).hostname} could not be found. Check the address.`;
    return null; // other errors surface when the crawl runs
  }
}

/** Marks audits that never finished (server restarted mid-crawl) as failed. */
export async function failStaleAudits(): Promise<void> {
  const db = await getDb();
  await db
    .update(audits)
    .set({ status: "failed", error: "The audit stopped before it finished (the server restarted). Run it again.", finishedAt: new Date() })
    .where(and(inArray(audits.status, ["queued", "running"]), lt(audits.createdAt, new Date(Date.now() - STALE_MS))));
}

/** Runs one audit (job `seo.run_audit`). Never throws: failures are stored on the audit row. */
export async function runAudit(auditId: string): Promise<void> {
  const db = await getDb();
  const [audit] = await db.select().from(audits).where(eq(audits.id, auditId)).limit(1);
  if (!audit || audit.status === "done" || audit.status === "failed") return;

  const startedAt = new Date();
  await db.delete(auditPages).where(eq(auditPages.auditId, auditId));
  await db.delete(auditIssues).where(eq(auditIssues.auditId, auditId));
  await db.update(audits).set({ status: "running", startedAt, pagesCrawled: 0, error: null, finishedAt: null }).where(eq(audits.id, auditId));

  try {
    const policy = await auditPolicy();
    const result = await crawlSite({
      startUrl: audit.url,
      maxPages: Math.min(MAX_AUDIT_PAGES, audit.maxPages || DEFAULT_AUDIT_PAGES),
      policy,
      concurrency: 4,
      budgetMs: CRAWL_BUDGET_MS,
      onPage: async (p, crawled) => {
        await db.insert(auditPages).values({
          auditId,
          url: p.url,
          statusCode: p.statusCode,
          title: p.title,
          metaDescription: p.metaDescription,
          h1Count: p.h1Count,
          wordCount: p.wordCount,
          images: p.images,
          imagesMissingAlt: p.imagesMissingAlt,
          responseMs: p.responseMs,
        });
        await db.update(audits).set({ pagesCrawled: crawled }).where(eq(audits.id, auditId));
      },
    });
    for (let i = 0; i < result.issues.length; i += 200) {
      await db.insert(auditIssues).values(result.issues.slice(i, i + 200).map((x) => ({ auditId, ...x })));
    }
    const finishedAt = new Date();
    await db
      .update(audits)
      .set({ status: "done", pagesCrawled: result.pages.length, avgResponseMs: result.avgResponseMs, finishedAt })
      .where(eq(audits.id, auditId));
    const health = healthScore(result.issues, result.pages.length);
    await logActivity({
      module: "seo",
      text: `Site audit of **${urlDomain(audit.url)}** finished · ${result.issues.length} ${result.issues.length === 1 ? "issue" : "issues"} on ${result.pages.length} ${result.pages.length === 1 ? "page" : "pages"}, health ${health}`,
      meta: { auditId },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await db
      .update(audits)
      .set({ status: "failed", error: message.slice(0, 500), finishedAt: new Date() })
      .where(eq(audits.id, auditId));
    console.error(`[seo] audit ${auditId} failed: ${message}`);
  }
}
