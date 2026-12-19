import "server-only";
import { and, eq, gte, isNotNull, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { companies, emailSends, people, PERSON_STAGES, type PersonStage } from "@/db/schema";

/**
 * Campaign audiences. Every audience is a slice of *subscribed* people:
 *   all | customers | engaged (opened any email in 90 days) | leads | stage:<stage> | tag:<tag>
 *
 * Exception: `tag:Direct-<id>` is a one-to-one email (the CRM record's "Email" button tags the
 * person with a private Direct- tag). It reaches the tagged person even if they never subscribed,
 * but never anyone who unsubscribed or whose email bounced.
 */

export const ENGAGED_DAYS = 90;
export const DIRECT_TAG_PREFIX = "Direct-";

export const STAGE_LABELS: Record<PersonStage, string> = {
  lead: "Lead",
  subscriber: "Subscriber",
  mql: "MQL",
  opportunity: "Opportunity",
  customer: "Customer",
  churned: "Churned",
};

export type AudienceOption = {
  id: string;
  label: string;
  description: string;
  group: "lists" | "stages" | "tags";
  count: number;
};

export type ParsedAudience =
  | { kind: "all" | "customers" | "engaged" | "leads" }
  | { kind: "stage"; stage: PersonStage }
  | { kind: "tag"; tag: string }
  | { kind: "direct"; tag: string };

export function parseAudience(id: string): ParsedAudience | null {
  if (id === "all" || id === "customers" || id === "engaged" || id === "leads") return { kind: id };
  if (id.startsWith("stage:")) {
    const stage = id.slice(6) as PersonStage;
    return PERSON_STAGES.includes(stage) ? { kind: "stage", stage } : null;
  }
  if (id.startsWith("tag:")) {
    const tag = id.slice(4).trim();
    if (!tag || tag.length > 80) return null;
    return tag.startsWith(DIRECT_TAG_PREFIX) ? { kind: "direct", tag } : { kind: "tag", tag };
  }
  return null;
}

export function isDirectAudience(id: string): boolean {
  return parseAudience(id)?.kind === "direct";
}

/** Human label for an audience id ("All subscribers", "Stage: MQL", "Tag: Newsletter", "Direct email"). */
export function audienceLabel(id: string): string {
  const a = parseAudience(id);
  if (!a) return "Unknown audience";
  switch (a.kind) {
    case "all":
      return "All subscribers";
    case "customers":
      return "Customers";
    case "engaged":
      return "Engaged readers";
    case "leads":
      return "Leads";
    case "stage":
      return `Stage: ${STAGE_LABELS[a.stage]}`;
    case "tag":
      return `Tag: ${a.tag}`;
    case "direct":
      return "Direct email";
  }
}

type Candidate = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  stage: PersonStage;
  tags: string[];
  city: string | null;
  company: string | null;
};

const candidateCols = {
  id: people.id,
  email: people.email,
  firstName: people.firstName,
  lastName: people.lastName,
  stage: people.stage,
  tags: people.tags,
  city: people.city,
  company: companies.name,
};

async function engagedIds(): Promise<Set<string>> {
  const db = await getDb();
  const since = new Date(Date.now() - ENGAGED_DAYS * 86_400_000);
  const rows = await db
    .selectDistinct({ personId: emailSends.personId })
    .from(emailSends)
    .where(and(isNotNull(emailSends.personId), gte(emailSends.openedAt, since)));
  return new Set(rows.map((r) => r.personId!).filter(Boolean));
}

async function subscribedPeople(): Promise<Candidate[]> {
  const db = await getDb();
  const rows = await db.select(candidateCols).from(people).leftJoin(companies, eq(companies.id, people.companyId)).where(eq(people.subscribed, true));
  return rows.map((r) => ({ ...r, tags: Array.isArray(r.tags) ? r.tags : [] }));
}

/** People with a Direct- tag who haven't unsubscribed and never bounced. */
async function directPeople(tag: string): Promise<Candidate[]> {
  const db = await getDb();
  const rows = await db
    .select(candidateCols)
    .from(people)
    .leftJoin(companies, eq(companies.id, people.companyId))
    .where(
      and(
        isNull(people.unsubscribedAt),
        sql`exists (select 1 from json_each(${people.tags}) where lower(json_each.value) = ${tag.toLowerCase()})`,
        sql`not exists (select 1 from ${emailSends} where ${emailSends.personId} = ${people.id} and ${emailSends.status} = 'bounced')`,
      ),
    );
  return rows.map((r) => ({ ...r, tags: Array.isArray(r.tags) ? r.tags : [] }));
}

