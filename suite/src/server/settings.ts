import "server-only";
import { eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { settings } from "@/db/schema";

/** Typed workspace settings stored in the `settings` table. */
export type SettingsShape = {
  workspaceName: string;
  /** Public domain of the user's website, e.g. "northwind.studio" (used by SEO and email links). */
  siteDomain: string;
  /** IANA time zone used to format dates on server and client, e.g. "Europe/Berlin". */
  timezone: string;
  /** Newsletter name shown on the public blog and in emails. */
  newsletterName: string;
  fromName: string;
  fromEmail: string;
  /** Postal address added to email footers (anti-spam laws). */
  postalAddress: string;
  /** Rank / keyword data provider credentials (DataForSEO). Env vars take precedence. */
  dataforseoLogin: string;
  dataforseoPassword: string;
  /** True while the workspace still contains the seeded demo content. */
  demoData: boolean;
  /** Site key embedded in the tracking snippet. */
  trackingSiteId: string;
};

export const DEFAULT_SETTINGS: SettingsShape = {
  workspaceName: "Northwind Studio",
  siteDomain: "northwind.studio",
  timezone: process.env.MRKT_TIMEZONE ?? "UTC",
  newsletterName: "Northwind Weekly",
  fromName: "Northwind Studio",
  fromEmail: process.env.MRKT_FROM_EMAIL ?? "hello@northwind.studio",
  postalAddress: "Northwind Studio, 1 Market Street, Springfield",
  dataforseoLogin: "",
  dataforseoPassword: "",
  demoData: false,
  trackingSiteId: "default",
};

export async function getSettings(): Promise<SettingsShape> {
  const db = await getDb();
  const rows = await db.select().from(settings);
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) out[r.key] = r.value;
  return out as SettingsShape;
}

export async function getSetting<K extends keyof SettingsShape>(key: K): Promise<SettingsShape[K]> {
  const db = await getDb();
  const [row] = await db.select().from(settings).where(eq(settings.key, key)).limit(1);
  return (row ? row.value : DEFAULT_SETTINGS[key]) as SettingsShape[K];
}

export async function setSettings(patch: Partial<SettingsShape>): Promise<void> {
  const db = await getDb();
  const entries = Object.entries(patch).filter(([, v]) => v !== undefined);
  if (!entries.length) return;
  await db.transaction(async (tx) => {
    await tx.delete(settings).where(inArray(settings.key, entries.map(([k]) => k)));
    await tx.insert(settings).values(entries.map(([key, value]) => ({ key, value })));
  });
}

/** Public base URL of this MRKT install (for tracking pixels, links in emails, OAuth callbacks). */
export function appUrl(): string {
  return (process.env.MRKT_APP_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}
