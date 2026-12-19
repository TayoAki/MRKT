import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { settings } from "@/db/schema";

/**
 * HMAC signing for click-tracking redirects, so /api/t/c can't be used as an open redirect.
 * Secret: env MRKT_SECRET, else a random value created once and kept in the settings table.
 */

const SECRET_KEY = "emailSigningSecret";
let cached: string | null = null;

async function secret(): Promise<string> {
  if (process.env.MRKT_SECRET) return process.env.MRKT_SECRET;
  if (cached) return cached;
  const db = await getDb();
  const read = async () => {
    const [row] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, SECRET_KEY)).limit(1);
    return typeof row?.value === "string" && row.value.length >= 32 ? row.value : null;
  };
  let value = await read();
  if (!value) {
    await db.insert(settings).values({ key: SECRET_KEY, value: randomBytes(32).toString("hex") }).onConflictDoNothing();
    value = await read();
  }
  if (!value) throw new Error("Couldn't create the email signing secret.");
  cached = value;
  return value;
}

function mac(key: string, sendId: string, url: string): string {
  return createHmac("sha256", key).update(`${sendId}\n${url}`).digest("base64url").slice(0, 32);
}

/** Signature for a tracked link: binds the target URL to one send. */
export async function signLink(sendId: string, url: string): Promise<string> {
  return mac(await secret(), sendId, url);
}

export async function verifyLink(sendId: string, url: string, signature: string): Promise<boolean> {
  const expected = Buffer.from(mac(await secret(), sendId, url));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Synchronous signer for a batch (renders many links with one secret lookup). */
export async function linkSigner(): Promise<(sendId: string, url: string) => string> {
  const key = await secret();
  return (sendId, url) => mac(key, sendId, url);
}
