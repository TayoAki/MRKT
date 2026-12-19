import "server-only";
import { graphemeCount, NETWORKS, type Network } from "@/components/app-pages/social/config";

/*
 * Network clients for social publishing: Bluesky (AT Protocol XRPC), Mastodon (REST) and plain
 * webhooks. Every function takes an optional `fetchImpl` so request building can be unit-tested.
 *
 * Errors are `SocialError`s with a kind:
 *   auth       credentials rejected or endpoint gone → mark the channel needs_reconnect, don't retry
 *   invalid    the network refused this post (too long, bad request) → fail the post, don't retry
 *   transient  network trouble, timeouts, rate limits, 5xx → retry through the job queue
 */

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;
export type ErrorKind = "auth" | "invalid" | "transient";

export class SocialError extends Error {
  constructor(
    public kind: ErrorKind,
    message: string,
    public status?: number,
  ) {
    super(message);
    this.name = "SocialError";
  }
}

const TIMEOUT_MS = 15_000;
const USER_AGENT = "MRKT-Social/1.0";

async function send(fetchImpl: FetchLike, url: string, init: RequestInit, what: string): Promise<Response> {
  try {
    return await fetchImpl(url, { ...init, signal: init.signal ?? AbortSignal.timeout(TIMEOUT_MS) });
  } catch (err) {
    const reason = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError") ? "timed out" : "couldn't be reached";
    throw new SocialError("transient", `${what} ${reason}.`);
  }
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
  try {
    const data = (await res.json()) as unknown;
    return data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const str = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined);

/** Maps an HTTP failure to an error kind. */
function kindFor(status: number): ErrorKind {
  if (status === 401 || status === 403) return "auth";
  if (status === 408 || status === 425 || status === 429 || status >= 500) return "transient";
  return "invalid";
}

/* ------------------------------------------------------------------ */
/* Links                                                               */
/* ------------------------------------------------------------------ */

const URL_RE = /https?:\/\/[^\s<>"'`]+/g;

/** Trims trailing punctuation (and an unbalanced closing paren) off a detected URL. */
function cleanUrl(raw: string): string {
  let url = raw.replace(/[.,;:!?'"]+$/, "");
  if (url.endsWith(")") && (url.match(/\(/g)?.length ?? 0) < (url.match(/\)/g)?.length ?? 0)) url = url.slice(0, -1);
  return url;
}

export function findUrls(text: string): Array<{ url: string; index: number }> {
  const out: Array<{ url: string; index: number }> = [];
  for (const m of text.matchAll(URL_RE)) {
    const url = cleanUrl(m[0]);
    try {
      new URL(url);
      out.push({ url, index: m.index ?? 0 });
    } catch {
      /* not a URL */
    }
  }
  return out;
}

export function firstUrl(text: string): string | null {
  return findUrls(text)[0]?.url ?? null;
}

/* ------------------------------------------------------------------ */
/* Bluesky                                                             */
/* ------------------------------------------------------------------ */

export type BlueskyCreds = { identifier: string; appPassword: string; service: string; did?: string; handle?: string };

export const BLUESKY_DEFAULT_SERVICE = "https://bsky.social";

/** Normalizes a PDS URL ("bsky.social" → "https://bsky.social"). Throws on anything but http(s). */
export function normalizeService(input?: string | null): string {
  const raw = (input ?? "").trim() || BLUESKY_DEFAULT_SERVICE;
  const url = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `https://${raw}`);
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Use an https:// service URL.");
  return url.origin;
}

/** "@ana.bsky.social" → "ana.bsky.social" (emails and DIDs pass through). */
export function normalizeIdentifier(input: string): string {
  return input.trim().replace(/^@/, "");
}

type Facet = {
  index: { byteStart: number; byteEnd: number };
  features: Array<{ $type: "app.bsky.richtext.facet#link"; uri: string } | { $type: "app.bsky.richtext.facet#tag"; tag: string }>;
};

const encoder = new TextEncoder();
/** "#tag" at the start or after whitespace; letters, digits, underscores, at least one letter. */
const HASHTAG_RE = new RegExp("(^|\\s)#([\\p{L}\\p{N}_]*\\p{L}[\\p{L}\\p{N}_]*)", "gu");
const byteLen = (s: string) => encoder.encode(s).length;

/** Rich-text facets for links and #hashtags, with UTF-8 byte offsets as the AT Protocol requires. */
export function blueskyFacets(text: string): Facet[] {
  const facets: Facet[] = [];
  for (const { url, index } of findUrls(text)) {
    const byteStart = byteLen(text.slice(0, index));
    facets.push({ index: { byteStart, byteEnd: byteStart + byteLen(url) }, features: [{ $type: "app.bsky.richtext.facet#link", uri: url }] });
  }
  for (const m of text.matchAll(HASHTAG_RE)) {
    const tag = m[2];
    if (graphemeCount(tag) > 64) continue;
    const start = (m.index ?? 0) + m[1].length;
    const byteStart = byteLen(text.slice(0, start));
    facets.push({ index: { byteStart, byteEnd: byteStart + byteLen(`#${tag}`) }, features: [{ $type: "app.bsky.richtext.facet#tag", tag }] });
  }
  return facets.sort((a, b) => a.index.byteStart - b.index.byteStart);
}

export const BLUESKY_LIMIT = NETWORKS.bluesky.limit;

/** The `app.bsky.feed.post` record for a text post. Throws `invalid` over 300 graphemes. */
export function buildBlueskyPost(text: string, createdAt: Date) {
  const body = text.trim();
  if (!body) throw new SocialError("invalid", "The post is empty.");
  const n = graphemeCount(body);
  if (n > BLUESKY_LIMIT) throw new SocialError("invalid", `The post is ${n} characters; Bluesky allows ${BLUESKY_LIMIT}. Shorten it and reschedule.`);
  const facets = blueskyFacets(body);
  return {
    $type: "app.bsky.feed.post" as const,
    text: body,
    createdAt: createdAt.toISOString(),
    ...(facets.length ? { facets } : {}),
  };
}

/** at://did:plc:x/app.bsky.feed.post/3kabc → https://bsky.app/profile/<handle>/post/3kabc */
export function blueskyPostUrl(uri: string, handleOrDid: string): string {
  const rkey = uri.split("/").pop() ?? "";
  return `https://bsky.app/profile/${handleOrDid}/post/${rkey}`;
}

export type BlueskySession = { accessJwt: string; did: string; handle: string };

export async function blueskyCreateSession(creds: Pick<BlueskyCreds, "identifier" | "appPassword" | "service">, fetchImpl: FetchLike = fetch): Promise<BlueskySession> {
  const res = await send(
    fetchImpl,
    `${creds.service}/xrpc/com.atproto.server.createSession`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": USER_AGENT },
      body: JSON.stringify({ identifier: creds.identifier, password: creds.appPassword }),
    },
    "Bluesky",
  );
  const data = await readJson(res);
  if (!res.ok) {
    const code = str(data.error);
    if (res.status === 401 || code === "AuthenticationRequired" || code === "AuthFactorTokenRequired" || code === "AccountTakedown") {
      const msg =
        code === "AuthFactorTokenRequired"
          ? "Bluesky asked for a sign-in code. Use an app password (Settings → Privacy and security → App passwords), not your account password."
          : "Bluesky rejected the handle or app password.";
      throw new SocialError("auth", msg, res.status);
    }
    const kind = kindFor(res.status);
    throw new SocialError(kind, `Bluesky sign-in failed (${res.status}${str(data.message) ? `: ${str(data.message)}` : ""}).`, res.status);
  }
  const accessJwt = str(data.accessJwt);
  const did = str(data.did);
  if (!accessJwt || !did) throw new SocialError("transient", "Bluesky returned an unexpected sign-in response.");
  return { accessJwt, did, handle: str(data.handle) ?? creds.identifier };
}

export async function blueskyProfile(service: string, session: BlueskySession, fetchImpl: FetchLike = fetch): Promise<{ displayName: string | null; handle: string }> {
  const res = await send(
    fetchImpl,
    `${service}/xrpc/app.bsky.actor.getProfile?actor=${encodeURIComponent(session.did)}`,
    { headers: { authorization: `Bearer ${session.accessJwt}`, "user-agent": USER_AGENT } },
    "Bluesky",
  );
  if (!res.ok) return { displayName: null, handle: session.handle };
  const data = await readJson(res);
  return { displayName: str(data.displayName) ?? null, handle: str(data.handle) ?? session.handle };
}

export async function publishBluesky(creds: BlueskyCreds, text: string, fetchImpl: FetchLike = fetch, now = new Date()): Promise<{ externalUrl: string }> {
  const record = buildBlueskyPost(text, now);
  const session = await blueskyCreateSession(creds, fetchImpl);
  const res = await send(
    fetchImpl,
    `${creds.service}/xrpc/com.atproto.repo.createRecord`,
    {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${session.accessJwt}`, "user-agent": USER_AGENT },
      body: JSON.stringify({ repo: session.did, collection: "app.bsky.feed.post", record }),
    },
    "Bluesky",
  );
  const data = await readJson(res);
  if (!res.ok) {
    const kind = kindFor(res.status);
    const detail = str(data.message) ?? str(data.error);
    throw new SocialError(kind, `Bluesky didn't accept the post (${res.status}${detail ? `: ${detail}` : ""}).`, res.status);
  }
  const uri = str(data.uri);
  if (!uri) throw new SocialError("invalid", "Bluesky returned no post URI.");
  return { externalUrl: blueskyPostUrl(uri, session.handle || session.did) };
}

/* ------------------------------------------------------------------ */
/* Mastodon                                                            */
/* ------------------------------------------------------------------ */

export type MastodonCreds = { instance: string; token: string; acct?: string; maxChars?: string };

/** "mastodon.social" or "https://mastodon.social/@ana" → "https://mastodon.social". */
export function normalizeInstance(input: string): string {
  const raw = input.trim();
  if (!raw) throw new Error("Enter your Mastodon instance, e.g. mastodon.social.");
  const url = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `https://${raw}`);
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Use an https:// instance URL.");
  return url.origin;
}

export type MastodonAccount = { id: string; username: string; acct: string; displayName: string; url: string | null };

export async function mastodonVerify(instance: string, token: string, fetchImpl: FetchLike = fetch): Promise<MastodonAccount> {
  const res = await send(
    fetchImpl,
    `${instance}/api/v1/accounts/verify_credentials`,
    { headers: { authorization: `Bearer ${token}`, accept: "application/json", "user-agent": USER_AGENT } },
    "Mastodon",
  );
  const data = await readJson(res);
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) throw new SocialError("auth", "Mastodon rejected the access token. Check it has the read:accounts and write:statuses scopes.", res.status);
    if (res.status === 404) throw new SocialError("invalid", "That doesn't look like a Mastodon instance (no /api/v1/accounts endpoint).", 404);
    throw new SocialError(kindFor(res.status), `Mastodon returned ${res.status}${str(data.error) ? `: ${str(data.error)}` : ""}.`, res.status);
  }
  const username = str(data.username);
  if (!username) throw new SocialError("invalid", "That doesn't look like a Mastodon account response.");
  return {
    id: String(data.id ?? ""),
    username,
    acct: str(data.acct) ?? username,
    displayName: str(data.display_name) ?? username,
    url: str(data.url) ?? null,
  };
}

