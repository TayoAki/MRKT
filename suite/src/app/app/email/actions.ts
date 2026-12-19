"use server";

import { and, eq, inArray } from "drizzle-orm";
import { refresh, revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { campaigns, companies, outbox, people } from "@/db/schema";
import { zonedTime } from "@/lib/datetime";
import { logActivity } from "@/server/activity";
import { generateText, toOptions } from "@/server/ai";
import { requireUser } from "@/server/auth";
import { audienceCount, isDirectAudience, parseAudience } from "@/server/email/audiences";
import { htmlToText, renderEmail } from "@/server/email/render";
import { getSampleContact } from "@/server/email/queries";
import { renderSettings, sendTestEmail } from "@/server/email/send";
import { cancelJobs, enqueue, runDueJobs } from "@/server/jobs/queue";
import { appUrl, getSettings } from "@/server/settings";
import { dateTimeLabel } from "@/lib/datetime";

type Fail = { error: string };

const idSchema = z.string().uuid();

function fail(err: unknown, fallback: string): Fail {
  console.error("[email actions]", err);
  return { error: fallback };
}

function kickJobs() {
  after(() => runDueJobs().catch((err) => console.error("[email] runDueJobs", err)));
}

const STARTER_BODY = `<p>Hi <span data-merge="first_name" contenteditable="false">{{first_name}}</span>,</p><p><br></p>`;

/** Parses "Name <email>" or a bare address. */
function parseFrom(input: string): { name: string; email: string } | null {
  const s = input.trim();
  const m = /^(.*?)\s*<([^<>\s]+@[^<>\s]+\.[^<>\s]+)>$/.exec(s);
  if (m) return { name: m[1].replace(/^"|"$/g, "").trim(), email: m[2].toLowerCase() };
  if (/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(s)) return { name: "", email: s.toLowerCase() };
  return null;
}

async function loadCampaign(id: unknown) {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return null;
  const db = await getDb();
  const [c] = await db.select().from(campaigns).where(eq(campaigns.id, parsed.data)).limit(1);
  return c ?? null;
}

/* ------------------------------------------------------------------ */
/* Drafts                                                              */
/* ------------------------------------------------------------------ */

/** Creates an empty draft for the composer. Untouched empty drafts from earlier visits are cleaned up. */
export async function createDraftAction(): Promise<{ ok: true; id: string } | Fail> {
  await requireUser();
  try {
    const db = await getDb();
    const settings = await getSettings();
    const stale = await db
      .select({ id: campaigns.id, createdAt: campaigns.createdAt, updatedAt: campaigns.updatedAt })
      .from(campaigns)
      .where(and(eq(campaigns.status, "draft"), eq(campaigns.subject, ""), eq(campaigns.bodyHtml, STARTER_BODY), eq(campaigns.previewText, "")));
    const untouched = stale.filter((c) => c.updatedAt.getTime() - c.createdAt.getTime() < 2000).map((c) => c.id);
    if (untouched.length) await db.delete(campaigns).where(inArray(campaigns.id, untouched));
    const [row] = await db
      .insert(campaigns)
      .values({
        subject: "",
        previewText: "",
        fromName: settings.fromName,
        fromEmail: settings.fromEmail,
        bodyHtml: STARTER_BODY,
        audience: "all",
        status: "draft",
        publishTo: "email",
      })
      .returning({ id: campaigns.id });
    revalidatePath("/app/email");
    return { ok: true, id: row.id };
  } catch (err) {
    return fail(err, "Couldn't create a draft. Try again.");
  }
}

const draftPatch = z
  .object({
    subject: z.string().max(200),
    previewText: z.string().max(300),
    from: z.string().max(200),
    audience: z.string().max(100),
    bodyHtml: z.string().max(500_000),
    publishTo: z.enum(["both", "email", "web"]),
  })
  .partial();

/** Autosave from the composer. Doesn't re-render the page (the composer owns its state). */
export async function saveDraftAction(id: unknown, patch: unknown): Promise<{ ok: true; savedAt: number } | Fail> {
  await requireUser();
  const parsed = draftPatch.safeParse(patch);
  if (!parsed.success) return { error: "Some fields are too long to save." };
  const c = await loadCampaign(id);
  if (!c) return { error: "This campaign no longer exists." };
  if (c.status !== "draft") return { error: "Only drafts can be edited. Duplicate this campaign to change it." };
  const p = parsed.data;
  const set: Partial<typeof campaigns.$inferInsert> = {};
  if (p.subject !== undefined) set.subject = p.subject;
  if (p.previewText !== undefined) set.previewText = p.previewText;
  if (p.bodyHtml !== undefined) set.bodyHtml = p.bodyHtml;
  if (p.publishTo !== undefined) set.publishTo = p.publishTo;
  if (p.audience !== undefined) {
    if (!parseAudience(p.audience)) return { error: "That audience doesn't exist." };
    set.audience = p.audience;
  }
  if (p.from !== undefined) {
    const from = parseFrom(p.from);
    if (!from) return { error: "Write the sender as Name <email@domain>." };
    set.fromName = from.name || null;
    set.fromEmail = from.email;
  }
  try {
    const db = await getDb();
    await db.update(campaigns).set(set).where(eq(campaigns.id, c.id));
    return { ok: true, savedAt: Date.now() };
  } catch (err) {
    return fail(err, "Couldn't save the draft.");
  }
}

/* ------------------------------------------------------------------ */
/* Campaign list actions                                               */
/* ------------------------------------------------------------------ */

export async function duplicateCampaignAction(id: unknown): Promise<{ ok: true; id: string } | Fail> {
  const user = await requireUser();
  const c = await loadCampaign(id);
  if (!c) return { error: "This campaign no longer exists." };
  try {
    const db = await getDb();
    const [row] = await db
      .insert(campaigns)
      .values({
        subject: c.subject ? `${c.subject} (copy)`.slice(0, 200) : "",
        previewText: c.previewText,
        fromName: c.fromName,
        fromEmail: c.fromEmail,
        bodyHtml: c.bodyHtml,
        audience: c.audience,
        publishTo: c.publishTo,
        status: "draft",
      })
      .returning({ id: campaigns.id });
    await logActivity({ module: "email", actor: user.name, text: `Duplicated **${c.subject || "Untitled campaign"}**`, meta: { campaignId: row.id } });
    refresh();
    return { ok: true, id: row.id };
  } catch (err) {
    return fail(err, "Couldn't duplicate the campaign.");
  }
}

export async function deleteCampaignAction(id: unknown): Promise<{ ok: true } | Fail> {
  const user = await requireUser();
  const c = await loadCampaign(id);
  if (!c) return { error: "This campaign no longer exists." };
  if (c.status !== "draft" && c.status !== "canceled") return { error: "Only drafts can be deleted." };
  try {
    const db = await getDb();
    await db.delete(campaigns).where(eq(campaigns.id, c.id));
    await cancelJobs(`campaign:${c.id}`);
    if (c.subject) await logActivity({ module: "email", actor: user.name, text: `Deleted the draft **${c.subject}**` });
    revalidatePath("/app/email");
    return { ok: true };
  } catch (err) {
    return fail(err, "Couldn't delete the campaign.");
  }
}

export async function cancelScheduleAction(id: unknown): Promise<{ ok: true } | Fail> {
  const user = await requireUser();
  const c = await loadCampaign(id);
  if (!c) return { error: "This campaign no longer exists." };
  if (c.status !== "scheduled") return { error: "This campaign isn't scheduled." };
  try {
    const db = await getDb();
    const changed = await db
      .update(campaigns)
      .set({ status: "draft", scheduledAt: null })
      .where(and(eq(campaigns.id, c.id), eq(campaigns.status, "scheduled")))
      .returning({ id: campaigns.id });
    if (!changed.length) return { error: "It has already started sending." };
    await cancelJobs(`campaign:${c.id}`);
    await logActivity({ module: "email", actor: user.name, text: `Canceled the scheduled send of **${c.subject || "Untitled campaign"}**`, meta: { campaignId: c.id } });
    revalidatePath("/app/email");
    refresh();
    return { ok: true };
  } catch (err) {
    return fail(err, "Couldn't cancel the schedule.");
  }
}

/** Resumes a paused campaign: people who already got it are skipped. */
export async function resumeCampaignAction(id: unknown): Promise<{ ok: true } | Fail> {
  const user = await requireUser();
  const c = await loadCampaign(id);
  if (!c) return { error: "This campaign no longer exists." };
  if (c.status !== "paused") return { error: "This campaign isn't paused." };
  try {
    const db = await getDb();
    await db.update(campaigns).set({ status: "sending" }).where(and(eq(campaigns.id, c.id), eq(campaigns.status, "paused")));
    await enqueue("email.send_campaign", { campaignId: c.id, actor: user.name }, { dedupeKey: `campaign:${c.id}` });
    kickJobs();
    await logActivity({ module: "email", actor: user.name, text: `Resumed sending **${c.subject || "Untitled campaign"}**`, meta: { campaignId: c.id } });
    revalidatePath("/app/email");
    refresh();
    return { ok: true };
  } catch (err) {
    return fail(err, "Couldn't resume the campaign.");
  }
}

/* ------------------------------------------------------------------ */
/* Send / schedule                                                     */
/* ------------------------------------------------------------------ */

const sendSchema = z.discriminatedUnion("when", [
  z.object({ when: z.literal("now") }),
  z.object({
    when: z.literal("schedule"),
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    time: z.string().regex(/^([01]?\d|2[0-3]):[0-5]\d$/),
  }),
]);

export async function sendCampaignAction(id: unknown, input: unknown): Promise<{ ok: true; status: "sending" | "scheduled"; at: number | null } | Fail> {
  const user = await requireUser();
  const parsed = sendSchema.safeParse(input);
  if (!parsed.success) return { error: "Pick when to send it." };
  const c = await loadCampaign(id);
  if (!c) return { error: "This campaign no longer exists." };
  if (c.status !== "draft") return { error: c.status === "scheduled" ? "It's already scheduled. Cancel the schedule to change it." : "This campaign was already sent." };
  if (!c.subject.trim()) return { error: "Add a subject before sending." };
  if (!htmlToText(c.bodyHtml).replace(/Hi\s+\{\{[^}]+\}\},?/g, "").trim()) return { error: "Write the email before sending." };
  if (c.publishTo !== "web") {
    const n = await audienceCount(c.audience);
    if (n === 0)
      return { error: isDirectAudience(c.audience) ? "This person unsubscribed or their email bounced, so they can't be emailed." : "Nobody in this audience is subscribed. Pick another audience." };
  }

  try {
    const db = await getDb();
    const settings = await getSettings();
    if (parsed.data.when === "now") {
      const changed = await db
        .update(campaigns)
        .set({ status: "sending", scheduledAt: null })
        .where(and(eq(campaigns.id, c.id), eq(campaigns.status, "draft")))
        .returning({ id: campaigns.id });
      if (!changed.length) return { error: "This campaign was already sent." };
      await cancelJobs(`campaign:${c.id}`);
      await enqueue("email.send_campaign", { campaignId: c.id, actor: user.name }, { dedupeKey: `campaign:${c.id}` });
      kickJobs();
      revalidatePath("/app/email");
      return { ok: true, status: "sending", at: null };
    }
    const [y, m, d] = parsed.data.day.split("-").map(Number);
    const [hh, mm] = parsed.data.time.split(":").map(Number);
    const at = zonedTime(y, m, d, hh, mm, settings.timezone);
    if (at.getTime() < Date.now() + 60_000) return { error: "That time has passed. Pick a later one." };
    if (at.getTime() > Date.now() + 366 * 86_400_000) return { error: "Pick a time within the next year." };
    const changed = await db
      .update(campaigns)
      .set({ status: "scheduled", scheduledAt: at })
      .where(and(eq(campaigns.id, c.id), eq(campaigns.status, "draft")))
      .returning({ id: campaigns.id });
    if (!changed.length) return { error: "This campaign was already sent." };
    await enqueue("email.send_campaign", { campaignId: c.id, actor: user.name }, { runAt: at, dedupeKey: `campaign:${c.id}` });
    await logActivity({
      module: "email",
      actor: user.name,
      text: `Scheduled **${c.subject}** for ${dateTimeLabel(at, settings.timezone)}`,
      meta: { campaignId: c.id },
    });
    revalidatePath("/app/email");
    return { ok: true, status: "scheduled", at: at.getTime() };
  } catch (err) {
    return fail(err, "Couldn't start the send. Try again.");
  }
}

