import "server-only";
import { and, asc, desc, eq, inArray, isNotNull, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { activities, companies, deals, emailSends, notes, people, users } from "@/db/schema";
import {
  PAGE_SIZE,
  STAGE_ORDER,
  fullName,
  type ColKey,
  type CompanyRef,
  type DealRow,
  type DealStage,
  type ListParams,
  type PeopleList,
  type PeopleStats,
  type PersonDetail,
  type PersonRow,
  type Stage,
  type TimelineEntry,
} from "@/components/app-pages/crm/model";
import type { ModuleId } from "@/lib/modules";

/* ------------------------------------------------------------------ */
/* People                                                              */
/* ------------------------------------------------------------------ */

const personColumns = {
  id: people.id,
  firstName: people.firstName,
  lastName: people.lastName,
  email: people.email,
  companyId: people.companyId,
  companyName: companies.name,
  companyDomain: companies.domain,
  jobTitle: people.jobTitle,
  stage: people.stage,
  value: people.value,
  score: people.score,
  owner: people.owner,
  city: people.city,
  country: people.country,
  tags: people.tags,
  subscribed: people.subscribed,
  lastTouchModule: people.lastTouchModule,
  lastTouchLabel: people.lastTouchLabel,
  lastTouchAt: people.lastTouchAt,
  createdAt: people.createdAt,
};

type PersonSelect = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  companyId: string | null;
  companyName: string | null;
  companyDomain: string | null;
  jobTitle: string | null;
  stage: Stage;
  value: number;
  score: number;
  owner: string | null;
  city: string | null;
  country: string | null;
  tags: string[];
  subscribed: boolean;
  lastTouchModule: ModuleId | null;
  lastTouchLabel: string | null;
  lastTouchAt: Date | null;
  createdAt: Date;
};

function toPersonRow(r: PersonSelect): PersonRow {
  return {
    id: r.id,
    firstName: r.firstName,
    lastName: r.lastName,
    email: r.email,
    companyId: r.companyId,
    company: r.companyId && r.companyName ? { id: r.companyId, name: r.companyName, domain: r.companyDomain } : null,
    jobTitle: r.jobTitle ?? "",
    stage: r.stage,
    value: r.value,
    score: r.score,
    owner: r.owner ?? "",
    city: r.city ?? "",
    country: r.country ?? "",
    tags: Array.isArray(r.tags) ? r.tags : [],
    subscribed: r.subscribed,
    lastTouch: r.lastTouchAt && r.lastTouchModule ? { module: r.lastTouchModule, label: r.lastTouchLabel ?? "", at: r.lastTouchAt } : null,
    createdAt: r.createdAt,
  };
}

const nameExpr = sql`trim(${people.firstName} || ' ' || ${people.lastName})`;

function likePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}
const likeEsc = (col: SQL | typeof people.email, pattern: string) => sql`${col} like ${pattern} escape '\\'`;

/** WHERE clause for a people view (view tab + filters + search). */
function peopleWhere(p: Pick<ListParams, "view" | "q" | "filters">): SQL | undefined {
  const conds: SQL[] = [];
  if (p.view === "customers") conds.push(eq(people.stage, "customer"));
  if (p.view === "leads") conds.push(inArray(people.stage, ["lead", "mql", "opportunity"]));
  if (p.view === "newsletter") conds.push(eq(people.subscribed, true));
  if (p.filters.stages.length) conds.push(inArray(people.stage, p.filters.stages));
  if (p.filters.owners.length) conds.push(inArray(people.owner, p.filters.owners));
  const q = p.q.trim();
  if (q) {
    const pat = likePattern(q);
    conds.push(or(likeEsc(nameExpr, pat), likeEsc(people.email, pat), likeEsc(sql`coalesce(${people.jobTitle}, '')`, pat), likeEsc(sql`coalesce(${companies.name}, '')`, pat))!);
  }
  return conds.length ? and(...conds) : undefined;
}

const stageRank = sql`case ${people.stage} ${sql.join(
  STAGE_ORDER.map((s, i) => sql`when ${s} then ${i}`),
  sql` `,
)} end`;

function peopleOrder(sort: ListParams["sort"]): SQL[] {
  const tail = [desc(people.createdAt), asc(people.id)];
  if (!sort) return [sql`${people.lastTouchAt} desc nulls last`, ...tail];
  const d = sort.dir === "desc" ? "desc" : "asc";
  const by = (expr: SQL) => sql`${expr} ${sql.raw(d)}`;
  const nullsLast = (expr: SQL) => sql`${expr} ${sql.raw(d)} nulls last`;
  const map: Record<ColKey, SQL> = {
    name: nullsLast(sql`lower(nullif(${nameExpr}, ''))`),
    email: by(sql`lower(${people.email})`),
    company: nullsLast(sql`lower(${companies.name})`),
    jobTitle: nullsLast(sql`lower(nullif(${people.jobTitle}, ''))`),
    stage: by(stageRank),
    value: by(sql`${people.value}`),
    lastTouch: nullsLast(sql`${people.lastTouchAt}`),
    score: by(sql`${people.score}`),
    owner: nullsLast(sql`lower(nullif(${people.owner}, ''))`),
    addedAt: by(sql`${people.createdAt}`),
  };
  return [map[sort.key], ...tail];
}

