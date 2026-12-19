import "server-only";
import { and, asc, count, desc, eq, inArray, isNotNull, max, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { after } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import {
  CAMPAIGN_STATUSES,
  DEAL_STAGE_IDS,
  PERSON_STAGES,
  activities,
  campaigns,
  channels,
  companies,
  deals,
  emailEvents,
  emailSends,
  keywords,
  notes,
  pageviews,
  people,
  posts,
  socialPosts,
  users,
  type AutomationTrigger,
  type DealStageId,
  type PersonStage,
} from "@/db/schema";
import { DATE_PRESETS, type DatePreset } from "@/components/app-pages/analytics/config";
import type { Totals } from "@/components/app-pages/analytics/types";
import { NETWORKS, textLength, type Network } from "@/components/app-pages/social/config";
import { logActivity } from "@/server/activity";
import { getDashboard } from "@/server/analytics/queries";
import { enqueue, runDueJobs } from "@/server/jobs/queue";
import { getSettings } from "@/server/settings";
import { channelLimit, isConnected } from "@/server/social/queries";
import { schedulePublish } from "@/server/social/service";
import { conflict, invalid, notFound } from "./errors";
import type { PageParams } from "./api";

/**
 * Data functions shared by the REST API (/api/v1) and the MCP server (/api/mcp).
 * Inputs are validated with the exported zod schemas; functions throw PlatformError
 * (404 / 409 / 422) for problems the caller can fix.
 */

/** Who is acting: the API key's name, and whether the call came through REST or MCP. */
export type Actor = { name: string; via: "api" | "mcp"; userId?: string | null };

const viaLabel = (a: Actor) => (a.via === "mcp" ? "via MCP" : "via the API");

/** Runs due jobs right after the response is sent (no-op outside a request). */
function kickJobs() {
  try {
    after(() => runDueJobs().catch((err) => console.error("[jobs]", err)));
  } catch {
    /* not inside a request scope */
  }
}

async function triggerAutomation(trigger: AutomationTrigger, personId: string) {
  await enqueue("automation.trigger", { trigger, personId });
}

function likeTerm(q: string): string {
  return `%${q.toLowerCase().replace(/[%_\\]/g, (m) => `\\${m}`)}%`;
}

const isoDate = (label: string) =>
  z
    .string()
    .trim()
    .refine((v) => !Number.isNaN(Date.parse(v)), `${label} must be an ISO 8601 date, e.g. 2026-12-31 or 2026-12-31T09:00:00Z`);

const tagsSchema = z.array(z.string().trim().min(1).max(40)).max(25);
const shortText = (n: number) => z.string().trim().max(n);

export const STAGE_LABELS: Record<PersonStage, string> = {
  lead: "Lead",
  subscriber: "Subscriber",
  mql: "MQL",
  opportunity: "Opportunity",
  customer: "Customer",
  churned: "Churned",
};

export const DEAL_STAGE_LABELS: Record<DealStageId, string> = {
  new: "New",
  qualified: "Qualified",
  meeting: "Meeting",
  proposal: "Proposal",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
};

const money = (n: number) => `$${new Intl.NumberFormat("en-US").format(n)}`;
const fullName = (p: { firstName: string; lastName: string; email?: string }) =>
  [p.firstName, p.lastName].filter(Boolean).join(" ") || p.email || "Unnamed";

/* ================================================================== */
/* Contacts                                                            */
/* ================================================================== */

type PersonRow = typeof people.$inferSelect;
type CompanyRef = { id: string; name: string; domain: string | null } | null;

function toContact(p: PersonRow, company: CompanyRef) {
  return {
    id: p.id,
    name: fullName(p),
    firstName: p.firstName,
    lastName: p.lastName,
    email: p.email,
    jobTitle: p.jobTitle,
    company,
    stage: p.stage,
    value: p.value,
    score: p.score,
    owner: p.owner,
    city: p.city,
    country: p.country,
    tags: p.tags ?? [],
    subscribed: p.subscribed,
    subscribedAt: p.subscribedAt,
    unsubscribedAt: p.unsubscribedAt,
    source: p.source,
    lastTouch: p.lastTouchAt ? { module: p.lastTouchModule, label: p.lastTouchLabel, at: p.lastTouchAt } : null,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}
export type Contact = ReturnType<typeof toContact>;

const companyRef = { id: companies.id, name: companies.name, domain: companies.domain };

export const contactListSchema = z.object({
  q: z.string().trim().max(120).optional().describe("Search by name or email (case-insensitive substring)."),
  stage: z.enum(PERSON_STAGES).optional().describe("Only contacts in this lifecycle stage."),
  tag: z.string().trim().max(40).optional().describe("Only contacts with this tag."),
  companyId: z.string().max(64).optional().describe("Only contacts at this company."),
});

export async function listContacts(filter: z.output<typeof contactListSchema>, page: PageParams) {
  const db = await getDb();
  const where: SQL[] = [];
  if (filter.q) {
    const term = likeTerm(filter.q);
    where.push(
      sql`(lower(${people.firstName} || ' ' || ${people.lastName}) like ${term} escape '\\' or lower(${people.email}) like ${term} escape '\\')`,
    );
  }
  if (filter.stage) where.push(eq(people.stage, filter.stage));
  if (filter.companyId) where.push(eq(people.companyId, filter.companyId));
  if (filter.tag) where.push(sql`exists (select 1 from json_each(${people.tags}) where json_each.value = ${filter.tag})`);
  const cond = where.length ? and(...where) : undefined;
  const [rows, [total]] = await Promise.all([
    db
      .select({ p: people, c: companyRef })
      .from(people)
      .leftJoin(companies, eq(companies.id, people.companyId))
      .where(cond)
      .orderBy(desc(people.createdAt), asc(people.id))
      .limit(page.limit)
      .offset(page.offset),
    db.select({ n: count() }).from(people).where(cond),
  ]);
  return { data: rows.map((r) => toContact(r.p, r.c)), total: total?.n ?? 0 };
}

async function findPerson(idOrEmail: string): Promise<PersonRow | undefined> {
  const db = await getDb();
  const key = idOrEmail.trim();
  const [row] = await db
    .select()
    .from(people)
    .where(key.includes("@") ? eq(people.email, key.toLowerCase()) : eq(people.id, key))
    .limit(1);
  return row;
}

async function companyOf(companyId: string | null): Promise<CompanyRef> {
  if (!companyId) return null;
  const db = await getDb();
  const [c] = await db.select(companyRef).from(companies).where(eq(companies.id, companyId)).limit(1);
  return c ?? null;
}

/** One contact with its company, deals, latest notes and timeline. Accepts an id or an email. */
export async function getContact(idOrEmail: string) {
  const p = await findPerson(idOrEmail);
  if (!p) throw notFound("Contact");
  const db = await getDb();
  const [company, dealRows, noteRows, activityRows] = await Promise.all([
    companyOf(p.companyId),
    db
      .select({ id: deals.id, name: deals.name, amount: deals.amount, stage: deals.stage, closeDate: deals.closeDate })
      .from(deals)
      .where(eq(deals.contactId, p.id))
      .orderBy(desc(deals.updatedAt)),
    db
      .select({ id: notes.id, body: notes.body, author: notes.authorName, createdAt: notes.createdAt })
      .from(notes)
      .where(eq(notes.personId, p.id))
      .orderBy(desc(notes.createdAt))
      .limit(10),
    db
      .select({ module: activities.module, actor: activities.actor, text: activities.text, createdAt: activities.createdAt })
      .from(activities)
      .where(eq(activities.personId, p.id))
      .orderBy(desc(activities.createdAt))
      .limit(20),
  ]);
  return { ...toContact(p, company), deals: dealRows, notes: noteRows, activity: activityRows };
}

async function resolveCompany(input: { companyId?: string | null; company?: string | null }): Promise<string | null | undefined> {
  const db = await getDb();
  if (input.companyId === null) return null;
  if (input.companyId) {
    const [c] = await db.select({ id: companies.id }).from(companies).where(eq(companies.id, input.companyId)).limit(1);
    if (!c) throw invalid("companyId: No company with that id.");
    return c.id;
  }
  if (input.company) {
    const name = input.company.trim();
    const [c] = await db
      .select({ id: companies.id })
      .from(companies)
      .where(sql`lower(${companies.name}) = ${name.toLowerCase()}`)
      .limit(1);
    if (c) return c.id;
    const [created] = await db.insert(companies).values({ name }).returning({ id: companies.id });
    return created.id;
  }
  return undefined;
}

export const contactCreateSchema = z.strictObject({
  email: z.string().trim().toLowerCase().email().max(254).describe("Email address (unique)."),
  firstName: shortText(80).optional(),
  lastName: shortText(80).optional(),
  jobTitle: shortText(120).optional(),
  companyId: z.string().max(64).optional().describe("Id of an existing company."),
  company: shortText(120).min(1).optional().describe("Company name: matched case-insensitively, or created."),
  stage: z.enum(PERSON_STAGES).optional().describe("Lifecycle stage (default lead)."),
  value: z.number().int().min(0).max(1_000_000_000).optional().describe("Lifetime value in whole dollars."),
  score: z.number().int().min(0).max(5).optional().describe("Lead score 0-5."),
  owner: shortText(80).optional().describe("Teammate who owns the contact."),
  city: shortText(80).optional(),
  country: shortText(80).optional(),
  tags: tagsSchema.optional(),
  subscribed: z.boolean().optional().describe("Subscribe to email (starts 'subscribed' automations)."),
});

export async function createContact(input: z.output<typeof contactCreateSchema>, actor: Actor) {
  const db = await getDb();
  const existing = await findPerson(input.email);
  if (existing) throw conflict("A contact with this email already exists.", { id: existing.id });
  const companyId = await resolveCompany(input);
  const now = new Date();
  const [p] = await db
    .insert(people)
    .values({
      email: input.email,
      firstName: input.firstName ?? "",
      lastName: input.lastName ?? "",
      jobTitle: input.jobTitle || null,
      companyId: companyId ?? null,
      stage: input.stage ?? "lead",
      value: input.value ?? 0,
      score: input.score ?? 0,
      owner: input.owner || null,
      city: input.city || null,
      country: input.country || null,
      tags: [...new Set(input.tags ?? [])],
      subscribed: input.subscribed ?? false,
      subscribedAt: input.subscribed ? now : null,
      source: "api",
    })
    .returning();
  await logActivity({
    module: "crm",
    personId: p.id,
    actor: actor.name,
    text: `added **${fullName(p)}** ${viaLabel(actor)}`,
    touchLabel: `Added ${viaLabel(actor)}`,
    meta: { via: actor.via },
  });
  if (p.subscribed) await triggerAutomation({ type: "subscribed" }, p.id);
  for (const tag of p.tags) await triggerAutomation({ type: "tag_added", tag }, p.id);
  if (p.subscribed || p.tags.length) kickJobs();
  // Re-read so the response includes the "last touch" written by logActivity.
  return toContact((await findPerson(p.id)) ?? p, await companyOf(p.companyId));
}

export const contactUpdateSchema = z
  .strictObject({
    email: z.string().trim().toLowerCase().email().max(254).optional(),
    firstName: shortText(80).optional(),
    lastName: shortText(80).optional(),
    jobTitle: shortText(120).nullable().optional(),
    companyId: z.string().max(64).nullable().optional().describe("Company id, or null to clear."),
    company: shortText(120).min(1).optional().describe("Company name: matched case-insensitively, or created."),
    stage: z.enum(PERSON_STAGES).optional(),
    value: z.number().int().min(0).max(1_000_000_000).optional(),
    score: z.number().int().min(0).max(5).optional(),
    owner: shortText(80).nullable().optional(),
    city: shortText(80).nullable().optional(),
    country: shortText(80).nullable().optional(),
    tags: tagsSchema.optional().describe("Replaces the contact's tags."),
    subscribed: z.boolean().optional(),
  })
  .refine((o) => Object.keys(o).length > 0, "Send at least one field to update.");

export async function updateContact(idOrEmail: string, patch: z.output<typeof contactUpdateSchema>, actor: Actor) {
  const db = await getDb();
  const before = await findPerson(idOrEmail);
  if (!before) throw notFound("Contact");
  if (patch.email && patch.email !== before.email) {
    const clash = await findPerson(patch.email);
    if (clash) throw conflict("Another contact already uses this email.", { id: clash.id });
  }
  const companyId = await resolveCompany(patch);
  const now = new Date();
  const set: Partial<typeof people.$inferInsert> = {};
  if (patch.email !== undefined) set.email = patch.email;
  if (patch.firstName !== undefined) set.firstName = patch.firstName;
  if (patch.lastName !== undefined) set.lastName = patch.lastName;
  if (patch.jobTitle !== undefined) set.jobTitle = patch.jobTitle || null;
  if (companyId !== undefined) set.companyId = companyId;
  if (patch.stage !== undefined) set.stage = patch.stage;
  if (patch.value !== undefined) set.value = patch.value;
  if (patch.score !== undefined) set.score = patch.score;
  if (patch.owner !== undefined) set.owner = patch.owner || null;
  if (patch.city !== undefined) set.city = patch.city || null;
  if (patch.country !== undefined) set.country = patch.country || null;
  if (patch.tags !== undefined) set.tags = [...new Set(patch.tags)];
  if (patch.subscribed !== undefined && patch.subscribed !== before.subscribed) {
    set.subscribed = patch.subscribed;
    if (patch.subscribed) set.subscribedAt = now;
    else set.unsubscribedAt = now;
  }
  const [p] = await db.update(people).set(set).where(eq(people.id, before.id)).returning();

  const name = fullName(p);
  const stageChanged = patch.stage !== undefined && patch.stage !== before.stage;
  if (stageChanged) {
    await logActivity({
      module: "crm",
      personId: p.id,
      actor: actor.name,
      text: `moved **${name}** to **${STAGE_LABELS[p.stage]}** ${viaLabel(actor)}`,
      touchLabel: `Stage → ${STAGE_LABELS[p.stage]}`,
      meta: { via: actor.via, from: before.stage, to: p.stage },
    });
  }
  const otherFields = Object.keys(set).filter((k) => k !== "stage" && k !== "subscribedAt" && k !== "unsubscribedAt");
  if (otherFields.length) {
    await logActivity({
      module: "crm",
      personId: p.id,
      actor: actor.name,
      text: `updated **${name}** ${viaLabel(actor)} (${otherFields.join(", ")})`,
      touchLabel: stageChanged ? undefined : `Updated ${viaLabel(actor)}`,
      meta: { via: actor.via, fields: otherFields },
    });
  }

  let queued = false;
  if (stageChanged) {
    await triggerAutomation({ type: "stage_changed", stage: p.stage }, p.id);
    queued = true;
  }
  if (set.subscribed === true) {
    await triggerAutomation({ type: "subscribed" }, p.id);
    queued = true;
  }
  if (patch.tags) {
    for (const tag of p.tags.filter((t) => !(before.tags ?? []).includes(t))) {
      await triggerAutomation({ type: "tag_added", tag }, p.id);
      queued = true;
    }
  }
  if (queued) kickJobs();
  return toContact((await findPerson(p.id)) ?? p, await companyOf(p.companyId));
}

export async function deleteContact(idOrEmail: string, actor: Actor) {
  const db = await getDb();
  const p = await findPerson(idOrEmail);
  if (!p) throw notFound("Contact");
  await db.delete(people).where(eq(people.id, p.id));
  await logActivity({ module: "crm", actor: actor.name, text: `deleted **${fullName(p)}** ${viaLabel(actor)}`, meta: { via: actor.via, email: p.email } });
  return { id: p.id, deleted: true as const };
}

/* ================================================================== */
/* Companies                                                           */
/* ================================================================== */

export const companyListSchema = z.object({
  q: z.string().trim().max(120).optional().describe("Search by company name or domain."),
});

export async function listCompanies(filter: z.output<typeof companyListSchema>, page: PageParams) {
  const db = await getDb();
  const cond = filter.q
    ? sql`(lower(${companies.name}) like ${likeTerm(filter.q)} escape '\\' or lower(coalesce(${companies.domain}, '')) like ${likeTerm(filter.q)} escape '\\')`
    : undefined;
  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: companies.id,
        name: companies.name,
        domain: companies.domain,
        industry: companies.industry,
        employees: companies.employees,
        arr: companies.arr,
        city: companies.city,
        // Fully qualified by hand: drizzle leaves columns unqualified in single-table selects.
        contacts: sql<number>`(select count(*) from "people" "p" where "p"."company_id" = "companies"."id")`,
        createdAt: companies.createdAt,
        updatedAt: companies.updatedAt,
      })
      .from(companies)
      .where(cond)
      .orderBy(asc(companies.name))
      .limit(page.limit)
      .offset(page.offset),
    db.select({ n: count() }).from(companies).where(cond),
  ]);
  return { data: rows.map((r) => ({ ...r, contacts: Number(r.contacts ?? 0) })), total: total?.n ?? 0 };
}

