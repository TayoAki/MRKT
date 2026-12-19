"use server";

import { and, eq, inArray } from "drizzle-orm";
import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { channels, socialPosts } from "@/db/schema";
import { dateTimeLabel } from "@/lib/datetime";
import { logActivity } from "@/server/activity";
import { generateText } from "@/server/ai";
import { requireUser } from "@/server/auth";
import { runDueJobs } from "@/server/jobs/queue";
import { getSettings } from "@/server/settings";
import {
  blueskyCreateSession,
  blueskyProfile,
  buildWebhookPayload,
  mastodonHandle,
  mastodonMaxChars,
  mastodonVerify,
  normalizeIdentifier,
  normalizeInstance,
  normalizeService,
  normalizeWebhookUrl,
  sendWebhook,
  SocialError,
} from "@/server/social/networks";
import { channelLimit, getChannel, getSocialPost, isConnected } from "@/server/social/queries";
import { schedulePublish, unschedulePublish } from "@/server/social/service";
import { NETWORK_IDS, NETWORKS, TAG_NAMES, textLength, type Network } from "@/components/app-pages/social/config";

/* Server Actions for the social calendar (SITE_SPEC 7.12). Credentials never travel back to the client. */

type Fail = { error: string };
type Ok<T = object> = { ok: true } & T;

const id = z.string().trim().min(1).max(64);
const SLACK_MS = 60_000;

function firstIssue(err: z.ZodError): string {
  return err.issues[0]?.message ?? "Check the form and try again.";
}

function failMessage(err: unknown, fallback: string): string {
  if (err instanceof SocialError) return err.message;
  if (err instanceof Error && err.message && !/fetch|ECONN|sqlite|SQL/i.test(err.message)) return err.message;
  return fallback;
}

/* ------------------------------------------------------------------ */
/* Posts                                                               */
/* ------------------------------------------------------------------ */

const saveSchema = z.object({
  postId: id.optional(),
  channelIds: z.array(id).min(1, "Select a channel above.").max(30),
  texts: z.record(z.string(), z.string().max(20_000, "The post is too long.")),
  tag: z.enum(TAG_NAMES as [string, ...string[]]).nullable(),
  scheduledAt: z.coerce.date({ error: "Pick a date and time." }),
  repeat: z.enum(["day", "week", "month"]).nullable(),
  intent: z.enum(["draft", "schedule", "now"]),
});

export type SaveInput = z.input<typeof saveSchema>;

