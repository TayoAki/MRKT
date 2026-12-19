/**
 * Unit tests for social request building (no network, no database).
 * Run: npx tsx --conditions=react-server --tsconfig ./tsconfig.json --test src/server/social/networks.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blueskyFacets,
  buildBlueskyPost,
  buildMastodonStatus,
  buildWebhookPayload,
  mastodonHandle,
  mastodonVerify,
  normalizeInstance,
  normalizeService,
  normalizeWebhookUrl,
  publishBluesky,
  publishMastodon,
  publishTo,
  sendWebhook,
  SocialError,
  type FetchLike,
} from "./networks";
import { announcementText, nextOccurrence } from "./service";
import { graphemeCount } from "@/components/app-pages/social/config";
import { fromWall, toWall, visibleRange, wallDate, startOfWeek, isPastSlot, nextSlot, parseDayKey } from "@/components/app-pages/social/dates";

type Call = { url: string; init?: RequestInit };
function fakeFetch(responses: Array<(c: Call) => Response>): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  let i = 0;
  return {
    calls,
    fetch: async (url, init) => {
      const c = { url, init };
      calls.push(c);
      const r = responses[Math.min(i++, responses.length - 1)];
      return r(c);
    },
  };
}
const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
const bytes = (s: string) => new TextEncoder().encode(s);

test("bluesky link facets use UTF-8 byte offsets and strip trailing punctuation", () => {
  const text = "Café 👇 read https://northwind.studio/blog/one-record. #OneRecord";
  const facets = blueskyFacets(text);
  assert.equal(facets.length, 2);
  const link = facets[0];
  assert.deepEqual(link.features, [{ $type: "app.bsky.richtext.facet#link", uri: "https://northwind.studio/blog/one-record" }]);
  const b = bytes(text);
  const slice = new TextDecoder().decode(b.slice(link.index.byteStart, link.index.byteEnd));
  assert.equal(slice, "https://northwind.studio/blog/one-record");
  const tag = facets[1];
  assert.deepEqual(tag.features, [{ $type: "app.bsky.richtext.facet#tag", tag: "OneRecord" }]);
  assert.equal(new TextDecoder().decode(b.slice(tag.index.byteStart, tag.index.byteEnd)), "#OneRecord");
});

test("bluesky url inside parentheses keeps balanced parens only", () => {
  const facets = blueskyFacets("See (https://example.com/a_(b)) now");
  assert.equal((facets[0].features[0] as { uri: string }).uri, "https://example.com/a_(b)");
});

test("bluesky post record: text, createdAt, facets; 300-grapheme limit counts emoji as one", () => {
  const rec = buildBlueskyPost("  Hello https://x.example  ", new Date("2026-12-18T09:00:00Z"));
  assert.equal(rec.$type, "app.bsky.feed.post");
  assert.equal(rec.text, "Hello https://x.example");
  assert.equal(rec.createdAt, "2026-12-18T09:00:00.000Z");
  assert.equal(rec.facets?.length, 1);
  const family = "👨‍👩‍👧‍👦".repeat(300);
  assert.equal(graphemeCount(family), 300);
  assert.doesNotThrow(() => buildBlueskyPost(family, new Date()));
  assert.throws(() => buildBlueskyPost(family + "!", new Date()), (e: unknown) => e instanceof SocialError && e.kind === "invalid");
  assert.throws(() => buildBlueskyPost("   ", new Date()), (e: unknown) => e instanceof SocialError && e.kind === "invalid");
});

test("publishBluesky: createSession then createRecord, returns bsky.app URL", async () => {
  const { fetch, calls } = fakeFetch([
    () => json(200, { accessJwt: "jwt-1", refreshJwt: "r", did: "did:plc:abc", handle: "ana.bsky.social" }),
    () => json(200, { uri: "at://did:plc:abc/app.bsky.feed.post/3kxyz", cid: "bafy" }),
  ]);
  const res = await publishBluesky(
    { identifier: "ana.bsky.social", appPassword: "aaaa-bbbb-cccc-dddd", service: "https://bsky.social" },
    "Hi https://northwind.studio",
    fetch,
    new Date("2026-12-18T09:00:00Z"),
  );
  assert.equal(res.externalUrl, "https://bsky.app/profile/ana.bsky.social/post/3kxyz");
  assert.equal(calls[0].url, "https://bsky.social/xrpc/com.atproto.server.createSession");
  assert.equal(calls[0].init?.method, "POST");
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)), { identifier: "ana.bsky.social", password: "aaaa-bbbb-cccc-dddd" });
  assert.equal(calls[1].url, "https://bsky.social/xrpc/com.atproto.repo.createRecord");
  assert.equal((calls[1].init?.headers as Record<string, string>).authorization, "Bearer jwt-1");
  const body = JSON.parse(String(calls[1].init?.body));
  assert.equal(body.repo, "did:plc:abc");
  assert.equal(body.collection, "app.bsky.feed.post");
  assert.equal(body.record.text, "Hi https://northwind.studio");
  assert.equal(body.record.createdAt, "2026-12-18T09:00:00.000Z");
  assert.equal(body.record.facets[0].features[0].uri, "https://northwind.studio");
});

test("publishBluesky error kinds: 401 auth, 2FA auth, 502 transient, network transient, 400 invalid", async () => {
  const creds = { identifier: "a", appPassword: "b", service: "https://bsky.social" };
  const kinds: string[] = [];
  for (const responses of [
    [() => json(401, { error: "AuthenticationRequired", message: "Invalid identifier or password" })],
    [() => json(401, { error: "AuthFactorTokenRequired" })],
    [() => json(502, {})],
    [() => { throw new TypeError("fetch failed"); }],
    [() => json(200, { accessJwt: "j", did: "did:plc:x", handle: "a" }), () => json(400, { error: "InvalidRequest", message: "Record/text must not be longer than 300 graphemes" })],
  ] as Array<Array<(c: Call) => Response>>) {
    const { fetch } = fakeFetch(responses);
    try {
      await publishBluesky(creds, "hello", fetch);
      kinds.push("ok");
    } catch (e) {
      kinds.push(e instanceof SocialError ? e.kind : "other");
    }
  }
  assert.deepEqual(kinds, ["auth", "auth", "transient", "transient", "invalid"]);
});

test("normalizers", () => {
  assert.equal(normalizeService(""), "https://bsky.social");
  assert.equal(normalizeService("pds.example.com/"), "https://pds.example.com");
  assert.equal(normalizeInstance("mastodon.social"), "https://mastodon.social");
  assert.equal(normalizeInstance("https://fosstodon.org/@ana"), "https://fosstodon.org");
  assert.throws(() => normalizeWebhookUrl("ftp://x"));
  assert.throws(() => normalizeWebhookUrl("not a url"));
  assert.equal(normalizeWebhookUrl("https://hooks.slack.com/services/T/B/X"), "https://hooks.slack.com/services/T/B/X");
});

test("mastodon status request: bearer token, idempotency key, JSON body", () => {
  const req = buildMastodonStatus({ instance: "https://mastodon.social", token: "tok" }, " Hello fediverse ", "mrkt-post-1");
  assert.equal(req.url, "https://mastodon.social/api/v1/statuses");
  assert.equal(req.init.method, "POST");
  assert.equal(req.init.headers.authorization, "Bearer tok");
  assert.equal(req.init.headers["idempotency-key"], "mrkt-post-1");
  assert.deepEqual(JSON.parse(req.init.body), { status: "Hello fediverse", visibility: "public" });
});

test("mastodon publish + verify responses", async () => {
  let f = fakeFetch([() => json(200, { id: "1", url: "https://mastodon.social/@ana/1", uri: "x" })]);
  assert.deepEqual(await publishMastodon({ instance: "https://mastodon.social", token: "t" }, "hi", "k", f.fetch), { externalUrl: "https://mastodon.social/@ana/1" });
  for (const [status, kind] of [[401, "auth"], [403, "auth"], [422, "invalid"], [429, "transient"], [503, "transient"]] as const) {
    f = fakeFetch([() => json(status, { error: "Validation failed: Text character limit of 500 exceeded" })]);
    await assert.rejects(publishMastodon({ instance: "https://m.example", token: "t" }, "hi", "k", f.fetch), (e: unknown) => e instanceof SocialError && e.kind === kind);
  }
  f = fakeFetch([() => json(200, { id: "9", username: "ana", acct: "ana", display_name: "Ana Ruiz", url: "https://mastodon.social/@ana" })]);
  const acct = await mastodonVerify("https://mastodon.social", "tok", f.fetch);
  assert.equal(f.calls[0].url, "https://mastodon.social/api/v1/accounts/verify_credentials");
  assert.equal((f.calls[0].init?.headers as Record<string, string>).authorization, "Bearer tok");
  assert.equal(acct.displayName, "Ana Ruiz");
  assert.equal(mastodonHandle("https://mastodon.social", acct), "@ana@mastodon.social");
});

test("webhook payload and delivery", async () => {
  const p = buildWebhookPayload({ text: "New post: https://northwind.studio/blog/x!", scheduledAt: new Date("2026-12-18T09:00:00Z"), channel: "Team Slack", id: "p1", tag: "Blog" });
  assert.deepEqual(p, { text: "New post: https://northwind.studio/blog/x!", scheduledAt: "2026-12-18T09:00:00.000Z", channel: "Team Slack", url: "https://northwind.studio/blog/x", id: "p1", tag: "Blog" });
  let f = fakeFetch([() => new Response("ok", { status: 200, headers: { "content-type": "text/plain" } })]);
  assert.deepEqual(await sendWebhook("https://hooks.example/x", p, f.fetch), { status: 200, externalUrl: null });
  assert.equal(f.calls[0].init?.method, "POST");
  assert.equal((f.calls[0].init?.headers as Record<string, string>)["content-type"], "application/json");
  f = fakeFetch([() => json(201, { url: "https://social.example/p/1" })]);
  assert.equal((await sendWebhook("https://hooks.example/x", p, f.fetch)).externalUrl, "https://social.example/p/1");
  for (const [status, kind] of [[404, "auth"], [410, "auth"], [400, "invalid"], [500, "transient"]] as const) {
    f = fakeFetch([() => new Response("no_service", { status })]);
    await assert.rejects(sendWebhook("https://hooks.example/x", p, f.fetch), (e: unknown) => e instanceof SocialError && e.kind === kind);
  }
});

test("publishTo refuses networks that need an API app", async () => {
  await assert.rejects(
    publishTo({ network: "linkedin", credentials: {}, channelName: "x", post: { id: "1", text: "hi", scheduledAt: new Date(), tag: null } }),
    (e: unknown) => e instanceof SocialError && e.kind === "invalid" && /API app/.test(e.message),
  );
});

test("announcement text fits each network's limit and keeps the link", () => {
  const link = "http://localhost:3000/blog/six-tools-one-record";
  const title = "Six tools, one customer record";
  const excerpt = "How we moved Northwind's whole marketing stack into one place in a weekend. ".repeat(8);
  const short = announcementText({ title, excerpt: "Short.", link }, "bluesky", 300);
  assert.equal(short, `${title}\n\nShort.\n\n${link}`);
  for (const [net, limit] of [["bluesky", 300], ["x", 280], ["mastodon", 500]] as const) {
    const t = announcementText({ title, excerpt, link }, net, limit);
    assert.ok([...t].length <= limit, `${net}: ${[...t].length}`);
    assert.ok(t.endsWith(link));
    assert.ok(t.startsWith(title));
    assert.ok(t.includes("…"));
  }
});

test("repeat: next occurrence keeps wall-clock time across DST and month ends", () => {
  // 9:00 Berlin on Sat Mar 28 2026 (UTC+1) → next day 9:00 Berlin is UTC+2 (DST starts Mar 29).
  const at = new Date("2026-03-28T08:00:00Z");
  assert.equal(nextOccurrence(at, "day", "Europe/Berlin", at).toISOString(), "2026-03-29T07:00:00.000Z");
  assert.equal(nextOccurrence(new Date("2026-01-31T09:00:00Z"), "month", "UTC", new Date("2026-01-31T10:00:00Z")).toISOString(), "2026-02-28T09:00:00.000Z");
  // Skips ahead past `after`.
  assert.equal(nextOccurrence(new Date("2026-12-01T09:00:00Z"), "week", "UTC", new Date("2026-12-20T00:00:00Z")).toISOString(), "2026-12-22T09:00:00.000Z");
});


test("calendar wall dates follow the workspace time zone", () => {
  const tz = "America/Los_Angeles";
  const real = new Date("2026-12-19T02:39:00Z"); // Fri Dec 18, 18:39 in LA
  const w = toWall(real, tz);
  assert.equal(w.toISOString(), "2026-12-18T18:39:00.000Z");
  assert.equal(fromWall(wallDate(2026, 11, 18, 9), tz).toISOString(), "2026-12-18T17:00:00.000Z");
  assert.equal(startOfWeek(w).toISOString(), "2026-12-14T00:00:00.000Z");
  const r = visibleRange("week", w);
  assert.equal(fromWall(r.from, tz).toISOString(), "2026-12-14T08:00:00.000Z");
  assert.equal(fromWall(r.to, tz).toISOString(), "2026-12-21T08:00:00.000Z");
  assert.equal(isPastSlot(wallDate(2026, 11, 18, 18), 18, w), false); // current hour stays open
  assert.equal(isPastSlot(wallDate(2026, 11, 18, 17), 17, w), true);
  assert.equal(nextSlot(w).toISOString(), "2026-12-18T19:00:00.000Z");
  assert.equal(parseDayKey("2026-02-30"), null);
  assert.equal(parseDayKey("2026-12-19")?.toISOString(), "2026-12-19T00:00:00.000Z");
  // DST: Berlin 9:00 on both sides of the spring change
  assert.equal(fromWall(wallDate(2026, 2, 28, 9), "Europe/Berlin").toISOString(), "2026-03-28T08:00:00.000Z");
  assert.equal(fromWall(wallDate(2026, 2, 30, 9), "Europe/Berlin").toISOString(), "2026-03-30T07:00:00.000Z");
});