const EMPTY_STATS: PeopleStats = {
  count: 0,
  value: { sum: 0, avg: 0, min: 0, max: 0 },
  score: { sum: 0, avg: 0, min: 0, max: 0 },
  empty: { name: 0, email: 0, company: 0, jobTitle: 0, stage: 0, value: 0, lastTouch: 0, score: 0, owner: 0, addedAt: 0 },
};

/** One page of the people table plus aggregates over the whole view. */
export async function listPeople(params: ListParams): Promise<PeopleList & { page: number }> {
  const db = await getDb();
  const where = peopleWhere(params);
  const n = (expr: SQL) => sql<number>`coalesce(${expr}, 0)`.mapWith(Number);
  const [agg] = await db
    .select({
      count: sql<number>`count(*)`.mapWith(Number),
      valueSum: n(sql`sum(${people.value})`),
      valueMin: n(sql`min(${people.value})`),
      valueMax: n(sql`max(${people.value})`),
      scoreSum: n(sql`sum(${people.score})`),
      scoreMin: n(sql`min(${people.score})`),
      scoreMax: n(sql`max(${people.score})`),
      emptyName: n(sql`sum(case when ${nameExpr} = '' then 1 else 0 end)`),
      emptyCompany: n(sql`sum(case when ${people.companyId} is null then 1 else 0 end)`),
      emptyJob: n(sql`sum(case when coalesce(${people.jobTitle}, '') = '' then 1 else 0 end)`),
      emptyValue: n(sql`sum(case when ${people.value} = 0 then 1 else 0 end)`),
      emptyTouch: n(sql`sum(case when ${people.lastTouchAt} is null then 1 else 0 end)`),
      emptyScore: n(sql`sum(case when ${people.score} = 0 then 1 else 0 end)`),
      emptyOwner: n(sql`sum(case when coalesce(${people.owner}, '') = '' then 1 else 0 end)`),
    })
    .from(people)
    .leftJoin(companies, eq(people.companyId, companies.id))
    .where(where);

  const total = agg?.count ?? 0;
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(params.page, lastPage);
  const rows = total
    ? await db
        .select(personColumns)
        .from(people)
        .leftJoin(companies, eq(people.companyId, companies.id))
        .where(where)
        .orderBy(...peopleOrder(params.sort))
        .limit(PAGE_SIZE)
        .offset((page - 1) * PAGE_SIZE)
    : [];

  const stats: PeopleStats = agg
    ? {
        count: total,
        value: { sum: agg.valueSum, avg: total ? agg.valueSum / total : 0, min: agg.valueMin, max: agg.valueMax },
        score: { sum: agg.scoreSum, avg: total ? agg.scoreSum / total : 0, min: agg.scoreMin, max: agg.scoreMax },
        empty: {
          name: agg.emptyName,
          email: 0,
          company: agg.emptyCompany,
          jobTitle: agg.emptyJob,
          stage: 0,
          value: agg.emptyValue,
          lastTouch: agg.emptyTouch,
          score: agg.emptyScore,
          owner: agg.emptyOwner,
          addedAt: 0,
        },
      }
    : EMPTY_STATS;

  return { rows: rows.map((r) => toPersonRow(r as PersonSelect)), total, stats, page };
}

/** Every row of a view (for CSV export), optionally limited to some ids. Capped at 50,000 rows. */
export async function exportPeople(params: ListParams, ids?: string[]): Promise<PersonRow[]> {
  const db = await getDb();
  const where = ids?.length ? inArray(people.id, ids.slice(0, 5000)) : peopleWhere(params);
  const rows = await db
    .select(personColumns)
    .from(people)
    .leftJoin(companies, eq(people.companyId, companies.id))
    .where(where)
    .orderBy(...peopleOrder(params.sort))
    .limit(50_000);
  return rows.map((r) => toPersonRow(r as PersonSelect));
}

export async function getPerson(id: string): Promise<PersonRow | null> {
  const db = await getDb();
  const [row] = await db.select(personColumns).from(people).leftJoin(companies, eq(people.companyId, companies.id)).where(eq(people.id, id)).limit(1);
  return row ? toPersonRow(row as PersonSelect) : null;
}