/* ================================================================== */
/* Deals                                                               */
/* ================================================================== */

const contactPerson = alias(people, "contact_person");

export const dealListSchema = z.object({
  stage: z.enum(DEAL_STAGE_IDS).optional().describe("Only deals in this stage."),
  companyId: z.string().max(64).optional(),
  contactId: z.string().max(64).optional(),
});

async function selectDeals(cond: SQL | undefined, page?: PageParams) {
  const db = await getDb();
  const q = db
    .select({
      d: deals,
      company: { id: companies.id, name: companies.name },
      contact: { id: contactPerson.id, firstName: contactPerson.firstName, lastName: contactPerson.lastName, email: contactPerson.email },
    })
    .from(deals)
    .leftJoin(companies, eq(companies.id, deals.companyId))
    .leftJoin(contactPerson, eq(contactPerson.id, deals.contactId))
    .where(cond)
    .orderBy(desc(deals.updatedAt), asc(deals.id));
  const rows = page ? await q.limit(page.limit).offset(page.offset) : await q;
  return rows.map(({ d, company, contact }) => ({
    id: d.id,
    name: d.name,
    amount: d.amount,
    stage: d.stage,
    stageLabel: DEAL_STAGE_LABELS[d.stage],
    probability: d.probability,
    closeDate: d.closeDate,
    owner: d.owner,
    company,
    contact: contact ? { id: contact.id, name: fullName(contact), email: contact.email } : null,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  }));
}
export type Deal = Awaited<ReturnType<typeof selectDeals>>[number];

