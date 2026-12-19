"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { notes, PERSON_STAGES, people } from "@/db/schema";
import { logActivity } from "@/server/activity";
import { requireUser } from "@/server/auth";
import {
  DIRECT_TAG_PREFIX,
  cleanTag,
  createDraftCampaign,
  createPerson,
  deletePeople,
  importPeople,
  tagPeople,
  updatePerson,
  type ImportResult,
} from "@/server/crm/people";
import { searchPeople } from "@/server/crm/queries";
import { fullName } from "@/components/app-pages/crm/model";

/* People Server Actions (SITE_SPEC 7.2). Every action returns { ok: true, ... } or { error }. */

type Fail = { error: string };
const FAIL: Fail = { error: "Something went wrong. Try again." };

const id = z.string().min(1).max(64);
const ids = z.array(id).min(1).max(5000);

function invalid(err: z.ZodError): Fail {
  const issue = err.issues[0];
  return { error: issue?.message && !issue.message.startsWith("Invalid") ? issue.message : "Check the values and try again." };
}

async function guard<T>(label: string, fn: () => Promise<T | Fail>): Promise<T | Fail> {
  try {
    return await fn();
  } catch (err) {
    // requireUser() redirects by throwing; let Next handle it.
    if (err && typeof err === "object" && "digest" in err && String((err as { digest: unknown }).digest).startsWith("NEXT_")) throw err;
    console.error(`[crm] ${label}`, err);
    return FAIL;
  }
}

/* ------------------------------------------------------------------ */
/* Inline edits                                                        */
/* ------------------------------------------------------------------ */

const patchSchema = z
  .object({
    firstName: z.string().max(100, "Names are limited to 100 characters."),
    lastName: z.string().max(100, "Names are limited to 100 characters."),
    email: z.string().max(254, "That email is too long."),
    jobTitle: z.string().max(150, "Job titles are limited to 150 characters."),
    stage: z.enum(PERSON_STAGES),
    owner: z.string().max(100),
    companyId: id.nullable(),
    score: z.number().int().min(0).max(5),
    value: z.number().int("Lifetime value must be a whole number.").min(0, "Lifetime value can't be negative.").max(1_000_000_000, "That value is too large."),
    tags: z.array(z.string().max(60, "Tags are limited to 60 characters.")).max(50, "A person can have up to 50 tags."),
    city: z.string().max(100),
    country: z.string().max(60),
    subscribed: z.boolean(),
  })
  .partial()
  .strict();

export async function updatePersonAction(personId: string, patch: unknown): Promise<{ ok: true } | Fail> {
  const user = await requireUser();
  const pid = id.safeParse(personId);
  const parsed = patchSchema.safeParse(patch);
  if (!pid.success) return { error: "Unknown person." };
  if (!parsed.success) return invalid(parsed.error);
  return guard("updatePerson", async () => {
    const res = await updatePerson(pid.data, parsed.data, user.name);
    refresh();
    return res;
  });
}

/* ------------------------------------------------------------------ */
/* Create / delete                                                     */
/* ------------------------------------------------------------------ */

const newPersonSchema = z.object({
  firstName: z.string().trim().min(1, "Add a first name.").max(100),
  lastName: z.string().trim().max(100),
  email: z.string().trim().min(1, "Add an email address.").max(254),
  companyId: id.nullable(),
  jobTitle: z.string().trim().max(150),
  stage: z.enum(PERSON_STAGES),
  owner: z.string().trim().max(100),
  subscribed: z.boolean(),
});

export async function createPersonAction(input: unknown): Promise<{ ok: true; id: string } | Fail> {
  const user = await requireUser();
  const parsed = newPersonSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  return guard("createPerson", async () => {
    const res = await createPerson(parsed.data, user.name);
    if ("ok" in res) refresh();
    return res;
  });
}

