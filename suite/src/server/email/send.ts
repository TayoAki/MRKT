import "server-only";
import { and, count, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { campaigns, companies, emailSends, jobs, people, posts } from "@/db/schema";
import { logActivity } from "@/server/activity";
import { enqueue } from "@/server/jobs/queue";
import { sendEmail } from "@/server/mailer";
import { appUrl, getSettings, type SettingsShape } from "@/server/settings";
import { isDirectAudience, resolveAudience } from "./audiences";
import { renderEmail, webBody, type RenderSettings } from "./render";
import { linkSigner } from "./signing";

/**
 * Campaign and automation sending. Every recipient gets one `email_sends` row (the tracking id),
 * rendered with their merge tags, sent through the mailer (SMTP or the outbox), and marked
 * sent/failed. Sending is resumable: a retried job skips people who already have a send row.
 */

const CONCURRENCY = 5;

export function formatFrom(name: string | null | undefined, email: string): string {
  const n = (name ?? "").replace(/["\r\n<>]/g, "").trim();
  return n ? `"${n}" <${email}>` : email;
}

export function renderSettings(s: SettingsShape): RenderSettings {
  return { postalAddress: s.postalAddress, newsletterName: s.newsletterName, workspaceName: s.workspaceName };
}

async function pool<T>(items: T[], size: number, fn: (item: T) => Promise<void>): Promise<void> {
  let i = 0;
  const workers = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) {
      const item = items[i++];
      await fn(item);
    }
  });
  await Promise.all(workers);
}

type Recipient = { id: string; email: string; firstName: string; lastName: string; company: string | null; city: string | null };

/** Inserts the send row, renders, delivers and records the outcome. Returns the send id. */
async function deliver(opts: {
  recipient: Recipient;
  subject: string;
  previewText: string;
  bodyHtml: string;
  from: string;
  settings: SettingsShape;
  sign: (sendId: string, url: string) => string;
  campaignId?: string;
  automationId?: string;
  automationStepId?: string;
  direct?: boolean;
}): Promise<{ sendId: string; ok: boolean; error?: string }> {
  const db = await getDb();
  const { recipient: r } = opts;
  const [row] = await db
    .insert(emailSends)
    .values({
      campaignId: opts.campaignId ?? null,
      automationId: opts.automationId ?? null,
      automationStepId: opts.automationStepId ?? null,
      personId: r.id,
      email: r.email,
      subject: opts.subject,
      status: "queued",
    })
    .returning({ id: emailSends.id });
  const sendId = row.id;
  try {
    const mail = renderEmail({
      subject: opts.subject,
      previewText: opts.previewText,
      bodyHtml: opts.bodyHtml,
      contact: { firstName: r.firstName, lastName: r.lastName, company: r.company, email: r.email, city: r.city },
      sendId,
      settings: renderSettings(opts.settings),
      baseUrl: appUrl(),
      sign: opts.sign,
      direct: opts.direct,
    });
    const result = await sendEmail({ to: r.email, from: opts.from, subject: mail.subject, html: mail.html, text: mail.text, headers: mail.headers });
    await db
      .update(emailSends)
      .set({ status: "sent", messageId: result.messageId, sentAt: new Date(), subject: mail.subject })
      .where(eq(emailSends.id, sendId));
    return { sendId, ok: true };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    await db.update(emailSends).set({ status: "failed", error: error.slice(0, 500) }).where(eq(emailSends.id, sendId));
    return { sendId, ok: false, error };
  }
}

function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 70) || "newsletter"
  );
}

/** Publishes a campaign as a website post (campaigns sent to "Email and website" / "Website only"). */
export async function publishCampaignToWeb(campaignId: string, author: string | null): Promise<string | null> {
  const db = await getDb();
  const [c] = await db.select().from(campaigns).where(eq(campaigns.id, campaignId)).limit(1);
  if (!c) return null;
  if (c.postId) {
    const [existing] = await db.select({ id: posts.id }).from(posts).where(eq(posts.id, c.postId)).limit(1);
    if (existing) return existing.id;
  }
  const base = slugify(c.subject);
  let slug = base;
  for (let n = 2; ; n++) {
    const [clash] = await db.select({ id: posts.id }).from(posts).where(eq(posts.slug, slug)).limit(1);
    if (!clash) break;
    slug = `${base}-${n}`;
  }
  const now = new Date();
  const [post] = await db
    .insert(posts)
    .values({
      title: c.subject || "Untitled",
      slug,
      excerpt: c.previewText,
      html: webBody(c.bodyHtml, appUrl()),
      tag: "Newsletter",
      status: "published",
      authorName: author,
      publishedAt: now,
      newsletterCampaignId: c.id,
    })
    .returning({ id: posts.id });
  await db.update(campaigns).set({ postId: post.id }).where(eq(campaigns.id, c.id));
  await logActivity({ module: "site", actor: author ?? "MRKT", text: `Published **${c.subject || "Untitled"}** on the website`, meta: { postId: post.id, campaignId: c.id } });
  return post.id;
}