export async function listDeals(filter: z.output<typeof dealListSchema>, page: PageParams) {
  const db = await getDb();
  const where: SQL[] = [];
  if (filter.stage) where.push(eq(deals.stage, filter.stage));
  if (filter.companyId) where.push(eq(deals.companyId, filter.companyId));
  if (filter.contactId) where.push(eq(deals.contactId, filter.contactId));
  const cond = where.length ? and(...where) : undefined;
  const [data, [total], [open]] = await Promise.all([
    selectDeals(cond, page),
    db.select({ n: count() }).from(deals).where(cond),
    db
      .select({ amount: sql<number>`coalesce(sum(${deals.amount}), 0)` })
      .from(deals)
      .where(and(cond, sql`${deals.stage} not in ('won', 'lost')`)),
  ]);
  return { data, total: total?.n ?? 0, openAmount: Number(open?.amount ?? 0) };
}

export async function getDeal(id: string): Promise<Deal> {
  const [d] = await selectDeals(eq(deals.id, id));
  if (!d) throw notFound("Deal");
  return d;
}

async function endOfStage(stage: DealStageId): Promise<number> {
  const db = await getDb();
  const [row] = await db.select({ m: max(deals.position) }).from(deals).where(eq(deals.stage, stage));
  return (row?.m ?? 0) + 1;
}