/** Everything the record side panel shows for one person. */
export async function getPersonDetail(id: string): Promise<PersonDetail | null> {
  const person = await getPerson(id);
  if (!person) return null;
  const db = await getDb();
  const [acts, sends, noteRows, dealRows, companyDealRows] = await Promise.all([
    db.select().from(activities).where(eq(activities.personId, id)).orderBy(desc(activities.createdAt)).limit(200),
    db
      .select({
        id: emailSends.id,
        subject: emailSends.subject,
        campaignId: emailSends.campaignId,
        status: emailSends.status,
        sentAt: emailSends.sentAt,
        openedAt: emailSends.openedAt,
        clickedAt: emailSends.clickedAt,
        openCount: emailSends.openCount,
        clickCount: emailSends.clickCount,
      })
      .from(emailSends)
      .where(eq(emailSends.personId, id))
      .orderBy(sql`coalesce(${emailSends.sentAt}, ${emailSends.createdAt}) desc`)
      .limit(100),
    db.select().from(notes).where(eq(notes.personId, id)).orderBy(desc(notes.createdAt)),
    listDeals({ contactId: id }),
    person.companyId ? listDeals({ companyId: person.companyId }) : Promise.resolve([] as DealRow[]),
  ]);
  const timeline: TimelineEntry[] = acts.map((a) => {
    const meta = (a.meta ?? {}) as { kind?: string; changes?: TimelineEntry["changes"] };
    return {
      id: a.id,
      module: a.module,
      actor: a.actor,
      text: a.text,
      at: a.createdAt,
      changes: meta.kind === "edit" && Array.isArray(meta.changes) ? meta.changes : undefined,
    };
  });
  return {
    person,
    timeline,
    emails: sends,
    notes: noteRows.map((n) => ({ id: n.id, body: n.body, author: n.authorName ?? "Someone", at: n.createdAt })),
    deals: dealRows,
    companyDeals: companyDealRows.filter((d) => d.contactId !== id && d.stage !== "won" && d.stage !== "lost"),
  };
}

/** Lightweight person search for pickers (deal contact). */
export async function searchPeople(q: string, limit = 12): Promise<Array<{ id: string; name: string; email: string; company: string | null }>> {
  const db = await getDb();
  const where = q.trim() ? peopleWhere({ view: "all", q, filters: { stages: [], owners: [] } }) : undefined;
  const rows = await db
    .select({ id: people.id, firstName: people.firstName, lastName: people.lastName, email: people.email, company: companies.name })
    .from(people)
    .leftJoin(companies, eq(people.companyId, companies.id))
    .where(where)
    .orderBy(sql`${people.lastTouchAt} desc nulls last`, asc(people.firstName))
    .limit(limit);
  return rows.map((r) => ({ id: r.id, name: fullName(r) || r.email, email: r.email, company: r.company }));
}

export async function countPeople(): Promise<number> {
  const db = await getDb();
  const [row] = await db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(people);
  return row?.n ?? 0;
}

/* ------------------------------------------------------------------ */
/* Companies, owners                                                   */
/* ------------------------------------------------------------------ */

export async function listCompanies(): Promise<CompanyRef[]> {
  const db = await getDb();
  return db.select({ id: companies.id, name: companies.name, domain: companies.domain }).from(companies).orderBy(sql`lower(${companies.name})`);
}

/** Teammates who can own records: workspace users plus any owner name already in use. */
export async function listOwners(): Promise<string[]> {
  const db = await getDb();
  const [u, o] = await Promise.all([
    db.select({ name: users.name }).from(users),
    db.selectDistinct({ name: people.owner }).from(people).where(and(isNotNull(people.owner), sql`${people.owner} <> ''`)),
  ]);
  const names = new Set<string>();
  for (const r of [...u, ...o]) if (r.name) names.add(r.name);
  return [...names].sort((a, b) => a.localeCompare(b));
}

/** Distinct tags in use (for list pickers), most used first. */
export async function listTags(limit = 50): Promise<string[]> {
  const db = await getDb();
  const rows = await db.all<{ tag: string; n: number }>(
    sql`select j.value as tag, count(*) as n from ${people}, json_each(${people.tags}) j group by j.value order by n desc, j.value asc limit ${limit}`,
  );
  return rows.map((r) => String(r.tag));
}

/* ------------------------------------------------------------------ */
/* Deals                                                               */
/* ------------------------------------------------------------------ */

export async function listDeals(filter: { contactId?: string; companyId?: string } = {}): Promise<DealRow[]> {
  const db = await getDb();
  const rows = await db
    .select({
      id: deals.id,
      name: deals.name,
      companyId: deals.companyId,
      companyName: companies.name,
      companyDomain: companies.domain,
      contactId: deals.contactId,
      contactFirst: people.firstName,
      contactLast: people.lastName,
      contactEmail: people.email,
      amount: deals.amount,
      stage: deals.stage,
      closeDate: deals.closeDate,
      probability: deals.probability,
      position: deals.position,
      owner: deals.owner,
    })
    .from(deals)
    .leftJoin(companies, eq(deals.companyId, companies.id))
    .leftJoin(people, eq(deals.contactId, people.id))
    .where(filter.contactId ? eq(deals.contactId, filter.contactId) : filter.companyId ? eq(deals.companyId, filter.companyId) : undefined)
    .orderBy(asc(deals.position), asc(deals.createdAt));
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    companyId: r.companyId,
    company: r.companyId && r.companyName ? { id: r.companyId, name: r.companyName, domain: r.companyDomain } : null,
    contactId: r.contactId,
    contact: r.contactId && r.contactEmail !== null ? { id: r.contactId, name: fullName({ firstName: r.contactFirst ?? "", lastName: r.contactLast ?? "" }) || (r.contactEmail ?? "") } : null,
    amount: r.amount,
    stage: r.stage as DealStage,
    closeDate: r.closeDate,
    probability: r.probability,
    position: r.position,
    owner: r.owner ?? "",
  }));
}
