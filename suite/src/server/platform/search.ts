import "server-only";
import { desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { campaigns, companies, people, posts } from "@/db/schema";

/** Record search for the ⌘K menu: people (name/email), campaigns (subject), posts (title). */

export type RecordHit = {
  kind: "person" | "campaign" | "post";
  id: string;
  label: string;
  /** Short context: company, campaign or post status. */
  meta: string;
  href: string;
};

const CAMPAIGN_STATUS: Record<string, string> = {
  draft: "Draft",
  scheduled: "Scheduled",
  sending: "Sending",
  sent: "Sent",
  paused: "Paused",
  canceled: "Canceled",
};
const POST_STATUS: Record<string, string> = { draft: "Draft", scheduled: "Scheduled", published: "Published" };

export async function searchRecordsData(query: string, limit = 8): Promise<RecordHit[]> {
  const db = await getDb();
  const q = query.trim().toLowerCase();
  const term = `%${q.replace(/[%_\\]/g, (m) => `\\${m}`)}%`;
  const prefix = `${q.replace(/[%_\\]/g, (m) => `\\${m}`)}%`;

  const personName = sql<string>`lower(${people.firstName} || ' ' || ${people.lastName})`;
  const [ppl, camps, pst] = await Promise.all([
    db
      .select({
        id: people.id,
        firstName: people.firstName,
        lastName: people.lastName,
        email: people.email,
        company: companies.name,
        updatedAt: people.updatedAt,
        starts: q ? sql<number>`(${personName} like ${prefix} escape '\\' or lower(${people.lastName}) like ${prefix} escape '\\' or lower(${people.email}) like ${prefix} escape '\\')` : sql<number>`0`,
      })
      .from(people)
      .leftJoin(companies, eq(companies.id, people.companyId))
      .where(q ? sql`(${personName} like ${term} escape '\\' or lower(${people.email}) like ${term} escape '\\')` : undefined)
      .orderBy(desc(people.updatedAt))
      .limit(limit),
    db
      .select({
        id: campaigns.id,
        subject: campaigns.subject,
        status: campaigns.status,
        updatedAt: campaigns.updatedAt,
        starts: q ? sql<number>`(lower(${campaigns.subject}) like ${prefix} escape '\\')` : sql<number>`0`,
      })
      .from(campaigns)
      .where(q ? sql`lower(${campaigns.subject}) like ${term} escape '\\'` : undefined)
      .orderBy(desc(campaigns.updatedAt))
      .limit(limit),
    db
      .select({
        id: posts.id,
        title: posts.title,
        status: posts.status,
        updatedAt: posts.updatedAt,
        starts: q ? sql<number>`(lower(${posts.title}) like ${prefix} escape '\\')` : sql<number>`0`,
      })
      .from(posts)
      .where(q ? sql`lower(${posts.title}) like ${term} escape '\\'` : undefined)
      .orderBy(desc(posts.updatedAt))
      .limit(limit),
  ]);

  type Scored = RecordHit & { starts: number; at: number };
  const all: Scored[] = [
    ...ppl.map((p) => ({
      kind: "person" as const,
      id: p.id,
      label: [p.firstName, p.lastName].filter(Boolean).join(" ") || p.email,
      meta: p.company ?? p.email,
      href: `/app/crm?person=${p.id}`,
      starts: Number(p.starts),
      at: p.updatedAt.getTime(),
    })),
    ...camps.map((c) => ({
      kind: "campaign" as const,
      id: c.id,
      label: c.subject || "Untitled campaign",
      meta: `Campaign · ${CAMPAIGN_STATUS[c.status] ?? c.status}`,
      href: `/app/email/compose?id=${c.id}`,
      starts: Number(c.starts),
      at: c.updatedAt.getTime(),
    })),
    ...pst.map((p) => ({
      kind: "post" as const,
      id: p.id,
      label: p.title || "Untitled post",
      meta: `Post · ${POST_STATUS[p.status] ?? p.status}`,
      href: `/app/site/editor?id=${p.id}`,
      starts: Number(p.starts),
      at: p.updatedAt.getTime(),
    })),
  ];
  // Prefix matches first, then most recently updated.
  all.sort((a, b) => b.starts - a.starts || b.at - a.at);
  return all.slice(0, limit).map(({ kind, id, label, meta, href }) => ({ kind, id, label, meta, href }));
}
