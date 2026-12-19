"use server";

import { z } from "zod";
import { requireUser } from "@/server/auth";
import { searchRecordsData, type RecordHit } from "@/server/platform/search";

/**
 * ⌘K record search: people by name or email, campaigns by subject, posts by title.
 * Up to 8 results; an empty query returns the most recently updated records.
 */
export async function searchRecords(query: string): Promise<{ ok: true; results: RecordHit[] } | { error: string }> {
  await requireUser();
  const parsed = z.string().max(100).safeParse(query ?? "");
  if (!parsed.success) return { error: "Search for something shorter." };
  try {
    return { ok: true, results: await searchRecordsData(parsed.data, 8) };
  } catch (err) {
    console.error("[search]", err);
    return { error: "Search isn't available right now." };
  }
}