/** The instance's post length limit (best effort; null when unknown). */
export async function mastodonMaxChars(instance: string, fetchImpl: FetchLike = fetch): Promise<number | null> {
  try {
    const res = await send(fetchImpl, `${instance}/api/v2/instance`, { headers: { accept: "application/json", "user-agent": USER_AGENT } }, "Mastodon");
    if (!res.ok) return null;
    const data = await readJson(res);
    const conf = data.configuration as { statuses?: { max_characters?: unknown } } | undefined;
    const max = Number(conf?.statuses?.max_characters);
    return Number.isFinite(max) && max > 0 ? max : null;
  } catch {
    return null;
  }
}

/** "@ana@mastodon.social" */
export function mastodonHandle(instance: string, account: Pick<MastodonAccount, "acct">): string {
  return account.acct.includes("@") ? `@${account.acct}` : `@${account.acct}@${new URL(instance).host}`;
}

/** Request for POST /api/v1/statuses. The idempotency key makes queue retries safe. */
export function buildMastodonStatus(creds: Pick<MastodonCreds, "instance" | "token">, text: string, idempotencyKey: string) {
  const body = text.trim();
  if (!body) throw new SocialError("invalid", "The post is empty.");
  return {
    url: `${creds.instance}/api/v1/statuses`,
    init: {
      method: "POST",
      headers: {
        authorization: `Bearer ${creds.token}`,
        "content-type": "application/json",
        accept: "application/json",
        "idempotency-key": idempotencyKey,
        "user-agent": USER_AGENT,
      },
      body: JSON.stringify({ status: body, visibility: "public" }),
    } satisfies RequestInit,
  };
}