const dealFields = {
  amount: z.number().int().min(0).max(10_000_000_000).describe("Deal value in whole dollars."),
  stage: z.enum(DEAL_STAGE_IDS).describe("Pipeline stage."),
  probability: z.number().int().min(1).max(5).describe("Confidence 1-5."),
  closeDate: isoDate("closeDate").describe("Expected close date (ISO 8601)."),
};

export const dealCreateSchema = z.strictObject({
  name: shortText(160).min(1).describe('Deal name, e.g. "Lumen Labs · Annual".'),
  amount: dealFields.amount.optional(),
  stage: dealFields.stage.optional(),
  probability: dealFields.probability.optional(),
  closeDate: dealFields.closeDate.optional(),
  companyId: z.string().max(64).optional(),
  contactId: z.string().max(64).optional().describe("Primary contact (person id)."),
  owner: shortText(80).optional(),
});

async function checkRefs(input: { companyId?: string | null; contactId?: string | null }) {
  const db = await getDb();
  let contactCompany: string | null = null;
  if (input.contactId) {
    const [p] = await db.select({ id: people.id, companyId: people.companyId }).from(people).where(eq(people.id, input.contactId)).limit(1);
    if (!p) throw invalid("contactId: No contact with that id.");
    contactCompany = p.companyId;
  }
  if (input.companyId) {
    const [c] = await db.select({ id: companies.id }).from(companies).where(eq(companies.id, input.companyId)).limit(1);
    if (!c) throw invalid("companyId: No company with that id.");
  }
  return { contactCompany };
}

export async function createDeal(input: z.output<typeof dealCreateSchema>, actor: Actor) {
  const db = await getDb();
  const { contactCompany } = await checkRefs(input);
  const stage = input.stage ?? "new";
  const [d] = await db
    .insert(deals)
    .values({
      name: input.name,
      amount: input.amount ?? 0,
      stage,
      probability: input.probability ?? 1,
      closeDate: input.closeDate ? new Date(input.closeDate) : null,
      companyId: input.companyId ?? contactCompany ?? null,
      contactId: input.contactId ?? null,
      owner: input.owner || null,
      position: await endOfStage(stage),
    })
    .returning({ id: deals.id });
  const deal = await getDeal(d.id);
  await logActivity({
    module: "crm",
    personId: deal.contact?.id ?? null,
    actor: actor.name,
    text: `created the deal **${deal.name}** (${money(deal.amount)}, ${deal.stageLabel}) ${viaLabel(actor)}`,
    touchLabel: deal.contact ? `Deal created: ${deal.name}` : undefined,
    meta: { via: actor.via, dealId: deal.id },
  });
  return deal;
}

export const dealUpdateSchema = z
  .strictObject({
    name: shortText(160).min(1).optional(),
    amount: dealFields.amount.optional(),
    stage: dealFields.stage.optional(),
    probability: dealFields.probability.optional(),
    closeDate: dealFields.closeDate.nullable().optional(),
    companyId: z.string().max(64).nullable().optional(),
    contactId: z.string().max(64).nullable().optional(),
    owner: shortText(80).nullable().optional(),
  })
  .refine((o) => Object.keys(o).length > 0, "Send at least one field to update.");