/* ------------------------------------------------------------------ */
/* Test, preview, AI                                                   */
/* ------------------------------------------------------------------ */

const contentSchema = z.object({
  subject: z.string().max(200),
  previewText: z.string().max(300),
  bodyHtml: z.string().max(500_000),
  from: z.string().max(200).optional(),
  audience: z.string().max(100).optional(),
});

/** Sends the current draft to the signed-in user only. */
export async function sendTestAction(input: unknown): Promise<{ ok: true; to: string; mode: "smtp" | "outbox" } | Fail> {
  const user = await requireUser();
  const parsed = contentSchema.safeParse(input);
  if (!parsed.success) return { error: "The draft is too large to send as a test." };
  const { subject, previewText, bodyHtml, from } = parsed.data;
  const sender = from ? parseFrom(from) : null;
  try {
    const db = await getDb();
    const [me] = await db
      .select({ firstName: people.firstName, lastName: people.lastName, city: people.city, company: companies.name })
      .from(people)
      .leftJoin(companies, eq(companies.id, people.companyId))
      .where(eq(people.email, user.email))
      .limit(1);
    const [first, ...rest] = user.name.split(" ");
    const result = await sendTestEmail({
      to: user.email,
      contact: me ?? { firstName: first ?? "", lastName: rest.join(" "), company: null, city: null },
      subject: subject || "Untitled campaign",
      previewText,
      bodyHtml,
      fromName: sender?.name ?? null,
      fromEmail: sender?.email ?? null,
    });
    return { ok: true, to: user.email, mode: result.mode };
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    return fail(err, message ? `Couldn't send the test: ${message.slice(0, 120)}` : "Couldn't send the test.");
  }
}