/** Create (one row per channel, sharing a groupId) or update a post; schedules or unschedules its publish job. */
export async function savePostAction(input: SaveInput): Promise<Ok<{ ids: string[]; scheduledAt: Date }> | Fail> {
  const user = await requireUser();
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { postId, tag, repeat, intent } = parsed.data;
  const channelIds = [...new Set(parsed.data.channelIds)];
  const now = new Date();
  const scheduledAt = intent === "now" ? now : parsed.data.scheduledAt;
  if (Number.isNaN(scheduledAt.getTime())) return { error: "Pick a date and time." };

  try {
    const db = await getDb();
    const rows = await db.select().from(channels).where(inArray(channels.id, channelIds));
    if (rows.length !== channelIds.length) return { error: "One of the selected channels no longer exists. Reload and try again." };
    const byId = new Map(rows.map((c) => [c.id, c]));

    const textFor = (cid: string) => (parsed.data.texts[cid] ?? "").trim();
    for (const cid of channelIds) {
      if (!textFor(cid)) return { error: `Write something for ${byId.get(cid)!.name} first.` };
    }

    if (intent !== "draft") {
      if (intent === "schedule" && scheduledAt.getTime() < now.getTime() - SLACK_MS) return { error: "Pick a time that hasn't passed, or use Post now." };
      for (const cid of channelIds) {
        const c = byId.get(cid)!;
        const label = NETWORKS[c.network as Network]?.label ?? c.network;
        if (c.status === "disabled") return { error: `${c.name} (${label}) is disabled. Enable it or save as a draft.` };
        if (!isConnected(c) || c.status === "needs_reconnect") {
          return { error: `${c.name} (${label}) isn't connected. Reconnect it first, or save as a draft.` };
        }
        const n = textLength(textFor(cid), c.network as Network);
        const limit = channelLimit(c);
        if (n > limit) return { error: `The text for ${c.name} is ${n} characters; ${label} allows ${limit}.` };
      }
    }

    const state = intent === "draft" ? ("draft" as const) : ("queue" as const);
    const ids: string[] = [];

    if (postId) {
      const existing = await getSocialPost(postId);
      if (!existing) return { error: "This post was deleted. Close the composer and reload." };
      if (existing.state === "published") return { error: "Published posts can't be edited. Duplicate it instead." };
      const keep = channelIds.includes(existing.channelId) ? existing.channelId : channelIds[0];
      const others = channelIds.filter((c) => c !== keep);
      const groupId = existing.groupId ?? (others.length ? crypto.randomUUID() : null);
      await db
        .update(socialPosts)
        .set({ channelId: keep, text: textFor(keep), tag, repeat, scheduledAt, state, error: null, groupId })
        .where(eq(socialPosts.id, postId));
      ids.push(postId);
      if (others.length) {
        const created = await db
          .insert(socialPosts)
          .values(others.map((cid) => ({ channelId: cid, groupId, text: textFor(cid), scheduledAt, state, tag, repeat, method: "web" as const })))
          .returning({ id: socialPosts.id });
        ids.push(...created.map((r) => r.id));
      }
    } else {
      const groupId = crypto.randomUUID();
      const created = await db
        .insert(socialPosts)
        .values(channelIds.map((cid) => ({ channelId: cid, groupId, text: textFor(cid), scheduledAt, state, tag, repeat, method: "web" as const })))
        .returning({ id: socialPosts.id });
      ids.push(...created.map((r) => r.id));
    }

    for (const pid of ids) {
      if (state === "queue") await schedulePublish(pid, scheduledAt);
      else await unschedulePublish(pid);
    }

    if (intent === "schedule") {
      const { timezone } = await getSettings();
      const names = channelIds.map((c) => `${byId.get(c)!.name} (${NETWORKS[byId.get(c)!.network as Network]?.label ?? ""})`).join(", ");
      await logActivity({
        module: "social",
        actor: user.name,
        text: `Scheduled a social post for **${dateTimeLabel(scheduledAt, timezone)}** on ${names}`,
        meta: { socialPostIds: ids },
      });
    }
    if (intent === "now") after(() => runDueJobs());

    refresh();
    return { ok: true, ids, scheduledAt };
  } catch (err) {
    console.error("[social] savePostAction", err);
    return { error: "Couldn't save the post. Try again." };
  }
}

export async function deletePostAction(input: { id: string }): Promise<Ok | Fail> {
  await requireUser();
  const parsed = z.object({ id }).safeParse(input);
  if (!parsed.success) return { error: "Unknown post." };
  try {
    const db = await getDb();
    await unschedulePublish(parsed.data.id);
    await db.delete(socialPosts).where(eq(socialPosts.id, parsed.data.id));
    refresh();
    return { ok: true };
  } catch (err) {
    console.error("[social] deletePostAction", err);
    return { error: "Couldn't delete the post. Try again." };
  }
}

/** Copies a post as a draft one hour later (or at the next whole hour when that has passed). */
export async function duplicatePostAction(input: { id: string }): Promise<Ok<{ id: string; scheduledAt: Date }> | Fail> {
  await requireUser();
  const parsed = z.object({ id }).safeParse(input);
  if (!parsed.success) return { error: "Unknown post." };
  try {
    const db = await getDb();
    const post = await getSocialPost(parsed.data.id);
    if (!post) return { error: "This post was deleted." };
    let at = new Date(post.scheduledAt.getTime() + 3_600_000);
    const now = Date.now();
    if (at.getTime() < now) at = new Date(Math.ceil((now + 1) / 3_600_000) * 3_600_000);
    const [row] = await db
      .insert(socialPosts)
      .values({ channelId: post.channelId, groupId: crypto.randomUUID(), text: post.text, scheduledAt: at, state: "draft", tag: post.tag, method: "web" })
      .returning({ id: socialPosts.id });
    refresh();
    return { ok: true, id: row.id, scheduledAt: at };
  } catch (err) {
    console.error("[social] duplicatePostAction", err);
    return { error: "Couldn't duplicate the post. Try again." };
  }
}