export async function updateDeal(id: string, patch: z.output<typeof dealUpdateSchema>, actor: Actor) {
  const db = await getDb();
  const before = await getDeal(id);
  await checkRefs(patch);
  const set: Partial<typeof deals.$inferInsert> = {};
  if (patch.name !== undefined) set.name = patch.name;
  if (patch.amount !== undefined) set.amount = patch.amount;
  if (patch.probability !== undefined) set.probability = patch.probability;
  if (patch.closeDate !== undefined) set.closeDate = patch.closeDate ? new Date(patch.closeDate) : null;
  if (patch.companyId !== undefined) set.companyId = patch.companyId;
  if (patch.contactId !== undefined) set.contactId = patch.contactId;
  if (patch.owner !== undefined) set.owner = patch.owner || null;
  const stageChanged = patch.stage !== undefined && patch.stage !== before.stage;
  if (stageChanged && patch.stage) {
    set.stage = patch.stage;
    set.position = await endOfStage(patch.stage);
  }
  if (Object.keys(set).length) await db.update(deals).set(set).where(eq(deals.id, id));
  const deal = await getDeal(id);
  const personId = deal.contact?.id ?? null;
  if (stageChanged) {
    await logActivity({
      module: "crm",
      personId,
      actor: actor.name,
      text: `moved the deal **${deal.name}** to **${deal.stageLabel}** ${viaLabel(actor)}`,
      touchLabel: personId ? `Deal → ${deal.stageLabel}` : undefined,
      meta: { via: actor.via, dealId: deal.id, from: before.stage, to: deal.stage },
    });
  } else if (Object.keys(set).length) {
    await logActivity({
      module: "crm",
      personId,
      actor: actor.name,
      text: `updated the deal **${deal.name}** ${viaLabel(actor)}`,
      meta: { via: actor.via, dealId: deal.id, fields: Object.keys(set) },
    });
  }
  return deal;
}

/* ================================================================== */
/* Campaigns                                                           */
/* ================================================================== */

export type CampaignStats = {
  sends: number;
  delivered: number;
  queued: number;
  failed: number;
  bounced: number;
  uniqueOpens: number;
  uniqueClicks: number;
  opens: number;
  clicks: number;
  unsubscribes: number;
  openRate: number;
  clickRate: number;
  unsubscribeRate: number;
};

const rate = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 10_000) / 10_000 : 0);

async function campaignStats(ids: string[]): Promise<Map<string, CampaignStats>> {
  const out = new Map<string, CampaignStats>();
  if (!ids.length) return out;
  const db = await getDb();
  const [rows, unsubs] = await Promise.all([
    db
      .select({
        campaignId: emailSends.campaignId,
        sends: count(),
        delivered: sql<number>`sum(case when ${emailSends.status} = 'sent' then 1 else 0 end)`,
        queued: sql<number>`sum(case when ${emailSends.status} = 'queued' then 1 else 0 end)`,
        failed: sql<number>`sum(case when ${emailSends.status} = 'failed' then 1 else 0 end)`,
        bounced: sql<number>`sum(case when ${emailSends.status} = 'bounced' then 1 else 0 end)`,
        uniqueOpens: sql<number>`sum(case when ${emailSends.openedAt} is not null then 1 else 0 end)`,
        uniqueClicks: sql<number>`sum(case when ${emailSends.clickedAt} is not null then 1 else 0 end)`,
        opens: sql<number>`coalesce(sum(${emailSends.openCount}), 0)`,
        clicks: sql<number>`coalesce(sum(${emailSends.clickCount}), 0)`,
      })
      .from(emailSends)
      .where(inArray(emailSends.campaignId, ids))
      .groupBy(emailSends.campaignId),
    db
      .select({ campaignId: emailSends.campaignId, n: sql<number>`count(distinct ${emailEvents.sendId})` })
      .from(emailEvents)
      .innerJoin(emailSends, eq(emailSends.id, emailEvents.sendId))
      .where(and(eq(emailEvents.type, "unsubscribe"), inArray(emailSends.campaignId, ids)))
      .groupBy(emailSends.campaignId),
  ]);
  const unsubBy = new Map(unsubs.map((u) => [u.campaignId, Number(u.n ?? 0)]));
  for (const id of ids) {
    const r = rows.find((x) => x.campaignId === id);
    const n = (v: unknown) => Number(v ?? 0);
    const delivered = n(r?.delivered);
    const uniqueOpens = n(r?.uniqueOpens);
    const uniqueClicks = n(r?.uniqueClicks);
    const unsubscribes = unsubBy.get(id) ?? 0;
    out.set(id, {
      sends: n(r?.sends),
      delivered,
      queued: n(r?.queued),
      failed: n(r?.failed),
      bounced: n(r?.bounced),
      uniqueOpens,
      uniqueClicks,
      opens: n(r?.opens),
      clicks: n(r?.clicks),
      unsubscribes,
      openRate: rate(uniqueOpens, delivered),
      clickRate: rate(uniqueClicks, delivered),
      unsubscribeRate: rate(unsubscribes, delivered),
    });
  }
  return out;
}

const campaignCols = {
  id: campaigns.id,
  subject: campaigns.subject,
  previewText: campaigns.previewText,
  status: campaigns.status,
  audience: campaigns.audience,
  publishTo: campaigns.publishTo,
  fromName: campaigns.fromName,
  fromEmail: campaigns.fromEmail,
  postId: campaigns.postId,
  recipients: campaigns.recipients,
  scheduledAt: campaigns.scheduledAt,
  sentAt: campaigns.sentAt,
  createdAt: campaigns.createdAt,
  updatedAt: campaigns.updatedAt,
};

export const campaignListSchema = z.object({
  status: z.enum(CAMPAIGN_STATUSES).optional().describe("Only campaigns with this status."),
});

export async function listCampaigns(filter: z.output<typeof campaignListSchema>, page: PageParams) {
  const db = await getDb();
  const cond = filter.status ? eq(campaigns.status, filter.status) : undefined;
  const [rows, [total]] = await Promise.all([
    db
      .select(campaignCols)
      .from(campaigns)
      .where(cond)
      .orderBy(sql`coalesce(${campaigns.sentAt}, ${campaigns.scheduledAt}, ${campaigns.updatedAt}) desc`, asc(campaigns.id))
      .limit(page.limit)
      .offset(page.offset),
    db.select({ n: count() }).from(campaigns).where(cond),
  ]);
  const stats = await campaignStats(rows.map((r) => r.id));
  return { data: rows.map((r) => ({ ...r, stats: stats.get(r.id)! })), total: total?.n ?? 0 };
}

