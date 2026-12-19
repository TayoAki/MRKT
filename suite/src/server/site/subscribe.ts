import "server-only";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { people, posts } from "@/db/schema";
import { logActivity } from "@/server/activity";
import { enqueue } from "@/server/jobs/queue";

/**
 * Public newsletter signup (POST /api/subscribe): upserts the person, links their analytics
 * visitor id, writes the "Subscribed from <path>" timeline entry (with the post it came from,
 * which the posts list counts as a new member) and starts "subscribed" automations.
 */

export type SubscribeInput = { email: string; name?: string; path: string; visitorId?: string };

/** Normalizes the page a signup came from to a same-site path ("/blog/x", never "//evil"). */
export function safePath(raw: string | undefined | null): string {
  const p = (raw ?? "").trim();
  if (!p.startsWith("/") || p.startsWith("//") || p.startsWith("/\\")) return "/blog";
  // Drop query and hash; keep only URL-safe path characters.
  const path = p.split(/[?#]/)[0].replace(/[^A-Za-z0-9/._~-]/g, "").slice(0, 200);
  return path || "/blog";
}

function splitName(name: string | undefined): { firstName: string; lastName: string } {
  const clean = (name ?? "").replace(/\s+/g, " ").trim().slice(0, 100);
  if (!clean) return { firstName: "", lastName: "" };
  const [first, ...rest] = clean.split(" ");
  return { firstName: first, lastName: rest.join(" ") };
}

export async function subscribe(input: SubscribeInput): Promise<{ personId: string; created: boolean; alreadySubscribed: boolean }> {
  const db = await getDb();
  const email = input.email.trim().toLowerCase();
  const path = safePath(input.path);
  const now = new Date();
  const { firstName, lastName } = splitName(input.name);

  const slug = /^\/blog\/([a-z0-9-]+)\/?$/.exec(path)?.[1];
  const [post] = slug
    ? await db.select({ id: posts.id, status: posts.status }).from(posts).where(eq(posts.slug, slug)).limit(1)
    : [];
  const postId = post?.status === "published" ? post.id : null;

  const [existing] = await db.select().from(people).where(sql`lower(${people.email}) = ${email}`).limit(1);
  let personId: string;
  let created = false;
  if (!existing) {
    const [row] = await db
      .insert(people)
      .values({
        email,
        firstName,
        lastName,
        stage: "subscriber",
        subscribed: true,
        subscribedAt: now,
        source: "form",
        visitorId: input.visitorId ?? null,
      })
      .returning({ id: people.id });
    personId = row.id;
    created = true;
  } else {
    personId = existing.id;
    if (existing.subscribed) {
      // Already on the list: link the visitor if we didn't know it, but don't log a second signup.
      if (input.visitorId && !existing.visitorId) await db.update(people).set({ visitorId: input.visitorId }).where(eq(people.id, personId));
      return { personId, created: false, alreadySubscribed: true };
    }
    await db
      .update(people)
      .set({
        subscribed: true,
        subscribedAt: now,
        unsubscribedAt: null,
        stage: existing.stage === "lead" ? "subscriber" : existing.stage,
        firstName: existing.firstName || firstName,
        lastName: existing.lastName || lastName,
        visitorId: existing.visitorId ?? input.visitorId ?? null,
      })
      .where(eq(people.id, personId));
  }

  const who = [firstName, lastName].filter(Boolean).join(" ") || (existing ? [existing.firstName, existing.lastName].filter(Boolean).join(" ") : "") || email;
  await logActivity({
    module: "site",
    personId,
    actor: who,
    text: `Subscribed from **${path}**`,
    touchLabel: `Subscribed from ${path}`,
    meta: { event: "subscribed", path, postId },
    at: now,
  });
  await enqueue("automation.trigger", { trigger: { type: "subscribed" }, personId });
  return { personId, created, alreadySubscribed: false };
}
