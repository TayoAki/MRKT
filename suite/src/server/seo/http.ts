import "server-only";
import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import zlib from "node:zlib";

/**
 * Minimal HTTP client for the site audit crawler.
 *
 * - Never follows redirects on its own (the crawler records redirect chains hop by hop).
 * - SSRF guard: every connection resolves the host itself and refuses private, loopback,
 *   link-local and other non-public addresses, unless the host is trusted (the workspace's
 *   own site domain) or `MRKT_AUDIT_ALLOW_PRIVATE=true` is set (local development). Because
 *   the check runs inside the socket's DNS lookup, a host cannot pass the check and then
 *   connect somewhere else (DNS rebinding).
 * - Hard limits: timeout per request and a maximum body size.
 */

export const USER_AGENT = "MRKT-Audit/1.0 (+site audit)";

export type HostPolicy = {
  /** Allow private / loopback addresses for every host (MRKT_AUDIT_ALLOW_PRIVATE=true). */
  allowPrivate: boolean;
  /** Hostnames allowed to resolve to private addresses (the configured site domain). */
  trustedHosts: Set<string>;
};

export class BlockedHostError extends Error {
  constructor(host: string) {
    super(`${host} resolves to a private network address, which the audit does not crawl`);
    this.name = "BlockedHostError";
  }
}

const BLOCKED = new net.BlockList();
for (const [addr, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  BLOCKED.addSubnet(addr, prefix, "ipv4");
}
for (const [addr, prefix] of [
  ["::", 128],
  ["::1", 128],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
  ["2001:db8::", 32],
  ["64:ff9b::", 96],
] as const) {
  BLOCKED.addSubnet(addr, prefix, "ipv6");
}

/** True for addresses that are not on the public internet. */
export function isPrivateAddress(address: string): boolean {
  const family = net.isIP(address);
  if (family === 4) return BLOCKED.check(address, "ipv4");
  if (family === 6) {
    const mapped = address.toLowerCase().match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return BLOCKED.check(mapped[1], "ipv4");
    return BLOCKED.check(address, "ipv6");
  }
  return true;
}

export function hostTrusted(host: string, policy: HostPolicy): boolean {
  return policy.allowPrivate || policy.trustedHosts.has(host.toLowerCase().replace(/^\[|\]$/g, ""));
}

/** Throws BlockedHostError when the URL's host is (or resolves to) a non-public address. */
export async function assertPublicHost(url: URL, policy: HostPolicy): Promise<void> {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (hostTrusted(host, policy)) return;
  if (net.isIP(host)) {
    if (isPrivateAddress(host)) throw new BlockedHostError(host);
    return;
  }
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new BlockedHostError(host);
  }
  const addresses = await dns.promises.lookup(host, { all: true });
  if (!addresses.length || addresses.some((a) => isPrivateAddress(a.address))) throw new BlockedHostError(host);
}

type LookupCb = (err: NodeJS.ErrnoException | null, address: string | dns.LookupAddress[], family?: number) => void;

/** A `lookup` for http.request that applies the policy to the addresses it connects to. */
function guardedLookup(policy: HostPolicy) {
  return (hostname: string, options: dns.LookupOptions, callback: LookupCb) => {
    dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
      if (err) return callback(err, "", 4);
      const list = addresses as dns.LookupAddress[];
      if (!list.length) return callback(Object.assign(new Error(`No address for ${hostname}`), { code: "ENOTFOUND" }), "", 4);
      if (!hostTrusted(hostname, policy) && list.some((a) => isPrivateAddress(a.address))) {
        return callback(new BlockedHostError(hostname) as NodeJS.ErrnoException, "", 4);
      }
      if (options.all) return callback(null, list);
      return callback(null, list[0].address, list[0].family);
    });
  };
}

export type HttpResult = {
  url: string;
  status: number;
  statusText: string;
  headers: http.IncomingHttpHeaders;
  /** Absolute redirect target for 3xx responses with a Location header. */
  location: string | null;
  contentType: string;
  /** Decoded text body (when requested with `read`). */
  body: string | null;
  /** Milliseconds until the response headers arrived (server response time). */
  ms: number;
};

export type RequestOptions = {
  method?: "GET" | "HEAD";
  policy: HostPolicy;
  timeoutMs?: number;
  maxBytes?: number;
  /** Read and decode the body: "html" only for HTML responses, "text" for any 2xx response. */
  read?: "html" | "text";
};

function decompress(res: http.IncomingMessage): NodeJS.ReadableStream {
  const enc = String(res.headers["content-encoding"] ?? "").toLowerCase();
  if (enc === "gzip" || enc === "x-gzip") return res.pipe(zlib.createGunzip());
  if (enc === "deflate") return res.pipe(zlib.createInflate());
  if (enc === "br") return res.pipe(zlib.createBrotliDecompress());
  return res;
}