/** Drag and drop: move a post to a new time and re-schedule its job. */
export async function reschedulePostAction(input: { id: string; scheduledAt: Date | string }): Promise<Ok<{ scheduledAt: Date; state: string }> | Fail> {
  await requireUser();
  const parsed = z.object({ id, scheduledAt: z.coerce.date() }).safeParse(input);
  if (!parsed.success || Number.isNaN(parsed.data.scheduledAt.getTime())) return { error: "Pick a valid time." };
  const { scheduledAt } = parsed.data;
  try {
    const db = await getDb();
    const post = await getSocialPost(parsed.data.id);
    if (!post) return { error: "This post was deleted." };
    if (post.state === "published") return { error: "Published posts can't be moved." };
    if (scheduledAt.getTime() < Date.now() - SLACK_MS) return { error: "Pick a time that hasn't passed." };
    let state = post.state;
    if (state === "error") {
      const channel = await getChannel(post.channelId);
      if (channel && isConnected(channel) && channel.status === "active") state = "queue";
    }
    await db
      .update(socialPosts)
      .set({ scheduledAt, state, error: state === "queue" ? null : post.error })
      .where(eq(socialPosts.id, post.id));
    if (state === "queue") await schedulePublish(post.id, scheduledAt);
    refresh();
    return { ok: true, scheduledAt, state };
  } catch (err) {
    console.error("[social] reschedulePostAction", err);
    return { error: "Couldn't move the post. Try again." };
  }
}

/* ------------------------------------------------------------------ */
/* AI                                                                  */
/* ------------------------------------------------------------------ */

const networkEnum = z.enum(NETWORK_IDS);

/** Drafts a post from a short brief. */
export async function aiDraftAction(input: { brief: string; network?: Network | null; limit?: number }): Promise<Ok<{ text: string }> | Fail> {
  await requireUser();
  const parsed = z
    .object({ brief: z.string().trim().min(3, "Describe the post in a few words.").max(2000), network: networkEnum.nullish(), limit: z.number().int().min(50).max(10_000).optional() })
    .safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { brief, network } = parsed.data;
  const limit = parsed.data.limit ?? (network ? NETWORKS[network].limit : 280);
  const { workspaceName, siteDomain } = await getSettings();
  const res = await generateText({
    instructions:
      `Write one social media post for ${workspaceName} (${siteDomain})${network && network !== "webhook" ? ` to publish on ${NETWORKS[network].label}` : ""}. ` +
      `Base it on the brief in the source. It must be at most ${limit} characters including spaces. ` +
      "Plain text with line breaks where they help; keep any links from the brief exactly as written.",
    context: brief,
  });
  if (!res.ok) return { error: res.error };
  return { ok: true, text: res.text };
}

/** Rewrites a post for one network's character limit and tone. */
export async function aiRewriteAction(input: { text: string; network: Network; limit: number; mode: "rewrite" | "shorten" }): Promise<Ok<{ text: string }> | Fail> {
  await requireUser();
  const parsed = z
    .object({ text: z.string().trim().min(1, "Write something to rewrite first.").max(20_000), network: networkEnum, limit: z.number().int().min(50).max(70_000), mode: z.enum(["rewrite", "shorten"]) })
    .safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { text, network, limit, mode } = parsed.data;
  const label = NETWORKS[network].label;
  const res = await generateText({
    instructions:
      mode === "shorten"
        ? `Shorten this social post so it is at most ${limit} characters including spaces. Keep the meaning, the voice and every link exactly as written.`
        : `Rewrite this social post for ${network === "webhook" ? "a team chat channel" : label}, matching how people write there. ` +
          `It must be at most ${limit} characters including spaces. Keep the facts and every link exactly as written.`,
    context: text,
  });
  if (!res.ok) return { error: res.error };
  return { ok: true, text: res.text };
}

/* ------------------------------------------------------------------ */
/* Channels                                                            */
/* ------------------------------------------------------------------ */

const groupField = z
  .string()
  .trim()
  .max(60, "Keep the group name under 60 characters.")
  .nullish()
  .transform((v) => v || null);

async function existingChannelFor(channelId: string | undefined, network: Network) {
  if (!channelId) return null;
  const c = await getChannel(channelId);
  if (!c) throw new Error("That channel was removed. Add it again.");
  if (c.network !== network) throw new Error(`That channel is on ${NETWORKS[c.network as Network]?.label ?? c.network}, not ${NETWORKS[network].label}.`);
  return c;
}