function textExcerpt(html: string, n: number): string {
  const text = html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > n ? `${text.slice(0, n - 1).trimEnd()}…` : text;
}

/** A campaign with full stats, top clicked links and a plain-text preview of the body. */
export async function getCampaignReport(id: string) {
  const db = await getDb();
  const [c] = await db
    .select({ ...campaignCols, bodyHtml: campaigns.bodyHtml })
    .from(campaigns)
    .where(eq(campaigns.id, id))
    .limit(1);
  if (!c) throw notFound("Campaign");
  const [stats, links] = await Promise.all([
    campaignStats([id]),
    db
      .select({ url: emailEvents.url, clicks: count(), people: sql<number>`count(distinct ${emailEvents.sendId})` })
      .from(emailEvents)
      .innerJoin(emailSends, eq(emailSends.id, emailEvents.sendId))
      .where(and(eq(emailSends.campaignId, id), eq(emailEvents.type, "click"), isNotNull(emailEvents.url)))
      .groupBy(emailEvents.url)
      .orderBy(desc(count()))
      .limit(10),
  ]);
  const { bodyHtml, ...rest } = c;
  return {
    ...rest,
    bodyText: textExcerpt(bodyHtml, 600),
    stats: stats.get(id)!,
    topLinks: links.map((l) => ({ url: l.url, clicks: l.clicks, people: Number(l.people ?? 0) })),
  };
}

/* ================================================================== */
/* Website posts                                                       */
/* ================================================================== */

export const postListSchema = z.object({
  status: z.enum(["draft", "scheduled", "published"]).optional().describe("Only posts with this status."),
  tag: z.string().trim().max(40).optional(),
  q: z.string().trim().max(120).optional().describe("Search titles."),
});

const postCols = {
  id: posts.id,
  title: posts.title,
  slug: posts.slug,
  excerpt: posts.excerpt,
  status: posts.status,
  tag: posts.tag,
  featured: posts.featured,
  author: posts.authorName,
  cover: posts.cover,
  scheduledAt: posts.scheduledAt,
  publishedAt: posts.publishedAt,
  newsletterCampaignId: posts.newsletterCampaignId,
  createdAt: posts.createdAt,
  updatedAt: posts.updatedAt,
};

export async function listPosts(filter: z.output<typeof postListSchema>, page: PageParams) {
  const db = await getDb();
  const where: SQL[] = [];
  if (filter.status) where.push(eq(posts.status, filter.status));
  if (filter.tag) where.push(eq(posts.tag, filter.tag));
  if (filter.q) where.push(sql`lower(${posts.title}) like ${likeTerm(filter.q)} escape '\\'`);
  const cond = where.length ? and(...where) : undefined;
  const [data, [total]] = await Promise.all([
    db
      .select(postCols)
      .from(posts)
      .where(cond)
      .orderBy(sql`coalesce(${posts.publishedAt}, ${posts.scheduledAt}, ${posts.updatedAt}) desc`, asc(posts.id))
      .limit(page.limit)
      .offset(page.offset),
    db.select({ n: count() }).from(posts).where(cond),
  ]);
  return { data, total: total?.n ?? 0 };
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Plain text → paragraphs (blank lines separate paragraphs, single newlines become <br>). */
function textToHtml(text: string): string {
  return text
    .trim()
    .split(/\n\s*\n/)
    .map((para) => `<p>${escapeHtml(para.trim()).replace(/\n/g, "<br>")}</p>`)
    .join("\n");
}

function slugify(s: string): string {
  return (
    s
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80)
      .replace(/-+$/g, "") || "post"
  );
}

async function uniqueSlug(base: string): Promise<string> {
  const db = await getDb();
  const rows = await db
    .select({ slug: posts.slug })
    .from(posts)
    .where(sql`${posts.slug} = ${base} or ${posts.slug} like ${`${base}-%`}`);
  const taken = new Set(rows.map((r) => r.slug));
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
}

export const postDraftSchema = z
  .strictObject({
    title: shortText(200).min(1).describe("Post title."),
    html: z.string().max(500_000).optional().describe("Body as HTML (paragraphs, headings, lists, links)."),
    text: z.string().max(200_000).optional().describe("Body as plain text; blank lines separate paragraphs. Use instead of html."),
    excerpt: shortText(500).optional().describe("Short summary; generated from the body when omitted."),
    tag: shortText(40).optional(),
    featured: z.boolean().optional(),
    slug: z
      .string()
      .trim()
      .max(120)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens.")
      .optional()
      .describe("URL slug; generated from the title when omitted."),
    authorName: shortText(80).optional(),
  })
  .refine((o) => !(o.html && o.text), "Send either html or text, not both.");

/** Creates a website post as a draft (never publishes). */
export async function createPostDraft(input: z.output<typeof postDraftSchema>, actor: Actor) {
  const db = await getDb();
  const html = input.html
    ? input.html.replace(/<script[\s\S]*?<\/script\s*>/gi, "").replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    : input.text
      ? textToHtml(input.text)
      : "";
  let authorName = input.authorName || null;
  if (!authorName && actor.userId) {
    const [u] = await db.select({ name: users.name }).from(users).where(eq(users.id, actor.userId)).limit(1);
    authorName = u?.name ?? null;
  }
  const [p] = await db
    .insert(posts)
    .values({
      title: input.title,
      slug: await uniqueSlug(input.slug || slugify(input.title)),
      excerpt: input.excerpt ?? textExcerpt(html, 200),
      html,
      tag: input.tag || null,
      featured: input.featured ?? false,
      status: "draft",
      authorName,
    })
    .returning({ id: posts.id });
  await logActivity({ module: "site", actor: actor.name, text: `drafted the post **${input.title}** ${viaLabel(actor)}`, meta: { via: actor.via, postId: p.id } });
  const [row] = await db.select(postCols).from(posts).where(eq(posts.id, p.id));
  return { ...row, editUrl: `/app/site/editor?id=${p.id}` };
}