export async function deletePeopleAction(personIds: unknown): Promise<{ ok: true; deleted: number } | Fail> {
  const user = await requireUser();
  const parsed = ids.safeParse(personIds);
  if (!parsed.success) return { error: "Select at least one person." };
  return guard("deletePeople", async () => {
    const deleted = await deletePeople(parsed.data, user.name);
    refresh();
    return { ok: true as const, deleted };
  });
}

/* ------------------------------------------------------------------ */
/* Lists (tags) and campaigns                                          */
/* ------------------------------------------------------------------ */

const tagSchema = z.string().trim().min(1, "Name the list.").max(60, "List names are limited to 60 characters.");

export async function tagPeopleAction(personIds: unknown, tag: unknown): Promise<{ ok: true; added: number; tag: string } | Fail> {
  const user = await requireUser();
  const p = ids.safeParse(personIds);
  const t = tagSchema.safeParse(tag);
  if (!p.success) return { error: "Select at least one person." };
  if (!t.success) return invalid(t.error);
  return guard("tagPeople", async () => {
    const clean = cleanTag(t.data);
    const added = await tagPeople(p.data, clean, user.name);
    refresh();
    return { ok: true as const, added, tag: clean };
  });
}

/** Tags the selected people and opens a draft campaign whose audience is that tag. */
export async function sendCampaignToPeopleAction(personIds: unknown, tag: unknown): Promise<{ ok: true; campaignId: string } | Fail> {
  const user = await requireUser();
  const p = ids.safeParse(personIds);
  const t = tagSchema.safeParse(tag);
  if (!p.success) return { error: "Select at least one person." };
  if (!t.success) return invalid(t.error);
  return guard("sendCampaign", async () => {
    const clean = cleanTag(t.data);
    await tagPeople(p.data, clean, user.name);
    const campaignId = await createDraftCampaign(`tag:${clean}`);
    await logActivity({ module: "email", actor: user.name, text: `Started a campaign draft for **${clean}**`, meta: { campaignId } });
    return { ok: true as const, campaignId };
  });
}

/**
 * One-to-one email from the record panel. The Email module's audiences are segments, so the
 * person gets a private tag `Direct-<first 8 chars of id>` and the draft targets `tag:<that tag>`.
 */
export async function emailPersonAction(personId: unknown): Promise<{ ok: true; campaignId: string } | Fail> {
  const user = await requireUser();
  const p = id.safeParse(personId);
  if (!p.success) return { error: "Unknown person." };
  return guard("emailPerson", async () => {
    const db = await getDb();
    const [person] = await db.select({ id: people.id, firstName: people.firstName, lastName: people.lastName, email: people.email }).from(people).where(eq(people.id, p.data)).limit(1);
    if (!person) return { error: "This person no longer exists." };
    const tag = `${DIRECT_TAG_PREFIX}${person.id.replace(/-/g, "").slice(0, 8)}`;
    await tagPeople([person.id], tag, user.name);
    const campaignId = await createDraftCampaign(`tag:${tag}`);
    await logActivity({
      module: "email",
      actor: user.name,
      personId: person.id,
      text: `Started an email to **${fullName(person) || person.email}**`,
      meta: { campaignId },
    });
    return { ok: true as const, campaignId };
  });
}

/* ------------------------------------------------------------------ */
/* Notes                                                               */
/* ------------------------------------------------------------------ */

const noteBody = z.string().trim().min(1, "Write something first.").max(10_000, "Notes are limited to 10,000 characters.");

export async function addNoteAction(personId: unknown, body: unknown): Promise<{ ok: true; id: string } | Fail> {
  const user = await requireUser();
  const p = id.safeParse(personId);
  const b = noteBody.safeParse(body);
  if (!p.success) return { error: "Unknown person." };
  if (!b.success) return invalid(b.error);
  return guard("addNote", async () => {
    const db = await getDb();
    const [person] = await db.select({ id: people.id, firstName: people.firstName, lastName: people.lastName, email: people.email }).from(people).where(eq(people.id, p.data)).limit(1);
    if (!person) return { error: "This person no longer exists." };
    const [row] = await db.insert(notes).values({ personId: person.id, body: b.data, authorName: user.name }).returning({ id: notes.id });
    await logActivity({ module: "crm", actor: user.name, personId: person.id, text: `Added a note to **${fullName(person) || person.email}**`, meta: { kind: "note", noteId: row.id } });
    refresh();
    return { ok: true as const, id: row.id };
  });
}