/**
 * Job `email.send_campaign {campaignId}`. Sends to every subscribed person in the audience who
 * doesn't have a send row for this campaign yet, then marks the campaign sent.
 * Runs only for campaigns in `scheduled` or `sending`; drafts, canceled and sent campaigns are skipped.
 */
export async function sendCampaign(campaignId: string, actor?: string): Promise<void> {
  const db = await getDb();
  const [c] = await db.select().from(campaigns).where(eq(campaigns.id, campaignId)).limit(1);
  if (!c) return;
  if (c.status !== "scheduled" && c.status !== "sending") return;
  // A scheduled job that fires early (the time was moved later) waits for the new time.
  if (c.status === "scheduled" && c.scheduledAt && c.scheduledAt.getTime() > Date.now() + 60_000) {
    await enqueue("email.send_campaign", { campaignId, actor }, { runAt: c.scheduledAt, dedupeKey: `campaign:${campaignId}` });
    return;
  }
  await db.update(campaigns).set({ status: "sending" }).where(eq(campaigns.id, campaignId));

  const settings = await getSettings();
  const author = actor ?? settings.fromName ?? null;
  let sentNow = 0;
  let failedNow = 0;

  if (c.publishTo !== "web") {
    const audience = await resolveAudience(c.audience);
    // Resumable: skip anyone who already has a send row (by person or by address).
    const existing = await db
      .select({ personId: emailSends.personId, email: emailSends.email, status: emailSends.status })
      .from(emailSends)
      .where(eq(emailSends.campaignId, campaignId));
    const donePeople = new Set(existing.map((e) => e.personId).filter(Boolean));
    const doneEmails = new Set(existing.map((e) => e.email.toLowerCase()).filter(Boolean));
    const todo = audience.filter((p) => !donePeople.has(p.id) && !doneEmails.has(p.email.toLowerCase()));

    // Rows left "queued" by an interrupted run: we can't know whether they went out, so don't resend.
    await db
      .update(emailSends)
      .set({ status: "failed", error: "Interrupted before the send was confirmed" })
      .where(and(eq(emailSends.campaignId, campaignId), eq(emailSends.status, "queued")));

    const sign = await linkSigner();
    const from = formatFrom(c.fromName ?? settings.fromName, c.fromEmail || settings.fromEmail);
    await pool(todo, CONCURRENCY, async (r) => {
      const out = await deliver({
        recipient: r,
        subject: c.subject,
        previewText: c.previewText,
        bodyHtml: c.bodyHtml,
        from,
        settings,
        sign,
        campaignId,
        direct: isDirectAudience(c.audience),
      });
      if (out.ok) sentNow += 1;
      else failedNow += 1;
    });
  }

  if (c.publishTo === "both" || c.publishTo === "web") await publishCampaignToWeb(campaignId, author);

  const [{ n: total } = { n: 0 }] = await db.select({ n: count() }).from(emailSends).where(eq(emailSends.campaignId, campaignId));
  const [{ n: delivered } = { n: 0 }] = await db
    .select({ n: count() })
    .from(emailSends)
    .where(and(eq(emailSends.campaignId, campaignId), eq(emailSends.status, "sent")));
  await db
    .update(campaigns)
    .set({ status: "sent", sentAt: c.sentAt ?? new Date(), recipients: total })
    .where(eq(campaigns.id, campaignId));

  if (sentNow + failedNow > 0 || c.publishTo === "web") {
    const subject = c.subject || "Untitled campaign";
    const text =
      c.publishTo === "web"
        ? `Published **${subject}** on the website`
        : isDirectAudience(c.audience)
          ? `Sent **${subject}** as a direct email`
          : `Sent **${subject}** to ${delivered.toLocaleString("en-US")} subscriber${delivered === 1 ? "" : "s"}`;
    await logActivity({ module: "email", actor: author ?? "MRKT", text, meta: { campaignId, failed: failedNow } });
  }
}

