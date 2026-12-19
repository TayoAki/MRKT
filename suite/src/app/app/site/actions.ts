"use server";

import { refresh, revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { dateTimeLabel, zonedTime } from "@/lib/datetime";
import { generateText, toOptions } from "@/server/ai";
import { requireUser } from "@/server/auth";
import { runDueJobs } from "@/server/jobs/queue";
import { PlatformError } from "@/server/platform/errors";
import { getSettings } from "@/server/settings";
import {
  createPost,
  deletePost,
  duplicatePost,
  publishNow,
  schedulePublish,
  setFeatured,
  unpublish,
  unschedule,
  updatePost,
  type DeliveryOptions,
} from "@/server/site/posts";
import { htmlToText, sanitizePostHtml } from "@/server/site/sanitize";

type Fail = { error: string };

function fail(err: unknown): Fail {
  unstable_rethrow(err); // let redirects (signed out) through
  if (err instanceof PlatformError) return { error: err.message };
  if (err instanceof z.ZodError) return { error: "Some of the post's fields aren't valid." };
  console.error("[site action]", err);
  return { error: "Something went wrong. Try again." };
}

const id = z.string().min(1).max(64);
const wallClock = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), time: z.string().regex(/^\d{2}:\d{2}$/) });

function toInstant(w: z.infer<typeof wallClock>, tz: string): Date {
  const [y, m, d] = w.date.split("-").map(Number);
  const [hh, mm] = w.time.split(":").map(Number);
  return zonedTime(y, m, d, hh, mm, tz);
}

const fieldsSchema = z.object({
  title: z.string().max(1000),
  excerpt: z.string().max(5000),
  html: z.string().max(2_000_000),
  tag: z.string().max(60).nullable(),
  cover: z.string().max(2100).nullable(),
  slug: z.string().max(200),
  autoSlug: z.boolean(),
  featured: z.boolean(),
  authorName: z.string().max(120),
  /** Published posts only: the publish date as wall-clock time in the workspace time zone. */
  publishedAt: wallClock.nullable().optional(),
});

export type PostFieldsInput = z.input<typeof fieldsSchema>;

/** Autosave. Creates the draft on the first save (`postId` null) and returns its id and final slug. */
export async function savePost(postId: string | null, input: PostFieldsInput): Promise<{ ok: true; id: string; slug: string } | Fail> {
  try {
    await requireUser();
    const f = fieldsSchema.parse(input);
    const tz = (await getSettings()).timezone;
    const fields = { ...f, publishedAt: f.publishedAt ? toInstant(f.publishedAt, tz) : null };
    if (fields.publishedAt && fields.publishedAt.getTime() > Date.now()) return { error: "The publish date can't be in the future. Schedule the post instead." };
    if (!postId) {
      const created = await createPost(fields);
      return { ok: true, id: created.id, slug: created.slug };
    }
    const saved = await updatePost(id.parse(postId), fields);
    return { ok: true, id: postId, slug: saved.slug };
  } catch (err) {
    return fail(err);
  }
}

const publishSchema = z.object({
  mode: z.enum(["both", "publish", "email"]),
  audience: z.enum(["all", "customers", "engaged"]),
  channelIds: z.array(id).max(20),
  when: z.enum(["now", "later"]),
  at: wallClock.optional(),
});

export type PublishInput = z.input<typeof publishSchema>;
export type PublishResult =
  | { ok: true; status: "published" | "scheduled" | "emailed"; publishedCount: number; slug: string; whenLabel?: string; channels: number }
  | Fail;