/** Renders the draft exactly as subscribers get it (with a sample contact, without tracking). */
export async function previewEmailAction(input: unknown): Promise<{ ok: true; html: string; subject: string; bytes: number } | Fail> {
  await requireUser();
  const parsed = contentSchema.safeParse(input);
  if (!parsed.success) return { error: "The draft is too large to preview." };
  try {
    const settings = await getSettings();
    const sample = await getSampleContact();
    const mail = renderEmail({
      subject: parsed.data.subject,
      previewText: parsed.data.previewText,
      bodyHtml: parsed.data.bodyHtml,
      contact: sample,
      sendId: null,
      settings: renderSettings(settings),
      baseUrl: appUrl(),
      direct: parsed.data.audience ? isDirectAudience(parsed.data.audience) : false,
    });
    return { ok: true, html: mail.html, subject: mail.subject, bytes: Buffer.byteLength(mail.html, "utf8") };
  } catch (err) {
    return fail(err, "Couldn't render the preview.");
  }
}

export async function suggestSubjectsAction(input: unknown): Promise<{ ok: true; options: string[] } | Fail> {
  await requireUser();
  const parsed = contentSchema.safeParse(input);
  if (!parsed.success) return { error: "The draft is too large." };
  const text = htmlToText(parsed.data.bodyHtml).slice(0, 6000);
  if (!text.trim() && !parsed.data.subject.trim()) return { error: "Write a little of the email first." };
  const settings = await getSettings();
  const result = await generateText({
    instructions:
      `Suggest 5 subject lines for this ${settings.newsletterName || "newsletter"} email. ` +
      "Each under 60 characters, specific to the content, no clickbait, no emoji, no spam trigger words like free or guarantee. " +
      "Return one subject per line and nothing else.",
    context: [parsed.data.subject && `Current subject: ${parsed.data.subject}`, parsed.data.previewText && `Preview text: ${parsed.data.previewText}`, `Email:\n${text}`]
      .filter(Boolean)
      .join("\n\n"),
  });
  if (!result.ok) return { error: result.error };
  const options = toOptions(result.text, 5).map((o) => o.slice(0, 200));
  return options.length ? { ok: true, options } : { error: "The AI didn't return any subject lines. Try again." };
}

/* ------------------------------------------------------------------ */
/* Outbox                                                              */
/* ------------------------------------------------------------------ */

export async function clearOutboxAction(): Promise<{ ok: true } | Fail> {
  await requireUser();
  try {
    const db = await getDb();
    await db.delete(outbox);
    refresh();
    return { ok: true };
  } catch (err) {
    return fail(err, "Couldn't clear the outbox.");
  }
}