async function saveChannel(
  existing: Awaited<ReturnType<typeof existingChannelFor>>,
  values: { name: string; network: Network; handle: string | null; credentials: Record<string, string>; group: string | null },
): Promise<string> {
  const db = await getDb();
  if (existing) {
    await db
      .update(channels)
      .set({ handle: values.handle, credentials: values.credentials, status: "active", ...(values.group !== null ? { group: values.group } : {}) })
      .where(eq(channels.id, existing.id));
    return existing.id;
  }
  const [row] = await db.insert(channels).values({ ...values, status: "active" }).returning({ id: channels.id });
  return row.id;
}

/** Connect (or reconnect) a Bluesky account with an app password. */
export async function connectBlueskyAction(input: { identifier: string; appPassword: string; service?: string; group?: string | null; channelId?: string }): Promise<Ok<{ id: string; name: string }> | Fail> {
  const user = await requireUser();
  const parsed = z
    .object({
      identifier: z.string().trim().min(3, "Enter your Bluesky handle, e.g. ana.bsky.social.").max(253),
      appPassword: z.string().trim().min(4, "Enter an app password.").max(200),
      service: z.string().trim().max(200).optional(),
      group: groupField,
      channelId: id.optional(),
    })
    .safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  try {
    const existing = await existingChannelFor(parsed.data.channelId, "bluesky");
    const service = normalizeService(parsed.data.service);
    const identifier = normalizeIdentifier(parsed.data.identifier);
    const appPassword = parsed.data.appPassword;
    const session = await blueskyCreateSession({ identifier, appPassword, service });
    const profile = await blueskyProfile(service, session);
    const name = existing?.name ?? (profile.displayName || profile.handle);
    const id = await saveChannel(existing, {
      name,
      network: "bluesky",
      handle: `@${profile.handle}`,
      credentials: { identifier, appPassword, service, did: session.did, handle: profile.handle },
      group: parsed.data.group,
    });
    await logActivity({ module: "social", actor: user.name, text: `${existing ? "Reconnected" : "Connected"} **${name}** on Bluesky (@${profile.handle})`, meta: { channelId: id } });
    refresh();
    return { ok: true, id, name };
  } catch (err) {
    return { error: failMessage(err, "Couldn't reach Bluesky. Check the service URL and try again.") };
  }
}

/** Connect (or reconnect) a Mastodon account with an access token. */
export async function connectMastodonAction(input: { instance: string; token: string; group?: string | null; channelId?: string }): Promise<Ok<{ id: string; name: string }> | Fail> {
  const user = await requireUser();
  const parsed = z
    .object({
      instance: z.string().trim().min(3, "Enter your instance, e.g. mastodon.social.").max(200),
      token: z.string().trim().min(8, "Paste the access token from Preferences → Development.").max(500),
      group: groupField,
      channelId: id.optional(),
    })
    .safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  try {
    const existing = await existingChannelFor(parsed.data.channelId, "mastodon");
    const instance = normalizeInstance(parsed.data.instance);
    const account = await mastodonVerify(instance, parsed.data.token);
    const maxChars = await mastodonMaxChars(instance);
    const handle = mastodonHandle(instance, account);
    const name = existing?.name ?? account.displayName;
    const credentials: Record<string, string> = { instance, token: parsed.data.token, accountId: account.id, acct: account.acct };
    if (maxChars) credentials.maxChars = String(maxChars);
    if (account.url) credentials.profileUrl = account.url;
    const id = await saveChannel(existing, { name, network: "mastodon", handle, credentials, group: parsed.data.group });
    await logActivity({ module: "social", actor: user.name, text: `${existing ? "Reconnected" : "Connected"} **${name}** on Mastodon (${handle})`, meta: { channelId: id } });
    refresh();
    return { ok: true, id, name };
  } catch (err) {
    return { error: failMessage(err, "Couldn't reach that Mastodon instance. Check the address and try again.") };
  }
}

/** Sends a test POST to a webhook URL (the user triggers this before saving). */
export async function testWebhookAction(input: { url: string; name?: string }): Promise<Ok<{ status: number }> | Fail> {
  await requireUser();
  const parsed = z.object({ url: z.string().trim().min(1, "Enter the webhook URL.").max(2000), name: z.string().trim().max(80).optional() }).safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  try {
    const url = normalizeWebhookUrl(parsed.data.url);
    const { workspaceName } = await getSettings();
    const payload = buildWebhookPayload({
      text: `Test from MRKT: ${workspaceName}'s social calendar can post here.`,
      scheduledAt: new Date(),
      channel: parsed.data.name || "Webhook",
      test: true,
    });
    const res = await sendWebhook(url, payload);
    return { ok: true, status: res.status };
  } catch (err) {
    return { error: failMessage(err, "The webhook couldn't be reached.") };
  }
}

