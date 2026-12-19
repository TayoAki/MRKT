"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { goals } from "@/db/schema";
import { DIMENSION_IDS, type DimensionId } from "@/components/app-pages/analytics/config";
import { logActivity } from "@/server/activity";
import { realtimeVisitors } from "@/server/analytics/queries";
import { requireUser } from "@/server/auth";

type Result<T = object> = ({ ok: true } & T) | { error: string };

const filtersSchema = z
  .array(z.object({ table: z.enum(DIMENSION_IDS as [DimensionId, ...DimensionId[]]), value: z.string().min(1).max(512) }))
  .max(DIMENSION_IDS.length);

/** "Visitors right now" for the live dot (polled by the controls bar). */
export async function liveVisitors(filters: unknown): Promise<Result<{ count: number }>> {
  await requireUser();
  const parsed = filtersSchema.safeParse(filters);
  if (!parsed.success) return { error: "Invalid filters." };
  try {
    return { ok: true, count: await realtimeVisitors(parsed.data) };
  } catch (err) {
    console.error("[analytics] live visitors", err);
    return { error: "Couldn't load live visitors." };
  }
}

const goalSchema = z
  .object({
    id: z.string().max(64).optional(),
    name: z.string().trim().min(1, "Give the goal a name.").max(80, "Keep the name under 80 characters."),
    type: z.enum(["path", "event"]),
    value: z.string().trim().min(1, "Enter a page path or an event name.").max(200, "Keep the value under 200 characters."),
  })
  .transform((g) => ({ ...g, value: g.type === "path" && !g.value.startsWith("/") ? `/${g.value}` : g.value }))
  .refine((g) => g.type !== "path" || /^\/[^\s?#]*$/.test(g.value), { message: "Paths start with / and have no spaces or query strings.", path: ["value"] })
  .refine((g) => g.type !== "event" || /^[\w.:-]+$/.test(g.value), { message: "Event names use letters, numbers, dashes, dots and underscores.", path: ["value"] });

/** Creates or updates a goal (a page path, optionally ending in *, or a custom event name). */
export async function saveGoal(input: unknown): Promise<Result<{ id: string }>> {
  const user = await requireUser();
  const parsed = goalSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the goal fields." };
  const { id, name, type, value } = parsed.data;
  try {
    const db = await getDb();
    if (id) {
      const [existing] = await db.select({ id: goals.id }).from(goals).where(eq(goals.id, id)).limit(1);
      if (!existing) return { error: "That goal no longer exists." };
      await db.update(goals).set({ name, type, value }).where(eq(goals.id, id));
      refresh();
      return { ok: true, id };
    }
    const [row] = await db.insert(goals).values({ name, type, value }).returning({ id: goals.id });
    await logActivity({ module: "analytics", actor: user.name, text: `Added the goal **${name.replace(/\*/g, "")}**` });
    refresh();
    return { ok: true, id: row.id };
  } catch (err) {
    console.error("[analytics] save goal", err);
    return { error: "Couldn't save the goal. Try again." };
  }
}

export async function deleteGoal(id: unknown): Promise<Result> {
  await requireUser();
  const parsed = z.string().min(1).max(64).safeParse(id);
  if (!parsed.success) return { error: "Unknown goal." };
  try {
    const db = await getDb();
    const deleted = await db.delete(goals).where(eq(goals.id, parsed.data)).returning({ id: goals.id });
    if (!deleted.length) return { error: "That goal no longer exists." };
    refresh();
    return { ok: true };
  } catch (err) {
    console.error("[analytics] delete goal", err);
    return { error: "Couldn't delete the goal. Try again." };
  }
}
