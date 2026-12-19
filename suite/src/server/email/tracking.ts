import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { emailEvents, emailSends, people } from "@/db/schema";
import { logActivity } from "@/server/activity";
import { getSettings } from "@/server/settings";

/**
 * Open / click / unsubscribe recording for the public tracking endpoints. Every function takes an
 * untrusted send id, looks it up, and quietly does nothing for unknown ids.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isSendId(id: string): boolean {
  return UUID_RE.test(id);
}

async function loadSend(sendId: string) {
  if (!isSendId(sendId)) return null;
  const db = await getDb();
  const [row] = await db
    .select({
      id: emailSends.id,
      personId: emailSends.personId,
      subject: emailSends.subject,
      campaignId: emailSends.campaignId,
      automationId: emailSends.automationId,
      email: emailSends.email,
      firstName: people.firstName,
      lastName: people.lastName,
      personEmail: people.email,
      subscribed: people.subscribed,
    })
    .from(emailSends)
    .leftJoin(people, eq(people.id, emailSends.personId))
    .where(eq(emailSends.id, sendId))
    .limit(1);
  return row ?? null;
}

function nameOf(s: { firstName: string | null; lastName: string | null; personEmail: string | null; email: string }) {
  return `${s.firstName ?? ""} ${s.lastName ?? ""}`.trim() || s.personEmail || s.email || "Someone";
}

/** Records an open. The first open of a send sets `openedAt` and writes the person's timeline. */
export async function recordOpen(sendId: string): Promise<void> {
  const send = await loadSend(sendId);
  if (!send) return;
  const db = await getDb();
  const now = new Date();
  const first = await db
    .update(emailSends)
    .set({ openedAt: now })
    .where(and(eq(emailSends.id, send.id), isNull(emailSends.openedAt)))
    .returning({ id: emailSends.id });
  await db.update(emailSends).set({ openCount: sql`${emailSends.openCount} + 1` }).where(eq(emailSends.id, send.id));
  await db.insert(emailEvents).values({ sendId: send.id, type: "open" });
  if (first.length && send.personId) {
    await logActivity({
      module: "email",
      personId: send.personId,
      actor: nameOf(send),
      text: `Opened **${send.subject}**`,
      touchLabel: `Opened ${send.subject}`,
      meta: { sendId: send.id, campaignId: send.campaignId, automationId: send.automationId },
      at: now,
    });
  }
}

/** Records a click (also counts as an open when the pixel was blocked). */
export async function recordClick(sendId: string, url: string): Promise<void> {
  const send = await loadSend(sendId);
  if (!send) return;
  const db = await getDb();
  const now = new Date();
  const firstClick = await db
    .update(emailSends)
    .set({ clickedAt: now })
    .where(and(eq(emailSends.id, send.id), isNull(emailSends.clickedAt)))
    .returning({ id: emailSends.id });
  await db
    .update(emailSends)
    .set({ clickCount: sql`${emailSends.clickCount} + 1`, openedAt: sql`coalesce(${emailSends.openedAt}, ${now.getTime()})` })
    .where(eq(emailSends.id, send.id));
  await db.insert(emailEvents).values({ sendId: send.id, type: "click", url: url.slice(0, 2000) });
  if (firstClick.length && send.personId) {
    let label = url;
    try {
      const u = new URL(url);
      label = `${u.host}${u.pathname === "/" ? "" : u.pathname}`;
    } catch {}
    await logActivity({
      module: "email",
      personId: send.personId,
      actor: nameOf(send),
      text: `Clicked **${label}** in **${send.subject}**`,
      touchLabel: `Clicked ${send.subject}`,
      meta: { sendId: send.id, campaignId: send.campaignId, automationId: send.automationId, url },
      at: now,
    });
  }
}

export type UnsubscribeInfo = { found: boolean; email: string | null; subscribed: boolean; newsletterName: string; subject: string | null };

/** What the unsubscribe page shows for a send id. */
export async function unsubscribeInfo(sendId: string): Promise<UnsubscribeInfo> {
  const settings = await getSettings();
  const newsletterName = settings.newsletterName || settings.workspaceName;
  const send = await loadSend(sendId);
  if (!send) return { found: false, email: null, subscribed: false, newsletterName, subject: null };
  return { found: true, email: send.personEmail ?? send.email, subscribed: Boolean(send.subscribed), newsletterName, subject: send.subject };
}

/** Unsubscribes the person behind a send. Idempotent. Returns false for unknown ids. */
export async function unsubscribe(sendId: string, via: "link" | "one-click"): Promise<boolean> {
  const send = await loadSend(sendId);
  if (!send) return false;
  if (!send.personId) return true;
  const db = await getDb();
  const now = new Date();
  const changed = await db
    .update(people)
    .set({ subscribed: false, unsubscribedAt: now })
    .where(and(eq(people.id, send.personId), eq(people.subscribed, true)))
    .returning({ id: people.id });
  if (!changed.length) return true;
  await db.insert(emailEvents).values({ sendId: send.id, type: "unsubscribe" });
  const settings = await getSettings();
  await logActivity({
    module: "email",
    personId: send.personId,
    actor: nameOf(send),
    text: `Unsubscribed from **${settings.newsletterName || settings.workspaceName}** after **${send.subject}**`,
    touchLabel: "Unsubscribed",
    meta: { sendId: send.id, campaignId: send.campaignId, via },
    at: now,
  });
  return true;
}