/* ================================================================== */
/* Social                                                              */
/* ================================================================== */

/** Network names and limits come from the Social module so the API and the composer agree. */
const networkLabel = (n: string) => NETWORKS[n as Network]?.label ?? n;

export async function listChannels() {
  const db = await getDb();
  const rows = await db.select().from(channels).orderBy(asc(channels.name), asc(channels.network));
  // Never expose credentials: pick the public fields only.
  return rows.map((c) => ({
    id: c.id,
    name: c.name,
    network: c.network,
    handle: c.handle,
    status: c.status,
    group: c.group,
    canPost: c.status === "active" && isConnected(c),
    characterLimit: channelLimit(c),
  }));
}

export const socialPostSchema = z.strictObject({
  channelId: z.string().min(1).max(64).describe("Channel id (see list_channels / GET /api/v1/channels). The channel must have canPost: true."),
  text: z.string().trim().min(1).max(10_000).describe("Post text. Must fit the channel's characterLimit."),
  scheduledAt: isoDate("scheduledAt").optional().describe("When to publish (ISO 8601 with time zone). Omit to publish right away."),
  tag: shortText(40).optional(),
});

/** Queues a social post on a channel and enqueues `social.publish` at its time (Social module's scheduler). */
export async function scheduleSocialPost(input: z.output<typeof socialPostSchema>, actor: Actor) {
  const db = await getDb();
  const [channel] = await db.select().from(channels).where(eq(channels.id, input.channelId)).limit(1);
  if (!channel) throw notFound("Channel");
  const label = networkLabel(channel.network);
  if (channel.status === "disabled") throw conflict(`${channel.name} (${label}) is disabled.`);
  if (!isConnected(channel) || channel.status === "needs_reconnect") {
    throw conflict(`${channel.name} (${label}) isn't connected. Reconnect it in Social first.`);
  }
  const limit = channelLimit(channel);
  const length = textLength(input.text, channel.network as Network);
  if (length > limit) throw invalid(`text: ${label} posts can be at most ${limit} characters (this one has ${length}).`);
  const now = Date.now();
  const when = input.scheduledAt ? new Date(input.scheduledAt) : new Date(now);
  if (when.getTime() < now - 5 * 60_000) throw invalid("scheduledAt: This time is in the past.");
  if (when.getTime() > now + 366 * 86_400_000) throw invalid("scheduledAt: Schedule posts at most a year ahead.");
  const [post] = await db
    .insert(socialPosts)
    .values({ channelId: channel.id, text: input.text, scheduledAt: when, state: "queue", tag: input.tag || null, method: actor.via })
    .returning();
  await schedulePublish(post.id, when);
  if (when.getTime() <= Date.now()) kickJobs();
  await logActivity({
    module: "social",
    actor: actor.name,
    text: `scheduled a **${label}** post on ${channel.name} ${viaLabel(actor)}`,
    meta: { via: actor.via, socialPostId: post.id },
  });
  return {
    id: post.id,
    channel: { id: channel.id, name: channel.name, network: channel.network },
    text: post.text,
    scheduledAt: post.scheduledAt,
    state: post.state,
    method: post.method,
    tag: post.tag,
    createdAt: post.createdAt,
  };
}

/* ================================================================== */
/* Analytics                                                           */
/* ================================================================== */

export const eventSchema = z.strictObject({
  name: shortText(80).min(1).describe('Event name, e.g. "signup" or "demo_booked".'),
  path: shortText(500).optional().describe("Page path the event belongs to (default /)."),
  title: shortText(200).optional(),
  email: z.string().trim().toLowerCase().email().optional().describe("Attribute the event to the contact with this email."),
  visitorId: shortText(100).optional(),
  sessionId: shortText(100).optional(),
  referrer: shortText(500).optional(),
  utmSource: shortText(100).optional(),
  utmMedium: shortText(100).optional(),
  utmCampaign: shortText(100).optional(),
  country: shortText(64).optional(),
  city: shortText(80).optional(),
  device: shortText(40).optional(),
  browser: shortText(40).optional(),
  os: shortText(40).optional(),
  props: z
    .record(z.string().min(1).max(50), z.union([z.string().max(500), z.number(), z.boolean()]))
    .refine((o) => Object.keys(o).length <= 30, "props can have at most 30 keys.")
    .optional()
    .describe("Event properties: a flat map of strings, numbers and booleans."),
  timestamp: isoDate("timestamp").optional().describe("When it happened (default now; up to 7 days back)."),
});

/** Records a custom analytics event (a `pageviews` row with type "event"). */
export async function recordEvent(input: z.output<typeof eventSchema>, actor: Actor) {
  const db = await getDb();
  const now = Date.now();
  const at = input.timestamp ? new Date(input.timestamp) : new Date(now);
  if (at.getTime() > now + 5 * 60_000) throw invalid("timestamp: This time is in the future.");
  if (at.getTime() < now - 7 * 86_400_000) throw invalid("timestamp: Events can be at most 7 days old.");
  let person: PersonRow | undefined;
  if (input.email) person = await findPerson(input.email);
  const visitorId = input.visitorId ?? person?.visitorId ?? (person ? `person:${person.id}` : `api:${actor.name}`);
  const sessionId = input.sessionId ?? crypto.randomUUID();
  const path = input.path ? (input.path.startsWith("/") ? input.path : `/${input.path}`) : "/";
  const [row] = await db
    .insert(pageviews)
    .values({
      visitorId,
      sessionId,
      type: "event",
      name: input.name,
      path,
      title: input.title,
      referrer: input.referrer,
      utmSource: input.utmSource,
      utmMedium: input.utmMedium,
      utmCampaign: input.utmCampaign,
      country: input.country,
      city: input.city,
      device: input.device,
      browser: input.browser,
      os: input.os,
      props: input.props,
      createdAt: at,
    })
    .returning({ id: pageviews.id });
  if (person) {
    if (!person.visitorId && input.visitorId) await db.update(people).set({ visitorId: input.visitorId }).where(eq(people.id, person.id));
    await logActivity({
      module: "analytics",
      personId: person.id,
      actor: fullName(person),
      text: `triggered **${input.name}**`,
      touchLabel: `Triggered ${input.name}`,
      meta: { via: actor.via, eventId: row.id, path },
      at,
    });
  }
  return { id: row.id, name: input.name, path, props: input.props ?? null, visitorId, sessionId, contactId: person?.id ?? null, createdAt: at };
}