/** Saves a webhook channel (after a successful test). */
export async function connectWebhookAction(input: { url: string; name: string; group?: string | null; channelId?: string }): Promise<Ok<{ id: string; name: string }> | Fail> {
  const user = await requireUser();
  const parsed = z
    .object({
      url: z.string().trim().min(1, "Enter the webhook URL.").max(2000),
      name: z.string().trim().min(1, "Name the channel, e.g. Team Slack.").max(80),
      group: groupField,
      channelId: id.optional(),
    })
    .safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  try {
    const existing = await existingChannelFor(parsed.data.channelId, "webhook");
    const url = normalizeWebhookUrl(parsed.data.url);
    const host = new URL(url).host;
    const name = existing?.name ?? parsed.data.name;
    const id = await saveChannel(existing, { name, network: "webhook", handle: host, credentials: { url }, group: parsed.data.group });
    await logActivity({ module: "social", actor: user.name, text: `${existing ? "Reconnected" : "Connected"} the **${name}** webhook (${host})`, meta: { channelId: id } });
    refresh();
    return { ok: true, id, name };
  } catch (err) {
    return { error: failMessage(err, "Couldn't save the webhook.") };
  }
}

export async function updateChannelAction(input: { id: string; name: string; group?: string | null }): Promise<Ok | Fail> {
  await requireUser();
  const parsed = z.object({ id, name: z.string().trim().min(1, "Enter a name.").max(80, "Keep the name under 80 characters."), group: groupField }).safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  try {
    const db = await getDb();
    const res = await db.update(channels).set({ name: parsed.data.name, group: parsed.data.group }).where(eq(channels.id, parsed.data.id)).returning({ id: channels.id });
    if (!res.length) return { error: "That channel was removed." };
    refresh();
    return { ok: true };
  } catch (err) {
    console.error("[social] updateChannelAction", err);
    return { error: "Couldn't rename the channel. Try again." };
  }
}

export async function setChannelDisabledAction(input: { id: string; disabled: boolean }): Promise<Ok | Fail> {
  await requireUser();
  const parsed = z.object({ id, disabled: z.boolean() }).safeParse(input);
  if (!parsed.success) return { error: "Unknown channel." };
  try {
    const db = await getDb();
    const c = await getChannel(parsed.data.id);
    if (!c) return { error: "That channel was removed." };
    await db.update(channels).set({ status: parsed.data.disabled ? "disabled" : "active" }).where(eq(channels.id, c.id));
    refresh();
    return { ok: true };
  } catch (err) {
    console.error("[social] setChannelDisabledAction", err);
    return { error: "Couldn't update the channel. Try again." };
  }
}

/** Deletes a channel and every post on it (and their pending publish jobs). */
export async function deleteChannelAction(input: { id: string }): Promise<Ok<{ posts: number }> | Fail> {
  const user = await requireUser();
  const parsed = z.object({ id }).safeParse(input);
  if (!parsed.success) return { error: "Unknown channel." };
  try {
    const db = await getDb();
    const c = await getChannel(parsed.data.id);
    if (!c) return { error: "That channel was already removed." };
    const own = await db.select({ id: socialPosts.id, state: socialPosts.state }).from(socialPosts).where(eq(socialPosts.channelId, c.id));
    for (const p of own) if (p.state === "queue") await unschedulePublish(p.id);
    await db.delete(socialPosts).where(and(eq(socialPosts.channelId, c.id)));
    await db.delete(channels).where(eq(channels.id, c.id));
    await logActivity({
      module: "social",
      actor: user.name,
      text: `Removed the **${c.name}** channel (${NETWORKS[c.network as Network]?.label ?? c.network}) and its ${own.length} ${own.length === 1 ? "post" : "posts"}`,
    });
    refresh();
    return { ok: true, posts: own.length };
  } catch (err) {
    console.error("[social] deleteChannelAction", err);
    return { error: "Couldn't delete the channel. Try again." };
  }
}