export async function updateNoteAction(noteId: unknown, body: unknown): Promise<{ ok: true } | Fail> {
  await requireUser();
  const n = id.safeParse(noteId);
  const b = noteBody.safeParse(body);
  if (!n.success) return { error: "Unknown note." };
  if (!b.success) return invalid(b.error);
  return guard("updateNote", async () => {
    const db = await getDb();
    const res = await db.update(notes).set({ body: b.data }).where(eq(notes.id, n.data)).returning({ id: notes.id });
    if (!res.length) return { error: "This note no longer exists." };
    refresh();
    return { ok: true as const };
  });
}

export async function deleteNoteAction(noteId: unknown): Promise<{ ok: true } | Fail> {
  await requireUser();
  const n = id.safeParse(noteId);
  if (!n.success) return { error: "Unknown note." };
  return guard("deleteNote", async () => {
    const db = await getDb();
    await db.delete(notes).where(and(eq(notes.id, n.data)));
    refresh();
    return { ok: true as const };
  });
}

/* ------------------------------------------------------------------ */
/* CSV import                                                          */
/* ------------------------------------------------------------------ */

const cell = z.string().max(2000).optional();
const importRowSchema = z
  .object({
    firstName: cell,
    lastName: cell,
    fullName: cell,
    email: cell,
    company: cell,
    jobTitle: cell,
    stage: cell,
    value: cell,
    score: cell,
    owner: cell,
    city: cell,
    country: cell,
    tags: cell,
    subscribed: cell,
  })
  .strict();
const importChunk = z.array(importRowSchema).min(1).max(1000);

/** Upserts one chunk of mapped CSV rows (the client sends at most 1,000 rows per call). */
export async function importChunkAction(rows: unknown): Promise<{ ok: true; result: ImportResult } | Fail> {
  await requireUser();
  const parsed = importChunk.safeParse(rows);
  if (!parsed.success) return { error: "The file has rows MRKT can't read." };
  return guard("importChunk", async () => ({ ok: true as const, result: await importPeople(parsed.data) }));
}

/** Logs the finished import on the timeline and refreshes the table. */
export async function finishImportAction(totals: unknown): Promise<{ ok: true } | Fail> {
  const user = await requireUser();
  const parsed = z.object({ created: z.number().int().min(0), updated: z.number().int().min(0), file: z.string().max(200) }).safeParse(totals);
  if (!parsed.success) return { error: "Unknown import." };
  return guard("finishImport", async () => {
    const { created, updated, file } = parsed.data;
    if (created || updated) {
      const n = created + updated;
      await logActivity({
        module: "crm",
        actor: user.name,
        text: `Imported **${n} ${n === 1 ? "person" : "people"}** from ${file || "a CSV file"} (${created} new, ${updated} updated)`,
        meta: { kind: "import", created, updated },
      });
    }
    refresh();
    return { ok: true as const };
  });
}

/* ------------------------------------------------------------------ */
/* Pickers                                                             */
/* ------------------------------------------------------------------ */

export async function searchContactsAction(q: unknown): Promise<{ ok: true; people: Array<{ id: string; name: string; email: string; company: string | null }> } | Fail> {
  await requireUser();
  const parsed = z.string().max(100).safeParse(q ?? "");
  if (!parsed.success) return { error: "Search is too long." };
  return guard("searchContacts", async () => ({ ok: true as const, people: await searchPeople(parsed.data) }));
}
