"use server";

import { asc, eq, inArray, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { companies, DEAL_STAGE_IDS, deals, people } from "@/db/schema";
import { logActivity } from "@/server/activity";
import { requireUser } from "@/server/auth";
import { getSettings } from "@/server/settings";
import { zonedTime } from "@/lib/datetime";
import { formatMoney } from "@/lib/format";
import { dealStageLabel, fullName, type DealStage } from "@/components/app-pages/crm/model";

/* Pipeline Server Actions (SITE_SPEC 7.3). Every action returns { ok: true, ... } or { error }. */

type Fail = { error: string };
const FAIL: Fail = { error: "Something went wrong. Try again." };
const id = z.string().min(1).max(64);
const stage = z.enum(DEAL_STAGE_IDS);
/** "YYYY-MM-DD" from a date input, or null to clear. */
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a valid close date.")
  .nullable();

async function guard<T>(label: string, fn: () => Promise<T | Fail>): Promise<T | Fail> {
  try {
    return await fn();
  } catch (err) {
    if (err && typeof err === "object" && "digest" in err && String((err as { digest: unknown }).digest).startsWith("NEXT_")) throw err;
    console.error(`[pipeline] ${label}`, err);
    return FAIL;
  }
}

function invalid(err: z.ZodError): Fail {
  const issue = err.issues[0];
  return { error: issue?.message && !issue.message.startsWith("Invalid") ? issue.message : "Check the values and try again." };
}

async function toDate(value: string | null | undefined): Promise<Date | null | undefined> {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const [y, m, d] = value.split("-").map(Number);
  const { timezone } = await getSettings();
  return zonedTime(y, m, d, 12, 0, timezone);
}

async function checkRefs(companyId: string | null | undefined, contactId: string | null | undefined): Promise<Fail | null> {
  const db = await getDb();
  if (companyId) {
    const [c] = await db.select({ id: companies.id }).from(companies).where(eq(companies.id, companyId)).limit(1);
    if (!c) return { error: "That company no longer exists." };
  }
  if (contactId) {
    const [p] = await db.select({ id: people.id }).from(people).where(eq(people.id, contactId)).limit(1);
    if (!p) return { error: "That contact no longer exists." };
  }
  return null;
}

/** Position that puts a card at the top of a column. */
async function topPosition(s: DealStage): Promise<number> {
  const db = await getDb();
  const [row] = await db.select({ min: sql<number | null>`min(${deals.position})` }).from(deals).where(eq(deals.stage, s));
  return row?.min === null || row?.min === undefined ? 0 : Number(row.min) - 1;
}

async function logStageMove(deal: { name: string; contactId: string | null }, to: DealStage, actor: string): Promise<void> {
  await logActivity({
    module: "crm",
    actor,
    personId: deal.contactId,
    text: `Deal **${deal.name}** moved to **${dealStageLabel(to)}**`,
    touchLabel: to === "won" ? `Deal won: ${deal.name}` : undefined,
    meta: { kind: "deal_stage", stage: to },
  });
}

/* ------------------------------------------------------------------ */

const dealFields = z.object({
  name: z.string().trim().min(1, "Name the deal.").max(160, "Deal names are limited to 160 characters."),
  stage,
  amount: z.number().int("Amounts are whole dollars.").min(0, "Amounts can't be negative.").max(1_000_000_000, "That amount is too large."),
  closeDate: day,
  companyId: id.nullable(),
  contactId: id.nullable(),
  probability: z.number().int().min(1).max(5),
  owner: z.string().trim().max(100),
});

export async function createDealAction(input: unknown): Promise<{ ok: true; id: string } | Fail> {
  const user = await requireUser();
  const parsed = dealFields.partial({ amount: true, closeDate: true, companyId: true, contactId: true, probability: true, owner: true }).safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const d = parsed.data;
  return guard("createDeal", async () => {
    const bad = await checkRefs(d.companyId, d.contactId);
    if (bad) return bad;
    const db = await getDb();
    const closeDate = (await toDate(d.closeDate)) ?? null;
    const [row] = await db
      .insert(deals)
      .values({
        name: d.name,
        stage: d.stage,
        amount: d.amount ?? 0,
        closeDate,
        companyId: d.companyId ?? null,
        contactId: d.contactId ?? null,
        probability: d.stage === "won" ? 5 : (d.probability ?? 2),
        owner: d.owner || user.name,
        position: await topPosition(d.stage),
      })
      .returning({ id: deals.id });
    await logActivity({
      module: "crm",
      actor: user.name,
      personId: d.contactId ?? null,
      text: `Created deal **${d.name}** in ${dealStageLabel(d.stage)}${d.amount ? ` for ${formatMoney(d.amount)}` : ""}`,
      meta: { kind: "deal_created", dealId: row.id },
    });
    refresh();
    return { ok: true as const, id: row.id };
  });
}

export async function updateDealAction(dealId: unknown, patch: unknown): Promise<{ ok: true } | Fail> {
  const user = await requireUser();
  const i = id.safeParse(dealId);
  const parsed = dealFields.partial().strict().safeParse(patch);
  if (!i.success) return { error: "Unknown deal." };
  if (!parsed.success) return invalid(parsed.error);
  const p = parsed.data;
  return guard("updateDeal", async () => {
    const db = await getDb();
    const [cur] = await db.select().from(deals).where(eq(deals.id, i.data)).limit(1);
    if (!cur) return { error: "This deal no longer exists." };
    const bad = await checkRefs(p.companyId, p.contactId);
    if (bad) return bad;
    const set: Partial<typeof deals.$inferInsert> = {};
    if (p.name !== undefined) set.name = p.name;
    if (p.amount !== undefined) set.amount = p.amount;
    if (p.closeDate !== undefined) set.closeDate = await toDate(p.closeDate);
    if (p.companyId !== undefined) set.companyId = p.companyId;
    if (p.contactId !== undefined) set.contactId = p.contactId;
    if (p.probability !== undefined) set.probability = p.probability;
    if (p.owner !== undefined) set.owner = p.owner || null;
    const moved = p.stage !== undefined && p.stage !== cur.stage;
    if (moved) {
      set.stage = p.stage;
      set.position = await topPosition(p.stage!);
      if (p.stage === "won") set.probability = 5;
    }
    if (!Object.keys(set).length) return { ok: true as const };
    await db.update(deals).set(set).where(eq(deals.id, cur.id));
    if (moved) await logStageMove({ name: set.name ?? cur.name, contactId: set.contactId !== undefined ? set.contactId : cur.contactId }, p.stage!, user.name);
    refresh();
    return { ok: true as const };
  });
}

/** Drag and drop: new column and fractional position (between its neighbours). */
export async function moveDealAction(dealId: unknown, toStage: unknown, position: unknown): Promise<{ ok: true } | Fail> {
  const user = await requireUser();
  const i = id.safeParse(dealId);
  const s = stage.safeParse(toStage);
  const pos = z.number().finite().safeParse(position);
  if (!i.success || !s.success || !pos.success) return { error: "That move isn't valid." };
  return guard("moveDeal", async () => {
    const db = await getDb();
    const [cur] = await db.select().from(deals).where(eq(deals.id, i.data)).limit(1);
    if (!cur) return { error: "This deal no longer exists." };
    const moved = cur.stage !== s.data;
    await db
      .update(deals)
      .set({ stage: s.data, position: pos.data, ...(moved && s.data === "won" ? { probability: 5 } : {}) })
      .where(eq(deals.id, cur.id));
    // Positions are midpoints; renumber the column if two cards ever get too close.
    const col = await db.select({ id: deals.id, position: deals.position }).from(deals).where(eq(deals.stage, s.data)).orderBy(asc(deals.position), asc(deals.createdAt));
    if (col.some((d, k) => k > 0 && Math.abs(d.position - col[k - 1].position) < 1e-6)) {
      for (const [k, d] of col.entries()) await db.update(deals).set({ position: k }).where(eq(deals.id, d.id));
    }
    if (moved) await logStageMove(cur, s.data, user.name);
    refresh();
    return { ok: true as const };
  });
}

/** Column "Sort by": stores the given order as positions 0..n-1. */
export async function reorderDealsAction(toStage: unknown, orderedIds: unknown): Promise<{ ok: true } | Fail> {
  await requireUser();
  const s = stage.safeParse(toStage);
  const list = z.array(id).max(2000).safeParse(orderedIds);
  if (!s.success || !list.success) return { error: "That order isn't valid." };
  return guard("reorderDeals", async () => {
    const db = await getDb();
    for (const [k, dealId] of list.data.entries()) await db.update(deals).set({ position: k }).where(eq(deals.id, dealId));
    refresh();
    return { ok: true as const };
  });
}

export async function setDealsStageAction(dealIds: unknown, toStage: unknown): Promise<{ ok: true; changed: number } | Fail> {
  const user = await requireUser();
  const list = z.array(id).min(1).max(2000).safeParse(dealIds);
  const s = stage.safeParse(toStage);
  if (!list.success || !s.success) return { error: "Select at least one deal." };
  return guard("setDealsStage", async () => {
    const db = await getDb();
    const rows = await db.select().from(deals).where(inArray(deals.id, list.data));
    let pos = await topPosition(s.data);
    let changed = 0;
    for (const d of rows) {
      if (d.stage === s.data) continue;
      await db
        .update(deals)
        .set({ stage: s.data, position: pos--, ...(s.data === "won" ? { probability: 5 } : {}) })
        .where(eq(deals.id, d.id));
      await logStageMove(d, s.data, user.name);
      changed += 1;
    }
    refresh();
    return { ok: true as const, changed };
  });
}

export async function deleteDealsAction(dealIds: unknown): Promise<{ ok: true; deleted: number } | Fail> {
  const user = await requireUser();
  const list = z.array(id).min(1).max(2000).safeParse(dealIds);
  if (!list.success) return { error: "Select at least one deal." };
  return guard("deleteDeals", async () => {
    const db = await getDb();
    const rows = await db.select({ id: deals.id, name: deals.name, contactId: deals.contactId }).from(deals).where(inArray(deals.id, list.data));
    if (!rows.length) return { ok: true as const, deleted: 0 };
    await db.delete(deals).where(
      inArray(
        deals.id,
        rows.map((r) => r.id),
      ),
    );
    await logActivity({
      module: "crm",
      actor: user.name,
      personId: rows.length === 1 ? rows[0].contactId : null,
      text: rows.length === 1 ? `Deleted deal **${rows[0].name}**` : `Deleted **${rows.length} deals**`,
    });
    refresh();
    return { ok: true as const, deleted: rows.length };
  });
}

/* ------------------------------------------------------------------ */
/* From the record panel                                               */
/* ------------------------------------------------------------------ */

/** Makes the person the point of contact of an existing deal, or creates a new deal for them. */
export async function addPersonToDealAction(personId: unknown, dealId: unknown): Promise<{ ok: true; dealId: string; name: string } | Fail> {
  const user = await requireUser();
  const p = id.safeParse(personId);
  const d = id.nullable().safeParse(dealId ?? null);
  if (!p.success || !d.success) return { error: "Unknown person or deal." };
  return guard("addPersonToDeal", async () => {
    const db = await getDb();
    const [person] = await db
      .select({ id: people.id, firstName: people.firstName, lastName: people.lastName, email: people.email, companyId: people.companyId, companyName: companies.name, owner: people.owner })
      .from(people)
      .leftJoin(companies, eq(people.companyId, companies.id))
      .where(eq(people.id, p.data))
      .limit(1);
    if (!person) return { error: "This person no longer exists." };
    const name = fullName(person) || person.email;
    if (d.data) {
      const [deal] = await db.select().from(deals).where(eq(deals.id, d.data)).limit(1);
      if (!deal) return { error: "This deal no longer exists." };
      await db.update(deals).set({ contactId: person.id }).where(eq(deals.id, deal.id));
      await logActivity({ module: "crm", actor: user.name, personId: person.id, text: `Added **${name}** to deal **${deal.name}**`, meta: { kind: "deal_contact", dealId: deal.id } });
      refresh();
      return { ok: true as const, dealId: deal.id, name: deal.name };
    }
    const dealName = `${person.companyName ?? name} · New deal`;
    const [row] = await db
      .insert(deals)
      .values({ name: dealName, stage: "new", companyId: person.companyId, contactId: person.id, owner: person.owner || user.name, probability: 2, position: await topPosition("new") })
      .returning({ id: deals.id });
    await logActivity({ module: "crm", actor: user.name, personId: person.id, text: `Created deal **${dealName}** in New`, meta: { kind: "deal_created", dealId: row.id } });
    refresh();
    return { ok: true as const, dealId: row.id, name: dealName };
  });
}