export async function publishMastodon(creds: MastodonCreds, text: string, idempotencyKey: string, fetchImpl: FetchLike = fetch): Promise<{ externalUrl: string | null }> {
  const req = buildMastodonStatus(creds, text, idempotencyKey);
  const res = await send(fetchImpl, req.url, req.init, "Mastodon");
  const data = await readJson(res);
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) throw new SocialError("auth", "Mastodon rejected the access token. Reconnect the channel.", res.status);
    const detail = str(data.error);
    throw new SocialError(kindFor(res.status), `Mastodon didn't accept the post (${res.status}${detail ? `: ${detail}` : ""}).`, res.status);
  }
  return { externalUrl: str(data.url) ?? str(data.uri) ?? null };
}

/* ------------------------------------------------------------------ */
/* Webhook                                                             */
/* ------------------------------------------------------------------ */

export function normalizeWebhookUrl(input: string): string {
  const raw = input.trim();
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Enter a full URL, starting with https://.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Webhook URLs must start with https:// or http://.");
  return url.toString();
}

export type WebhookPayload = {
  text: string;
  scheduledAt: string;
  channel: string;
  url: string | null;
  id?: string;
  tag?: string | null;
  test?: boolean;
};

export function buildWebhookPayload(input: { text: string; scheduledAt: Date; channel: string; id?: string; tag?: string | null; test?: boolean }): WebhookPayload {
  return {
    text: input.text,
    scheduledAt: input.scheduledAt.toISOString(),
    channel: input.channel,
    url: firstUrl(input.text),
    ...(input.id ? { id: input.id } : {}),
    ...(input.tag !== undefined ? { tag: input.tag } : {}),
    ...(input.test ? { test: true } : {}),
  };
}