function charsetOf(contentType: string): string {
  const m = contentType.match(/charset\s*=\s*"?([\w-]+)"?/i);
  const cs = m?.[1]?.toLowerCase() ?? "utf-8";
  try {
    new TextDecoder(cs);
    return cs;
  } catch {
    return "utf-8";
  }
}

export function isHtml(contentType: string): boolean {
  return /text\/html|application\/xhtml\+xml/i.test(contentType);
}

/** One HTTP request, no redirects followed. Rejects on network errors, timeouts and blocked hosts. */
export async function request(target: string | URL, opts: RequestOptions): Promise<HttpResult> {
  const url = typeof target === "string" ? new URL(target) : target;
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error(`Unsupported protocol ${url.protocol}`);
  await assertPublicHost(url, opts.policy);
  const method = opts.method ?? "GET";
  const timeoutMs = opts.timeoutMs ?? 10_000;
  const maxBytes = opts.maxBytes ?? 3_000_000;
  const mod = url.protocol === "https:" ? https : http;
  const started = performance.now();

  return new Promise<HttpResult>((resolve, reject) => {
    let settled = false;
    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      req.destroy();
      reject(err);
    };
    const timer = setTimeout(() => fail(new Error(`Timed out after ${Math.round(timeoutMs / 1000)} s`)), timeoutMs);

    const req = mod.request(
      url,
      {
        method,
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
          "Accept-Encoding": "gzip, deflate, br",
          "Accept-Language": "en;q=0.9, *;q=0.5",
        },
        lookup: guardedLookup(opts.policy) as unknown as typeof dns.lookup,
        // Keep sockets short-lived; the crawler talks to one host with a small concurrency.
        agent: false,
      },
      (res) => {
        const ms = Math.round(performance.now() - started);
        const status = res.statusCode ?? 0;
        const contentType = String(res.headers["content-type"] ?? "");
        const loc = res.headers.location;
        let location: string | null = null;
        if (status >= 300 && status < 400 && loc) {
          try {
            location = new URL(loc, url).toString();
          } catch {
            location = null;
          }
        }
        const base = { url: url.toString(), status, statusText: res.statusMessage ?? "", headers: res.headers, location, contentType, ms };
        const wantBody =
          method === "GET" && !!opts.read && status >= 200 && status < 300 && (opts.read === "text" || isHtml(contentType));
        if (!wantBody) {
          res.resume();
          settled = true;
          clearTimeout(timer);
          res.destroy();
          resolve({ ...base, body: null });
          return;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        let stream: NodeJS.ReadableStream;
        try {
          stream = decompress(res);
        } catch (err) {
          fail(err as Error);
          return;
        }
        const finish = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          const buf = Buffer.concat(chunks);
          let body: string;
          try {
            body = new TextDecoder(charsetOf(contentType)).decode(buf);
          } catch {
            body = buf.toString("utf8");
          }
          resolve({ ...base, body });
        };
        stream.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > maxBytes) {
            // Keep what we have: large pages are still parsed, just truncated.
            chunks.push(chunk.subarray(0, Math.max(0, chunk.length - (size - maxBytes))));
            finish();
            res.destroy();
            return;
          }
          chunks.push(chunk);
        });
        stream.on("end", finish);
        stream.on("error", (err: Error) => (chunks.length ? finish() : fail(err)));
      },
    );
    req.on("error", (err) => fail(err));
    req.end();
  });
}

export type FollowResult = {
  /** Every URL requested, in order; more than one entry means the start URL redirected. */
  chain: { url: string; status: number }[];
  final: HttpResult;
};

/** GET/HEAD following up to `maxRedirects` redirects manually (each hop passes the SSRF guard). */
export async function follow(start: string, opts: RequestOptions & { maxRedirects?: number }): Promise<FollowResult> {
  const chain: { url: string; status: number }[] = [];
  let current = start;
  const max = opts.maxRedirects ?? 5;
  for (let hop = 0; ; hop++) {
    const res = await request(current, opts);
    chain.push({ url: res.url, status: res.status });
    if (res.status >= 300 && res.status < 400 && res.location && hop < max) {
      if (chain.some((c) => c.url === res.location)) return { chain, final: res }; // redirect loop
      current = res.location;
      continue;
    }
    return { chain, final: res };
  }
}

/** Human message for a request error. */
export function errorMessage(err: unknown): string {
  if (err instanceof BlockedHostError) return err.message;
  const e = err as NodeJS.ErrnoException;
  if (e?.code === "ENOTFOUND" || e?.code === "EAI_AGAIN") return "Domain not found";
  if (e?.code === "ECONNREFUSED") return "Connection refused";
  if (e?.code === "ECONNRESET") return "Connection reset";
  if (e?.code === "CERT_HAS_EXPIRED") return "TLS certificate expired";
  if (e?.code && /CERT|SSL|TLS/i.test(e.code)) return "TLS certificate error";
  return e?.message || "Request failed";
}