/** `days` values the dashboard supports, and the date preset each one maps to. */
const DAYS_TO_PRESET: Record<number, DatePreset> = { 1: "24hour", 7: "7day", 30: "30day", 90: "90day", 180: "6month", 365: "12month" };
export const ANALYTICS_DAYS = Object.keys(DAYS_TO_PRESET).map(Number);
const PRESET_IDS = DATE_PRESETS.map((p) => p.value) as [DatePreset, ...DatePreset[]];

/** Fields shared by REST (`?days` / `?period`) and MCP (`get_analytics_summary`). */
export const analyticsSummarySchema = z
  .object({
    days: z
      .number()
      .int()
      .refine((d) => d in DAYS_TO_PRESET, `Must be one of ${ANALYTICS_DAYS.join(", ")}.`)
      .optional()
      .describe(`Look-back window in days: ${ANALYTICS_DAYS.join(", ")} (default 30). Matches the dashboard's "Last N days" ranges.`),
    period: z
      .enum(PRESET_IDS)
      .optional()
      .describe("A dashboard date range instead of days: 0day (today), 24hour, 0week (this week), 7day, 0month (this month), 30day, 90day, 0year, 6month, 12month, all."),
  })
  .refine((o) => !(o.days !== undefined && o.period !== undefined), "Send either days or period, not both.");

/**
 * Website traffic summary. Uses the Analytics dashboard's own computation (getDashboard), so the
 * API, MCP and /app/analytics always show the same numbers for the same range.
 */
export async function analyticsSummary(input: z.output<typeof analyticsSummarySchema>) {
  const preset: DatePreset = input.period ?? DAYS_TO_PRESET[input.days ?? 30];
  const d = await getDashboard({ date: preset, offset: 0, compare: "prev", filters: [] });
  const settings = await getSettings();
  const summarize = (t: Totals) => ({
    visitors: t.visitors,
    visits: t.visits,
    views: t.views,
    bounceRate: rate(t.bounces, t.visits),
    avgVisitSeconds: t.visits ? Math.round(t.totaltime / t.visits) : 0,
  });
  const current = summarize(d.totals);
  const previous = d.prevTotals ? summarize(d.prevTotals) : null;
  const change = (a: number, b: number | undefined) => (b ? Math.round(((a - b) / b) * 1000) / 1000 : null);
  const top = (dim: "path" | "referrer" | "channel" | "country", n = 10) =>
    d.tables[dim].slice(0, n).map((r) => ({ value: r.value, label: r.label, visitors: r.count }));
  const series = d.series.filter((p) => !p.future);
  return {
    site: settings.siteDomain,
    range: {
      period: preset,
      label: d.rangeLabel,
      unit: d.unit,
      timezone: d.tz,
      from: series[0] ? new Date(series[0].start) : null,
      to: new Date(d.now),
    },
    ...current,
    previous,
    change: previous
      ? {
          visitors: change(current.visitors, previous.visitors),
          visits: change(current.visits, previous.visits),
          views: change(current.views, previous.views),
          bounceRate: Math.round((current.bounceRate - previous.bounceRate) * 10_000) / 10_000,
        }
      : null,
    realtimeVisitors: d.realtime,
    topPages: d.tables.path.slice(0, 10).map((r) => ({ path: r.value, visitors: r.count })),
    topReferrers: top("referrer"),
    topChannels: top("channel", 6),
    topCountries: top("country", 6),
    goals: d.goals.map((g) => ({ name: g.name, type: g.type, value: g.value, converted: g.converted, conversionRate: rate(g.converted, g.total) })),
    series: series.map((p) => ({ start: new Date(p.start), label: p.label, visitors: p.visitors, views: p.views })),
  };
}

/* ================================================================== */
/* SEO keywords                                                        */
/* ================================================================== */

export const keywordListSchema = z.object({
  q: z.string().trim().max(120).optional().describe("Search keywords (substring)."),
  tracked: z.boolean().optional().describe("Only keywords with rank tracking on."),
  saved: z.boolean().optional().describe("Only saved keywords."),
});

export async function listKeywords(filter: z.output<typeof keywordListSchema>, page: PageParams) {
  const db = await getDb();
  const where: SQL[] = [];
  if (filter.q) where.push(sql`lower(${keywords.keyword}) like ${likeTerm(filter.q)} escape '\\'`);
  if (filter.tracked !== undefined) where.push(eq(keywords.tracked, filter.tracked));
  if (filter.saved !== undefined) where.push(eq(keywords.saved, filter.saved));
  const cond = where.length ? and(...where) : undefined;
  const [data, [total]] = await Promise.all([
    db
      .select({
        id: keywords.id,
        keyword: keywords.keyword,
        volume: keywords.volume,
        kd: keywords.kd,
        cpc: keywords.cpc,
        competition: keywords.competition,
        intent: keywords.intent,
        position: keywords.position,
        previousPosition: keywords.previousPosition,
        rankingUrl: keywords.rankingUrl,
        lastCheckedAt: keywords.lastCheckedAt,
        tracked: keywords.tracked,
        saved: keywords.saved,
        trend: keywords.trend,
      })
      .from(keywords)
      .where(cond)
      .orderBy(sql`${keywords.volume} is null`, desc(keywords.volume), asc(keywords.keyword))
      .limit(page.limit)
      .offset(page.offset),
    db.select({ n: count() }).from(keywords).where(cond),
  ]);
  return { data, total: total?.n ?? 0 };
}
