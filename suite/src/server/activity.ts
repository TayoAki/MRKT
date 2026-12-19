import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { activities, people, type ModuleKey } from "@/db/schema";

/**
 * Writes one entry to the cross-module timeline and, for a person, updates their
 * "last touch". `text` may contain **bold** spans (rendered with <RichText>).
 */
export async function logActivity(input: {
  module: ModuleKey;
  text: string;
  actor?: string;
  personId?: string | null;
  /** Short label for the person's "Last touch" column, e.g. "Opened Spring launch". */
  touchLabel?: string;
  meta?: Record<string, unknown>;
  at?: Date;
}): Promise<void> {
  const db = await getDb();
  const at = input.at ?? new Date();
  await db.insert(activities).values({
    personId: input.personId ?? null,
    module: input.module,
    actor: input.actor ?? "MRKT",
    text: input.text,
    meta: input.meta,
    createdAt: at,
  });
  if (input.personId && input.touchLabel) {
    await db
      .update(people)
      .set({ lastTouchModule: input.module, lastTouchLabel: input.touchLabel, lastTouchAt: at })
      .where(eq(people.id, input.personId));
  }
}