/** Sends one automation email to one person. Returns the send id (null when not sent). */
export async function sendAutomationEmail(opts: {
  automationId: string;
  stepId: string;
  personId: string;
  subject: string;
  previewText?: string;
  bodyHtml: string;
}): Promise<{ sendId: string; ok: boolean; error?: string } | null> {
  const db = await getDb();
  const [p] = await db
    .select({
      id: people.id,
      email: people.email,
      firstName: people.firstName,
      lastName: people.lastName,
      city: people.city,
      company: companies.name,
      subscribed: people.subscribed,
    })
    .from(people)
    .leftJoin(companies, eq(companies.id, people.companyId))
    .where(eq(people.id, opts.personId))
    .limit(1);
  if (!p || !p.subscribed) return null;
  const settings = await getSettings();
  return deliver({
    recipient: p,
    subject: opts.subject,
    previewText: opts.previewText ?? "",
    bodyHtml: opts.bodyHtml,
    from: formatFrom(settings.fromName, settings.fromEmail),
    settings,
    sign: await linkSigner(),
    automationId: opts.automationId,
    automationStepId: opts.stepId,
  });
}

/** "Send a test": renders the draft for one address without tracking or a send row. */
export async function sendTestEmail(opts: {
  to: string;
  contact: { firstName: string; lastName: string; company: string | null; city: string | null };
  subject: string;
  previewText: string;
  bodyHtml: string;
  fromName: string | null;
  fromEmail: string | null;
}): Promise<{ mode: "smtp" | "outbox" }> {
  const settings = await getSettings();
  const mail = renderEmail({
    subject: opts.subject,
    previewText: opts.previewText,
    bodyHtml: opts.bodyHtml,
    contact: { ...opts.contact, email: opts.to },
    sendId: null,
    settings: renderSettings(settings),
    baseUrl: appUrl(),
  });
  const result = await sendEmail({
    to: opts.to,
    from: formatFrom(opts.fromName ?? settings.fromName, opts.fromEmail || settings.fromEmail),
    subject: `[Test] ${mail.subject}`,
    html: mail.html,
    text: mail.text,
  });
  return { mode: result.mode };
}

/**
 * Job `email.post_newsletter {postId}`: turns a published website post into a campaign to all
 * subscribers and sends it. Idempotent: a post that already has a sent or sending campaign is skipped.
 */
export async function postNewsletter(postId: string, actor?: string): Promise<void> {
  const db = await getDb();
  const [post] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1);
  if (!post || post.status !== "published") return;
  if (post.newsletterCampaignId) {
    const [c] = await db.select({ id: campaigns.id, status: campaigns.status }).from(campaigns).where(eq(campaigns.id, post.newsletterCampaignId)).limit(1);
    if (c && c.status !== "draft" && c.status !== "canceled") {
      if (c.status === "sending") await sendCampaign(c.id, actor);
      return;
    }
  }
  const settings = await getSettings();
  const link = `${appUrl()}/blog/${encodeURIComponent(post.slug)}`;
  const body = `${post.html}\n<p data-block="button"><a data-button href="${link}">Read it on the website</a></p>`;
  const [c] = await db
    .insert(campaigns)
    .values({
      subject: post.title || "New post",
      previewText: post.excerpt,
      fromName: settings.fromName,
      fromEmail: settings.fromEmail,
      bodyHtml: body,
      audience: "all",
      status: "sending",
      publishTo: "email",
      postId: post.id,
    })
    .returning({ id: campaigns.id });
  await db.update(posts).set({ newsletterCampaignId: c.id }).where(eq(posts.id, post.id));
  await sendCampaign(c.id, actor ?? post.authorName ?? undefined);
}


/**
 * Self-healing for the queue: every scheduled campaign needs a pending send job (campaigns created
 * outside the composer, e.g. imported or seeded, may not have one), and a campaign stuck in
 * "sending" without a job (the server stopped mid-send) gets one so the resumable send finishes.
 */
export async function ensureCampaignJobs(): Promise<void> {
  const db = await getDb();
  const open = await db
    .select({ id: campaigns.id, status: campaigns.status, scheduledAt: campaigns.scheduledAt, updatedAt: campaigns.updatedAt })
    .from(campaigns)
    .where(inArray(campaigns.status, ["scheduled", "sending"]));
  for (const c of open) {
    const key = `campaign:${c.id}`;
    const [job] = await db
      .select({ id: jobs.id })
      .from(jobs)
      .where(and(eq(jobs.dedupeKey, key), inArray(jobs.status, ["pending", "running"])))
      .limit(1);
    if (job) continue;
    if (c.status === "scheduled") await enqueue("email.send_campaign", { campaignId: c.id }, { runAt: c.scheduledAt ?? new Date(), dedupeKey: key });
    else if (Date.now() - c.updatedAt.getTime() > 120_000) await enqueue("email.send_campaign", { campaignId: c.id }, { dedupeKey: key });
  }
}