/** POSTs the payload as JSON. A JSON response with a `url` field becomes the post's link. */
export async function sendWebhook(url: string, payload: WebhookPayload, fetchImpl: FetchLike = fetch): Promise<{ status: number; externalUrl: string | null }> {
  const res = await send(
    fetchImpl,
    url,
    {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": USER_AGENT },
      body: JSON.stringify(payload),
      redirect: "follow",
    },
    "The webhook",
  );
  if (!res.ok) {
    const body = (await res.text().catch(() => "")).trim().slice(0, 140);
    const gone = res.status === 404 || res.status === 410;
    const kind: ErrorKind = gone ? "auth" : kindFor(res.status);
    throw new SocialError(kind, `The webhook answered ${res.status}${body ? `: ${body}` : ""}.`, res.status);
  }
  let externalUrl: string | null = null;
  if ((res.headers.get("content-type") ?? "").includes("json")) {
    const data = await readJson(res);
    const u = str(data.url);
    if (u && /^https?:\/\//.test(u)) externalUrl = u;
  }
  return { status: res.status, externalUrl };
}

/* ------------------------------------------------------------------ */
/* Dispatch                                                            */
/* ------------------------------------------------------------------ */

export type PublishInput = {
  network: Network;
  credentials: Record<string, string>;
  channelName: string;
  post: { id: string; text: string; scheduledAt: Date; tag: string | null };
};

export async function publishTo(input: PublishInput, fetchImpl: FetchLike = fetch): Promise<{ externalUrl: string | null }> {
  const c = input.credentials;
  switch (input.network) {
    case "bluesky": {
      if (!c.identifier || !c.appPassword) throw new SocialError("auth", "The Bluesky channel has no app password stored.");
      return publishBluesky({ identifier: c.identifier, appPassword: c.appPassword, service: c.service || BLUESKY_DEFAULT_SERVICE }, input.post.text, fetchImpl);
    }
    case "mastodon": {
      if (!c.instance || !c.token) throw new SocialError("auth", "The Mastodon channel has no access token stored.");
      return publishMastodon({ instance: c.instance, token: c.token }, input.post.text, `mrkt-${input.post.id}`, fetchImpl);
    }
    case "webhook": {
      if (!c.url) throw new SocialError("auth", "The webhook channel has no URL stored.");
      const payload = buildWebhookPayload({ text: input.post.text, scheduledAt: input.post.scheduledAt, channel: input.channelName, id: input.post.id, tag: input.post.tag });
      const r = await sendWebhook(c.url, payload, fetchImpl);
      return { externalUrl: r.externalUrl };
    }
    default:
      throw new SocialError("invalid", `Publishing to ${NETWORKS[input.network]?.label ?? input.network} needs an API app, which isn't configured in this install.`);
  }
}