function matcher(a: Exclude<ParsedAudience, { kind: "direct" }>, engaged: Set<string>): (p: Candidate) => boolean {
  switch (a.kind) {
    case "all":
      return () => true;
    case "customers":
      return (p) => p.stage === "customer";
    case "leads":
      return (p) => p.stage === "lead";
    case "engaged":
      return (p) => engaged.has(p.id);
    case "stage":
      return (p) => p.stage === a.stage;
    case "tag": {
      const t = a.tag.toLowerCase();
      return (p) => p.tags.some((x) => x.toLowerCase() === t);
    }
  }
}

function uniqueByEmail(list: Candidate[]): Candidate[] {
  const seen = new Set<string>();
  return list.filter((p) => {
    const key = p.email.trim().toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** People an audience reaches, one per email address (first wins). */
export async function resolveAudience(id: string): Promise<Candidate[]> {
  const a = parseAudience(id);
  if (!a) return [];
  if (a.kind === "direct") return uniqueByEmail(await directPeople(a.tag));
  const [all, engaged] = await Promise.all([subscribedPeople(), a.kind === "engaged" ? engagedIds() : Promise.resolve(new Set<string>())]);
  return uniqueByEmail(all.filter(matcher(a, engaged)));
}

export async function audienceCount(id: string): Promise<number> {
  return (await resolveAudience(id)).length;
}

/** "Maya Chen · direct email" for a Direct- audience (null when nobody has the tag any more). */
export async function directLabel(id: string): Promise<{ label: string; email: string } | null> {
  const a = parseAudience(id);
  if (a?.kind !== "direct") return null;
  const db = await getDb();
  const [p] = await db
    .select({ firstName: people.firstName, lastName: people.lastName, email: people.email })
    .from(people)
    .where(sql`exists (select 1 from json_each(${people.tags}) where lower(json_each.value) = ${a.tag.toLowerCase()})`)
    .limit(1);
  if (!p) return null;
  return { label: `${`${p.firstName} ${p.lastName}`.trim() || p.email} · direct email`, email: p.email };
}

/**
 * Every audience the composer offers, with live counts: lists, then stages, then tags.
 * Direct- tags are private and only listed when `current` is one.
 */
export async function audienceOptions(newsletterName: string, current?: string): Promise<AudienceOption[]> {
  const [all, engaged] = await Promise.all([subscribedPeople(), engagedIds()]);
  const unique = uniqueByEmail(all);
  const count = (a: Exclude<ParsedAudience, { kind: "direct" }>) => unique.filter(matcher(a, engaged)).length;

  const out: AudienceOption[] = [];
  if (current && isDirectAudience(current)) {
    const direct = await directLabel(current);
    const n = await audienceCount(current);
    out.push({
      id: current,
      label: direct?.label ?? "Direct email",
      description: direct ? (n ? `One-to-one email to ${direct.email}` : `${direct.email} unsubscribed or bounced`) : "Nobody has this tag any more",
      group: "lists",
      count: n,
    });
  }
  out.push(
    { id: "all", label: "All subscribers", description: `Everyone subscribed to ${newsletterName}`, group: "lists", count: unique.length },
    { id: "customers", label: "Customers", description: "Subscribers at the Customer stage in CRM", group: "lists", count: count({ kind: "customers" }) },
    { id: "engaged", label: "Engaged readers", description: `Opened an email in the last ${ENGAGED_DAYS} days`, group: "lists", count: count({ kind: "engaged" }) },
    { id: "leads", label: "Leads", description: "Subscribers at the Lead stage in CRM", group: "lists", count: count({ kind: "leads" }) },
  );
  for (const stage of PERSON_STAGES) {
    if (stage === "customer" || stage === "lead") continue;
    out.push({ id: `stage:${stage}`, label: `Stage: ${STAGE_LABELS[stage]}`, description: `Subscribers at the ${STAGE_LABELS[stage]} stage`, group: "stages", count: count({ kind: "stage", stage }) });
  }
  for (const tag of await allTags()) {
    out.push({ id: `tag:${tag}`, label: `Tag: ${tag}`, description: `Subscribers tagged ${tag}`, group: "tags", count: count({ kind: "tag", tag }) });
  }
  return out;
}

/** Every tag in CRM (case-insensitive unique, sorted), without private Direct- tags. */
export async function allTags(): Promise<string[]> {
  const db = await getDb();
  const rows = await db.select({ tags: people.tags }).from(people);
  const tags = new Map<string, string>();
  for (const r of rows) {
    for (const t of Array.isArray(r.tags) ? r.tags : []) {
      if (t && !t.startsWith(DIRECT_TAG_PREFIX) && !tags.has(t.toLowerCase())) tags.set(t.toLowerCase(), t);
    }
  }
  return [...tags.values()].sort((a, b) => a.localeCompare(b));
}