/** The publish flow's final button: publish/email now, or schedule it (job `site.publish_scheduled`). */
export async function publishPost(postId: string, input: PublishInput): Promise<PublishResult> {
  try {
    const user = await requireUser();
    const pid = id.parse(postId);
    const p = publishSchema.parse(input);
    const opts: DeliveryOptions = { publish: p.mode !== "email", email: p.mode !== "publish", audience: p.audience, channelIds: p.channelIds };
    if (p.when === "later") {
      if (!p.at) return { error: "Pick a date and time." };
      const tz = (await getSettings()).timezone;
      const at = toInstant(p.at, tz);
      const whenLabel = dateTimeLabel(at, tz);
      await schedulePublish(pid, at, opts, user.name, whenLabel);
      revalidatePath("/app/site");
      refresh();
      return { ok: true, status: "scheduled", publishedCount: 0, slug: "", whenLabel, channels: opts.channelIds.length };
    }
    const result = await publishNow(pid, opts, user.name);
    after(() => runDueJobs().catch((err) => console.error("[site] jobs", err)));
    revalidatePath("/app/site");
    refresh();
    return { ok: true, status: opts.publish ? "published" : "emailed", publishedCount: result.publishedCount, slug: result.slug, channels: result.channels };
  } catch (err) {
    return fail(err);
  }
}

async function simple(postId: string, run: (pid: string, actor: string) => Promise<unknown>): Promise<{ ok: true } | Fail> {
  try {
    const user = await requireUser();
    await run(id.parse(postId), user.name);
    revalidatePath("/app/site");
    refresh();
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function unpublishPost(postId: string) {
  return simple(postId, unpublish);
}

export async function unschedulePost(postId: string) {
  return simple(postId, unschedule);
}

export async function deletePostAction(postId: string) {
  return simple(postId, deletePost);
}

export async function featurePost(postId: string, featured: boolean) {
  return simple(postId, (pid) => setFeatured(pid, z.boolean().parse(featured)));
}

export async function duplicatePostAction(postId: string): Promise<{ ok: true; id: string } | Fail> {
  try {
    await requireUser();
    const copy = await duplicatePost(id.parse(postId));
    revalidatePath("/app/site");
    refresh();
    return { ok: true, id: copy.id };
  } catch (err) {
    return fail(err);
  }
}

/* ------------------------------------------------------------------ */
/* AI writing help                                                     */
/* ------------------------------------------------------------------ */

const draftSchema = z.object({ title: z.string().max(1000), html: z.string().max(2_000_000) });

function draftContext(d: z.infer<typeof draftSchema>): string | null {
  const text = htmlToText(sanitizePostHtml(d.html)).slice(0, 12_000);
  if (text.split(" ").length < 25) return null;
  return `Title: ${d.title || "(untitled)"}\n\n${text}`;
}

/** Sparkle in the settings drawer: a one- or two-sentence excerpt written from the body. */
export async function suggestExcerpt(input: z.input<typeof draftSchema>): Promise<{ ok: true; text: string } | Fail> {
  try {
    await requireUser();
    const context = draftContext(draftSchema.parse(input));
    if (!context) return { error: "Write a few more sentences first, then ask for an excerpt." };
    const res = await generateText({
      instructions:
        "Write the excerpt for this blog post: one or two sentences, at most 200 characters, that tell a reader what they will get from it. Don't repeat the title.",
      context,
    });
    if (!res.ok) return { error: res.error };
    return { ok: true, text: res.text.replace(/^["“]|["”]$/g, "").trim().slice(0, 300) };
  } catch (err) {
    return fail(err);
  }
}

/** Sparkle next to the title: five alternative titles. */
export async function suggestTitles(input: z.input<typeof draftSchema>): Promise<{ ok: true; titles: string[] } | Fail> {
  try {
    await requireUser();
    const context = draftContext(draftSchema.parse(input));
    if (!context) return { error: "Write a few more sentences first, then ask for titles." };
    const res = await generateText({
      instructions: "Suggest 5 titles for this blog post, one per line, each under 70 characters, in sentence case. Specific beats clever.",
      context,
    });
    if (!res.ok) return { error: res.error };
    const titles = toOptions(res.text, 5);
    return titles.length ? { ok: true, titles } : { error: "The AI didn't return any titles. Try again." };
  } catch (err) {
    return fail(err);
  }
}
