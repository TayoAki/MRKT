import "server-only";
import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { after } from "next/server";
import { getDb } from "@/db";
import { activities, campaigns, companies, people } from "@/db/schema";
import { logActivity } from "@/server/activity";
import { enqueue, runDueJobs } from "@/server/jobs/queue";
import { getSettings } from "@/server/settings";
import { formatMoney } from "@/lib/format";
import { STAGES, STAGE_ORDER, fullName, type PersonPatch, type Stage } from "@/components/app-pages/crm/model";

/**
 * CRM write logic shared by the people Server Actions (inline edits, bulk actions, import).
 * Every function takes the acting user's display name for the timeline.
 */

export const EMAIL_RE = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;

export type Change = { field: string; from: string; to: string };
type Result = { ok: true } | { error: string };

/** Tags MRKT adds for one-to-one emails; they never start automations. */
export const DIRECT_TAG_PREFIX = "Direct-";

/** Runs due jobs right after the response is sent (automation triggers, sends). */
export function kickJobs(): void {
  after(() => runDueJobs().catch((err) => console.error("[crm] runDueJobs", err)));
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function cleanTag(tag: string): string {
  return tag.replace(/\s+/g, " ").trim().slice(0, 60);
}

async function emailTaken(email: string, exceptId?: string): Promise<boolean> {
  const db = await getDb();
  const [row] = await db
    .select({ id: people.id })
    .from(people)
    .where(and(sql`lower(${people.email}) = ${email}`, exceptId ? ne(people.id, exceptId) : undefined))
    .limit(1);
  return !!row;
}

const isUniqueError = (err: unknown) => /UNIQUE constraint failed/i.test(String((err as Error)?.message ?? err));

/* ------------------------------------------------------------------ */
/* Timeline                                                            */
/* ------------------------------------------------------------------ */

/**
 * Records field edits as one Twenty-style "updated N fields" entry. Edits by the same person
 * within 15 minutes merge into the previous entry instead of adding a new one.
 */
export async function logFieldEdits(personId: string, name: string, actor: string, changes: Change[]): Promise<void> {
  if (!changes.length) return;
  const db = await getDb();
  const [last] = await db.select().from(activities).where(eq(activities.personId, personId)).orderBy(desc(activities.createdAt)).limit(1);
  const meta = (last?.meta ?? {}) as { kind?: string; changes?: Change[] };
  const text = (list: Change[]) => (list.length === 1 ? `Updated **${list[0].field}** on **${name}**` : `Updated **${list.length} fields** on **${name}**`);
  if (last && meta.kind === "edit" && last.actor === actor && Date.now() - last.createdAt.getTime() < 15 * 60_000) {
    const merged = [...(meta.changes ?? [])];
    for (const c of changes) {
      const i = merged.findIndex((x) => x.field === c.field);
      if (i >= 0) merged[i] = { field: c.field, from: merged[i].from, to: c.to };
      else merged.push(c);
    }
    const kept = merged.filter((c) => c.from !== c.to);
    if (!kept.length) await db.delete(activities).where(eq(activities.id, last.id));
    else await db.update(activities).set({ text: text(kept), meta: { kind: "edit", changes: kept }, createdAt: new Date() }).where(eq(activities.id, last.id));
    return;
  }
  await logActivity({ module: "crm", actor, personId, text: text(changes), meta: { kind: "edit", changes } });
}

/* ------------------------------------------------------------------ */
/* Update one person                                                   */
/* ------------------------------------------------------------------ */

const dash = (v: string | null | undefined) => (v && v.trim() ? v : "—");

/** Applies a validated patch, logs the timeline and enqueues automation triggers. */
export async function updatePerson(id: string, patch: PersonPatch, actor: string): Promise<Result> {
  const db = await getDb();
  const [cur] = await db.select().from(people).where(eq(people.id, id)).limit(1);
  if (!cur) return { error: "This person no longer exists." };

  const set: Partial<typeof people.$inferInsert> = {};
  const changes: Change[] = [];
  const name = fullName(cur) || cur.email;

  if (patch.firstName !== undefined || patch.lastName !== undefined) {
    const first = (patch.firstName ?? cur.firstName).trim();
    const last = (patch.lastName ?? cur.lastName).trim();
    if (first !== cur.firstName || last !== cur.lastName) {
      set.firstName = first;
      set.lastName = last;
      changes.push({ field: "Name", from: dash(fullName(cur)), to: dash(fullName({ firstName: first, lastName: last })) });
    }
  }
  if (patch.email !== undefined) {
    const email = normalizeEmail(patch.email);
    if (!EMAIL_RE.test(email)) return { error: "Enter a valid email address." };
    if (email !== cur.email.toLowerCase()) {
      if (await emailTaken(email, id)) return { error: `Another person already uses ${email}.` };
      set.email = email;
      changes.push({ field: "Email", from: cur.email, to: email });
    }
  }
  if (patch.companyId !== undefined && patch.companyId !== cur.companyId) {
    let toName = "—";
    if (patch.companyId) {
      const [co] = await db.select({ name: companies.name }).from(companies).where(eq(companies.id, patch.companyId)).limit(1);
      if (!co) return { error: "That company no longer exists." };
      toName = co.name;
    }
    let fromName = "—";
    if (cur.companyId) {
      const [co] = await db.select({ name: companies.name }).from(companies).where(eq(companies.id, cur.companyId)).limit(1);
      fromName = co?.name ?? "—";
    }
    set.companyId = patch.companyId;
    changes.push({ field: "Company", from: fromName, to: toName });
  }
  if (patch.jobTitle !== undefined && patch.jobTitle.trim() !== (cur.jobTitle ?? "")) {
    set.jobTitle = patch.jobTitle.trim() || null;
    changes.push({ field: "Job title", from: dash(cur.jobTitle), to: dash(patch.jobTitle.trim()) });
  }
  if (patch.owner !== undefined && patch.owner.trim() !== (cur.owner ?? "")) {
    set.owner = patch.owner.trim() || null;
    changes.push({ field: "Owner", from: dash(cur.owner), to: dash(patch.owner.trim()) });
  }
  if (patch.score !== undefined && patch.score !== cur.score) {
    set.score = patch.score;
    changes.push({ field: "Score", from: `${cur.score} of 5`, to: `${patch.score} of 5` });
  }
  if (patch.value !== undefined && patch.value !== cur.value) {
    set.value = patch.value;
    changes.push({ field: "Lifetime value", from: cur.value ? formatMoney(cur.value) : "—", to: patch.value ? formatMoney(patch.value) : "—" });
  }
  if (patch.city !== undefined && patch.city.trim() !== (cur.city ?? "")) {
    set.city = patch.city.trim() || null;
    changes.push({ field: "City", from: dash(cur.city), to: dash(patch.city.trim()) });
  }
  if (patch.country !== undefined && patch.country.trim() !== (cur.country ?? "")) {
    set.country = patch.country.trim() || null;
    changes.push({ field: "Country", from: dash(cur.country), to: dash(patch.country.trim()) });
  }
  let addedTags: string[] = [];
  if (patch.tags !== undefined) {
    const next = [...new Set(patch.tags.map(cleanTag).filter(Boolean))].slice(0, 50);
    const before = cur.tags ?? [];
    if (next.join("\u0000") !== before.join("\u0000")) {
      set.tags = next;
      addedTags = next.filter((t) => !before.includes(t));
      changes.push({ field: "Tags", from: before.length ? before.join(", ") : "—", to: next.length ? next.join(", ") : "—" });
    }
  }
  let subscribedNow = false;
  if (patch.subscribed !== undefined && patch.subscribed !== cur.subscribed) {
    set.subscribed = patch.subscribed;
    if (patch.subscribed) {
      set.subscribedAt = new Date();
      set.unsubscribedAt = null;
      subscribedNow = true;
    } else set.unsubscribedAt = new Date();
    changes.push({ field: "Newsletter", from: cur.subscribed ? "Subscribed" : "Not subscribed", to: patch.subscribed ? "Subscribed" : "Not subscribed" });
  }
  const stageChanged = patch.stage !== undefined && patch.stage !== cur.stage;
  if (stageChanged) set.stage = patch.stage;

  if (!changes.length && !stageChanged) return { ok: true };

  try {
    await db.update(people).set(set).where(eq(people.id, id));
  } catch (err) {
    if (isUniqueError(err)) return { error: `Another person already uses ${set.email}.` };
    throw err;
  }

  const newName = set.firstName !== undefined ? fullName({ firstName: set.firstName ?? "", lastName: set.lastName ?? "" }) || cur.email : name;
  await logFieldEdits(id, newName, actor, changes);

  let jobs = false;
  if (stageChanged && patch.stage) {
    await logActivity({
      module: "crm",
      actor,
      personId: id,
      text: `Moved **${newName}** to **${STAGES[patch.stage].label}**`,
      meta: { kind: "stage", from: cur.stage, to: patch.stage },
    });
    await enqueue("automation.trigger", { trigger: { type: "stage_changed", stage: patch.stage }, personId: id });
    jobs = true;
  }
  for (const tag of addedTags) {
    if (tag.startsWith(DIRECT_TAG_PREFIX)) continue;
    await enqueue("automation.trigger", { trigger: { type: "tag_added", tag }, personId: id });
    jobs = true;
  }
  if (subscribedNow) {
    await enqueue("automation.trigger", { trigger: { type: "subscribed" }, personId: id });
    jobs = true;
  }
  if (jobs) kickJobs();
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Create, delete, tag                                                 */
/* ------------------------------------------------------------------ */

export type NewPerson = {
  firstName: string;
  lastName: string;
  email: string;
  companyId: string | null;
  jobTitle: string;
  stage: Stage;
  owner: string;
  subscribed: boolean;
};

export async function createPerson(input: NewPerson, actor: string): Promise<{ ok: true; id: string } | { error: string }> {
  const db = await getDb();
  const email = normalizeEmail(input.email);
  if (!EMAIL_RE.test(email)) return { error: "Enter a valid email address." };
  if (await emailTaken(email)) return { error: `A person with ${email} already exists.` };
  if (input.companyId) {
    const [co] = await db.select({ id: companies.id }).from(companies).where(eq(companies.id, input.companyId)).limit(1);
    if (!co) return { error: "That company no longer exists." };
  }
  const now = new Date();
  let id: string;
  try {
    const [row] = await db
      .insert(people)
      .values({
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        email,
        companyId: input.companyId,
        jobTitle: input.jobTitle.trim() || null,
        stage: input.stage,
        owner: input.owner.trim() || null,
        score: 2,
        subscribed: input.subscribed,
        subscribedAt: input.subscribed ? now : null,
        source: "dashboard",
        createdAt: now,
      })
      .returning({ id: people.id });
    id = row.id;
  } catch (err) {
    if (isUniqueError(err)) return { error: `A person with ${email} already exists.` };
    throw err;
  }
  const name = fullName(input) || email;
  await logActivity({ module: "crm", actor, personId: id, text: `Added **${name}** to the CRM`, touchLabel: `Added by ${actor}`, at: now });
  if (input.subscribed) {
    await enqueue("automation.trigger", { trigger: { type: "subscribed" }, personId: id });
    kickJobs();
  }
  return { ok: true, id };
}

export async function deletePeople(ids: string[], actor: string): Promise<number> {
  const db = await getDb();
  const rows = await db.select({ id: people.id, firstName: people.firstName, lastName: people.lastName, email: people.email }).from(people).where(inArray(people.id, ids));
  if (!rows.length) return 0;
  for (let i = 0; i < rows.length; i += 500) {
    await db.delete(people).where(inArray(people.id, rows.slice(i, i + 500).map((r) => r.id)));
  }
  await logActivity({
    module: "crm",
    actor,
    text: rows.length === 1 ? `Deleted **${fullName(rows[0]) || rows[0].email}** from the CRM` : `Deleted **${rows.length} people** from the CRM`,
  });
  return rows.length;
}

/** Adds one tag to many people; returns how many gained it. Starts "tag added" automations. */
export async function tagPeople(ids: string[], rawTag: string, actor: string): Promise<number> {
  const tag = cleanTag(rawTag);
  if (!tag) return 0;
  const db = await getDb();
  const rows = await db.select({ id: people.id, firstName: people.firstName, lastName: people.lastName, email: people.email, tags: people.tags }).from(people).where(inArray(people.id, ids));
  let added = 0;
  for (const r of rows) {
    const tags = r.tags ?? [];
    if (tags.includes(tag)) continue;
    const next = [...tags, tag];
    await db.update(people).set({ tags: next }).where(eq(people.id, r.id));
    await logFieldEdits(r.id, fullName(r) || r.email, actor, [{ field: "Tags", from: tags.length ? tags.join(", ") : "—", to: next.join(", ") }]);
    if (!tag.startsWith(DIRECT_TAG_PREFIX)) await enqueue("automation.trigger", { trigger: { type: "tag_added", tag }, personId: r.id });
    added += 1;
  }
  if (added && !tag.startsWith(DIRECT_TAG_PREFIX)) kickJobs();
  return added;
}

/* ------------------------------------------------------------------ */
/* Campaign drafts                                                     */
/* ------------------------------------------------------------------ */

/**
 * Creates a draft email campaign for the compose screen. `audience` uses the Email module's
 * format: all | customers | engaged | leads | stage:<stage> | tag:<tag>.
 */
export async function createDraftCampaign(audience: string, subject = ""): Promise<string> {
  const db = await getDb();
  const settings = await getSettings();
  const [row] = await db
    .insert(campaigns)
    .values({
      subject,
      previewText: "",
      fromName: settings.fromName,
      fromEmail: settings.fromEmail,
      bodyHtml: "<p>Hi {{first_name}},</p>\n<p></p>",
      audience,
      status: "draft",
    })
    .returning({ id: campaigns.id });
  return row.id;
}

/* ------------------------------------------------------------------ */
/* CSV import                                                          */
/* ------------------------------------------------------------------ */

export type ImportRow = Partial<{
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  company: string;
  jobTitle: string;
  stage: string;
  value: string;
  score: string;
  owner: string;
  city: string;
  country: string;
  tags: string;
  subscribed: string;
}>;

export type ImportResult = { created: number; updated: number; skipped: number; skippedReasons: string[] };

function parseStage(v: string | undefined): Stage | undefined {
  if (!v) return undefined;
  const s = v.trim().toLowerCase();
  return STAGE_ORDER.find((k) => k === s || STAGES[k].label.toLowerCase() === s);
}
function parseBool(v: string | undefined): boolean | undefined {
  if (v === undefined || v.trim() === "") return undefined;
  return /^(1|y|yes|true|subscribed|opted in|on)$/i.test(v.trim());
}
function parseIntSafe(v: string | undefined, max: number): number | undefined {
  if (v === undefined || v.trim() === "") return undefined;
  const n = Math.round(Number(v.replace(/[^0-9.-]/g, "")));
  return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : undefined;
}
const nonEmpty = (v: string | undefined) => (v !== undefined && v.trim() !== "" ? v.trim() : undefined);

/** Upserts people by email. Existing people only get the columns that have a value in the file. */
export async function importPeople(rows: ImportRow[]): Promise<ImportResult> {
  const db = await getDb();
  const result: ImportResult = { created: 0, updated: 0, skipped: 0, skippedReasons: [] };
  const skip = (reason: string) => {
    result.skipped += 1;
    if (result.skippedReasons.length < 5) result.skippedReasons.push(reason);
  };

  // Validate + dedupe within the chunk (the last occurrence of an email wins).
  const byEmail = new Map<string, ImportRow>();
  rows.forEach((r, i) => {
    const email = normalizeEmail(r.email ?? "");
    if (!email) return skip(`Row ${i + 1}: no email`);
    if (!EMAIL_RE.test(email)) return skip(`Row ${i + 1}: "${email.slice(0, 60)}" is not an email`);
    if (byEmail.has(email)) skip(`Row ${i + 1}: duplicate of ${email}`);
    byEmail.set(email, r);
  });
  if (!byEmail.size) return result;

  const emails = [...byEmail.keys()];
  const existing = new Map<string, typeof people.$inferSelect>();
  for (let i = 0; i < emails.length; i += 400) {
    const found = await db.select().from(people).where(inArray(sql`lower(${people.email})`, emails.slice(i, i + 400)));
    for (const p of found) existing.set(p.email.toLowerCase(), p);
  }

  const companyIds = new Map<string, string>();
  for (const c of await db.select({ id: companies.id, name: companies.name }).from(companies)) companyIds.set(c.name.trim().toLowerCase(), c.id);
  const companyFor = async (name: string | undefined): Promise<string | undefined> => {
    const n = nonEmpty(name)?.slice(0, 120);
    if (!n) return undefined;
    const key = n.toLowerCase();
    const hit = companyIds.get(key);
    if (hit) return hit;
    const [row] = await db.insert(companies).values({ name: n }).returning({ id: companies.id });
    companyIds.set(key, row.id);
    return row.id;
  };

  const now = new Date();
  const inserts: Array<typeof people.$inferInsert> = [];
  for (const [email, r] of byEmail) {
    let first = nonEmpty(r.firstName);
    let last = nonEmpty(r.lastName);
    const full = nonEmpty(r.fullName);
    if (full && !first && !last) {
      const [f, ...rest] = full.split(/\s+/);
      first = f;
      last = rest.join(" ") || undefined;
    }
    const fields: Partial<typeof people.$inferInsert> = {};
    if (first !== undefined) fields.firstName = first.slice(0, 100);
    if (last !== undefined) fields.lastName = last.slice(0, 100);
    const companyId = await companyFor(r.company);
    if (companyId) fields.companyId = companyId;
    if (nonEmpty(r.jobTitle)) fields.jobTitle = nonEmpty(r.jobTitle)!.slice(0, 150);
    const stage = parseStage(r.stage);
    if (stage) fields.stage = stage;
    const value = parseIntSafe(r.value, 1_000_000_000);
    if (value !== undefined) fields.value = value;
    const score = parseIntSafe(r.score, 5);
    if (score !== undefined) fields.score = score;
    if (nonEmpty(r.owner)) fields.owner = nonEmpty(r.owner)!.slice(0, 100);
    if (nonEmpty(r.city)) fields.city = nonEmpty(r.city)!.slice(0, 100);
    if (nonEmpty(r.country)) fields.country = nonEmpty(r.country)!.slice(0, 60);
    const tags = (r.tags ?? "")
      .split(/[;,|]/)
      .map(cleanTag)
      .filter(Boolean);
    const subscribed = parseBool(r.subscribed);

    const prev = existing.get(email);
    if (prev) {
      if (tags.length) fields.tags = [...new Set([...(prev.tags ?? []), ...tags])].slice(0, 50);
      if (subscribed !== undefined && subscribed !== prev.subscribed) {
        fields.subscribed = subscribed;
        if (subscribed) fields.subscribedAt = now;
        else fields.unsubscribedAt = now;
      }
      if (Object.keys(fields).length) {
        await db.update(people).set(fields).where(eq(people.id, prev.id));
        result.updated += 1;
      } else skip(`${email}: nothing to update`);
      continue;
    }
    inserts.push({
      ...fields,
      email,
      tags: tags.slice(0, 50),
      subscribed: subscribed ?? false,
      subscribedAt: subscribed ? now : null,
      source: "import",
      lastTouchModule: "crm",
      lastTouchLabel: "Imported from CSV",
      lastTouchAt: now,
      createdAt: now,
    });
  }
  for (let i = 0; i < inserts.length; i += 100) {
    await db.insert(people).values(inserts.slice(i, i + 100));
  }
  result.created = inserts.length;
  return result;
}
