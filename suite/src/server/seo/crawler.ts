import "server-only";
import { parse, type HTMLElement } from "node-html-parser";
import { errorMessage, follow, isHtml, type HostPolicy } from "./http";
import { ISSUE_TYPES, type IssueType } from "./issues";

/**
 * Site audit crawler. Breadth-first over same-site links from a start URL, a few requests at a
 * time, up to `maxPages` pages. Records per-page facts, checks every internal link's status,
 * and derives issues (see ./issues.ts for the registry).
 *
 *   const result = await crawlSite({ startUrl, maxPages: 50, policy, onPage })
 */

export const TITLE_MAX = 60;
export const THIN_WORDS = 300;
export const SLOW_MS = 1000;

export type CrawledPage = {
  url: string;
  statusCode: number | null;
  title: string | null;
  metaDescription: string | null;
  h1Count: number | null;
  wordCount: number | null;
  images: number | null;
  imagesMissingAlt: number | null;
  responseMs: number | null;
  /** Fields used for issues only (not stored). */
  noindex: string | null;
  isHtml: boolean;
  redirectChain: string[] | null;
  error: string | null;
};

export type CrawlIssue = { type: IssueType; severity: "critical" | "warning" | "notice"; pageUrl: string; detail: string };

export type CrawlResult = {
  pages: CrawledPage[];
  issues: CrawlIssue[];
  avgResponseMs: number | null;
  /** True when the crawl stopped at `maxPages` with more pages left to visit. */
  truncated: boolean;
};

export type CrawlOptions = {
  startUrl: string;
  maxPages: number;
  policy: HostPolicy;
  concurrency?: number;
  /** Overall time budget; the crawl stops queueing new pages after it. */
  budgetMs?: number;
  /** Called after each page is fetched (in crawl order). */
  onPage?: (page: CrawledPage, crawled: number) => Promise<void> | void;
};

const ASSET_EXT =
  /\.(?:jpe?g|png|gif|webp|avif|svg|ico|bmp|tiff?|css|js|mjs|map|json|xml|rss|atom|txt|csv|pdf|docx?|xlsx?|pptx?|zip|gz|tgz|rar|7z|dmg|exe|apk|mp[34]|m4a|wav|ogg|webm|mov|avi|woff2?|ttf|otf|eot)$/i;

const SKIP_SCHEMES = /^(?:mailto|tel|sms|javascript|data|ftp|file|about|blob):/i;

function siteKey(host: string): string {
  return host.toLowerCase().replace(/^www\./, "");
}

/** Crawl identity of a URL: host (without www) + path. Query-only variants and fragments collapse. */
function pageKey(u: URL): string {
  return `${siteKey(u.host)}${u.pathname}`;
}

function shortPath(url: string): string {
  try {
    const u = new URL(url);
    return `${u.pathname}${u.search}`;
  } catch {
    return url;
  }
}

/* ------------------------------- robots.txt ------------------------------- */

type RobotsRules = { allow: string[]; disallow: string[] };

/** Minimal robots.txt support: the group for "mrkt-audit" if present, else "*"; longest match wins. */
export function parseRobots(text: string): RobotsRules {
  const groups: { agents: string[]; allow: string[]; disallow: string[] }[] = [];
  let current: (typeof groups)[number] | null = null;
  let lastWasAgent = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) continue;
    const idx = line.indexOf(":");
    if (idx < 0) continue;
    const field = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (field === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], allow: [], disallow: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!current) continue;
    if (field === "allow" && value) current.allow.push(value);
    if (field === "disallow" && value) current.disallow.push(value);
  }
  const mine = groups.find((g) => g.agents.some((a) => a !== "*" && "mrkt-audit".startsWith(a)));
  const any = groups.find((g) => g.agents.includes("*"));
  const g = mine ?? any;
  return { allow: g?.allow ?? [], disallow: g?.disallow ?? [] };
}

function robotsPattern(rule: string): RegExp {
  const anchored = rule.endsWith("$");
  const body = (anchored ? rule.slice(0, -1) : rule)
    .split("*")
    .map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${body}${anchored ? "$" : ""}`);
}

export function robotsAllows(rules: RobotsRules, pathAndQuery: string): boolean {
  let best: { len: number; allow: boolean } | null = null;
  for (const [list, allow] of [
    [rules.allow, true],
    [rules.disallow, false],
  ] as const) {
    for (const rule of list) {
      if (robotsPattern(rule).test(pathAndQuery) && (!best || rule.length > best.len || (rule.length === best.len && allow))) {
        best = { len: rule.length, allow };
      }
    }
  }
  return best ? best.allow : true;
}

/* --------------------------------- parsing -------------------------------- */

type Parsed = {
  title: string | null;
  metaDescription: string | null;
  robots: string | null;
  h1Count: number;
  wordCount: number;
  images: number;
  imagesMissingAlt: number;
  links: string[];
};

function clean(s: string | undefined | null): string | null {
  const v = (s ?? "").replace(/\s+/g, " ").trim();
  return v || null;
}

function parseHtml(html: string, pageUrl: URL): Parsed {
  const root = parse(html, { comment: false, blockTextElements: { script: false, style: false, noscript: false, pre: true } });
  const title = clean(root.querySelector("title")?.text);
  let metaDescription: string | null = null;
  let robots: string | null = null;
  for (const m of root.querySelectorAll("meta")) {
    const name = (m.getAttribute("name") ?? "").toLowerCase();
    if (name === "description" && metaDescription === null) metaDescription = clean(m.getAttribute("content")) ?? "";
    if ((name === "robots" || name === "googlebot") && /noindex|none/i.test(m.getAttribute("content") ?? "")) robots = `meta ${name}: ${clean(m.getAttribute("content"))}`;
  }
  const imgs = root.querySelectorAll("img");
  const baseHref = root.querySelector("base")?.getAttribute("href");
  let base = pageUrl;
  if (baseHref) {
    try {
      base = new URL(baseHref, pageUrl);
    } catch {
      /* keep the page URL */
    }
  }
  const links = new Set<string>();
  for (const a of root.querySelectorAll("a")) {
    const href = (a.getAttribute("href") ?? "").trim();
    if (!href || href.startsWith("#") || SKIP_SCHEMES.test(href)) continue;
    let u: URL;
    try {
      u = new URL(href, base);
    } catch {
      continue;
    }
    if (u.protocol !== "http:" && u.protocol !== "https:") continue;
    u.hash = "";
    links.add(u.toString());
  }
  const body: HTMLElement = root.querySelector("body") ?? root;
  for (const n of body.querySelectorAll("script, style, noscript, template, svg")) n.remove();
  const words = body.structuredText.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  return {
    title,
    metaDescription: metaDescription === "" ? null : metaDescription,
    robots,
    h1Count: root.querySelectorAll("h1").length,
    wordCount: words,
    images: imgs.length,
    imagesMissingAlt: imgs.filter((i) => !i.hasAttribute("alt")).length,
    links: [...links],
  };
}

/* --------------------------------- crawler -------------------------------- */

async function pool<T>(items: T[], size: number, fn: (item: T) => Promise<void>): Promise<void> {
  let i = 0;
  const workers = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) {
      const item = items[i++];
      await fn(item);
    }
  });
  await Promise.all(workers);
}

export async function crawlSite(opts: CrawlOptions): Promise<CrawlResult> {
  const concurrency = Math.max(1, Math.min(opts.concurrency ?? 4, 8));
  const maxPages = Math.max(1, opts.maxPages);
  const deadline = Date.now() + (opts.budgetMs ?? 5 * 60_000);
  const policy = opts.policy;

  const start = new URL(opts.startUrl);
  start.hash = "";
  const site = siteKey(start.host);
  const isInternal = (u: URL) => siteKey(u.host) === site && (u.protocol === "http:" || u.protocol === "https:");

  // robots.txt (best effort; a missing or failing file allows everything).
  const robots = await loadRobots(start, policy);

  const pages: CrawledPage[] = [];
  const statusByKey = new Map<string, { status: number | null; error: string | null }>();
  /** target key → { url, sources } for link checks. */
  const linkTargets = new Map<string, { url: string; sources: Set<string> }>();
  const seen = new Set<string>();
  const queue: string[] = [];
  let truncated = false;

  const enqueue = (url: string) => {
    let u: URL;
    try {
      u = new URL(url);
    } catch {
      return;
    }
    if (!isInternal(u) || ASSET_EXT.test(u.pathname)) return;
    const key = pageKey(u);
    if (seen.has(key)) return;
    if (!robotsAllows(robots, `${u.pathname}${u.search}`)) return;
    seen.add(key);
    queue.push(u.toString());
  };
  enqueue(start.toString());
  if (!queue.length) {
    // The start page itself is disallowed by robots.txt: crawl it anyway (the user asked for it).
    seen.add(pageKey(start));
    queue.push(start.toString());
  }

  let inFlight = 0;
  const visit = async (url: string): Promise<void> => {
    let page: CrawledPage;
    try {
      const { chain, final } = await follow(url, { policy, read: "html", timeoutMs: 10_000, maxRedirects: 6 });
      const first = chain[0];
      const redirected = chain.length > 1;
      const finalUrl = new URL(final.url);
      if (redirected) {
        // Record the redirecting URL itself; the destination is crawled as its own page.
        page = {
          url,
          statusCode: first.status,
          title: null,
          metaDescription: null,
          h1Count: null,
          wordCount: null,
          images: null,
          imagesMissingAlt: null,
          responseMs: final.ms,
          noindex: null,
          isHtml: false,
          redirectChain: chain.map((c) => c.url).concat(final.location && final.status >= 300 && final.status < 400 ? [final.location] : []),
          error: null,
        };
        statusByKey.set(pageKey(new URL(url)), { status: final.status, error: null });
        if (isInternal(finalUrl)) enqueue(final.url);
      } else {
        const html = final.body;
        const parsed = html !== null ? parseHtml(html, finalUrl) : null;
        const headerRobots = String(final.headers["x-robots-tag"] ?? "");
        page = {
          url,
          statusCode: final.status,
          title: parsed?.title ?? null,
          metaDescription: parsed?.metaDescription ?? null,
          h1Count: parsed?.h1Count ?? null,
          wordCount: parsed?.wordCount ?? null,
          images: parsed?.images ?? null,
          imagesMissingAlt: parsed?.imagesMissingAlt ?? null,
          responseMs: final.ms,
          noindex: /noindex|none/i.test(headerRobots) ? `X-Robots-Tag: ${headerRobots}` : (parsed?.robots ?? null),
          isHtml: parsed !== null && isHtml(final.contentType),
          redirectChain: null,
          error: null,
        };
        statusByKey.set(pageKey(new URL(url)), { status: final.status, error: null });
        if (parsed) {
          for (const link of parsed.links) {
            const lu = new URL(link);
            if (!isInternal(lu) || ASSET_EXT.test(lu.pathname)) continue;
            const key = pageKey(lu);
            const t = linkTargets.get(key) ?? { url: link, sources: new Set<string>() };
            if (key !== pageKey(new URL(url))) t.sources.add(url);
            linkTargets.set(key, t);
            enqueue(link);
          }
        }
      }
    } catch (err) {
      page = {
        url,
        statusCode: null,
        title: null,
        metaDescription: null,
        h1Count: null,
        wordCount: null,
        images: null,
        imagesMissingAlt: null,
        responseMs: null,
        noindex: null,
        isHtml: false,
        redirectChain: null,
        error: errorMessage(err),
      };
      statusByKey.set(pageKey(new URL(url)), { status: null, error: page.error });
    }
    pages.push(page);
    await opts.onPage?.(page, pages.length);
  };

  // BFS with a fixed number of workers pulling from the shared queue.
  await new Promise<void>((resolve) => {
    const pump = () => {
      while (inFlight < concurrency && queue.length && pages.length + inFlight < maxPages && Date.now() < deadline) {
        const next = queue.shift()!;
        inFlight += 1;
        visit(next)
          .catch(() => {})
          .finally(() => {
            inFlight -= 1;
            pump();
          });
      }
      if (inFlight === 0) resolve();
    };
    pump();
  });
  truncated = queue.length > 0;

  if (pages.length && pages.every((p) => p.statusCode === null)) {
    throw new Error(`Couldn't reach ${start.toString()}: ${pages[0].error ?? "no response"}`);
  }

  // Link checks: crawled targets reuse their status; the rest get a HEAD (GET fallback).
  // URLs disallowed by robots.txt are neither crawled nor checked.
  const unchecked = [...linkTargets.entries()]
    .filter(([key, t]) => {
      if (statusByKey.has(key)) return false;
      const u = new URL(t.url);
      return robotsAllows(robots, `${u.pathname}${u.search}`);
    })
    .slice(0, 300);
  await pool(unchecked, concurrency, async ([key, t]) => {
    if (Date.now() > deadline + 60_000) return;
    try {
      let res = await follow(t.url, { policy, method: "HEAD", timeoutMs: 10_000, maxRedirects: 6 });
      if (res.final.status >= 400 || res.final.status === 0) {
        res = await follow(t.url, { policy, method: "GET", timeoutMs: 10_000, maxRedirects: 6 });
      }
      statusByKey.set(key, { status: res.final.status, error: null });
    } catch (err) {
      try {
        const res = await follow(t.url, { policy, method: "GET", timeoutMs: 10_000, maxRedirects: 6 });
        statusByKey.set(key, { status: res.final.status, error: null });
      } catch {
        statusByKey.set(key, { status: null, error: errorMessage(err) });
      }
    }
  });

  const issues = deriveIssues(pages, linkTargets, statusByKey);
  const timed = pages.filter((p) => p.responseMs !== null);
  const avgResponseMs = timed.length ? Math.round(timed.reduce((s, p) => s + (p.responseMs ?? 0), 0) / timed.length) : null;
  return { pages, issues, avgResponseMs, truncated };
}

async function loadRobots(start: URL, policy: HostPolicy): Promise<RobotsRules> {
  try {
    const { final } = await follow(new URL("/robots.txt", start).toString(), { policy, read: "text", timeoutMs: 10_000, maxBytes: 500_000, maxRedirects: 3 });
    if (final.status !== 200 || !final.body || isHtml(final.contentType)) return { allow: [], disallow: [] };
    return parseRobots(final.body);
  } catch {
    return { allow: [], disallow: [] };
  }
}

/* --------------------------------- issues --------------------------------- */

function issue(type: IssueType, pageUrl: string, detail: string): CrawlIssue {
  return { type, severity: ISSUE_TYPES[type].severity, pageUrl, detail };
}

function quote(s: string, max = 90): string {
  return `“${s.length > max ? `${s.slice(0, max - 1)}…` : s}”`;
}

function deriveIssues(
  pages: CrawledPage[],
  linkTargets: Map<string, { url: string; sources: Set<string> }>,
  statusByKey: Map<string, { status: number | null; error: string | null }>,
): CrawlIssue[] {
  const out: CrawlIssue[] = [];

  // Broken internal links (reported on the linking page).
  for (const [key, t] of linkTargets) {
    const s = statusByKey.get(key);
    if (!s) continue;
    const broken = s.status === null || s.status >= 400;
    if (!broken) continue;
    const why = s.status ? `${s.status}` : (s.error ?? "no response");
    for (const src of t.sources) out.push(issue("broken-internal-link", src, `Links to ${shortPath(t.url)} (${why})`));
  }

  const content = pages.filter((p) => p.isHtml && p.statusCode !== null && p.statusCode >= 200 && p.statusCode < 300);

  for (const p of pages) {
    if (p.statusCode !== null && p.statusCode >= 400) out.push(issue("http-error", p.url, `Returned ${p.statusCode}`));
    else if (p.statusCode === null && p.error) out.push(issue("http-error", p.url, `No response: ${p.error}`));
    if (p.redirectChain && p.redirectChain.length >= 3) {
      const hops = p.redirectChain.length - 1;
      out.push(issue("redirect-chain", p.url, `${p.redirectChain.map(shortPath).join(" → ")} · ${hops} hops`));
    }
    if (p.responseMs !== null && p.responseMs > SLOW_MS) {
      out.push(issue("slow-response", p.url, `Responded in ${(p.responseMs / 1000).toFixed(2)} s`));
    }
  }

  for (const p of content) {
    if (!p.title) out.push(issue("missing-title", p.url, "No <title> in <head>"));
    else if (p.title.length > TITLE_MAX) out.push(issue("title-too-long", p.url, `${quote(p.title)} · ${p.title.length} characters, max ${TITLE_MAX}`));
    if (!p.metaDescription) out.push(issue("missing-meta-description", p.url, "No <meta name=\"description\">"));
    if (p.h1Count === 0) out.push(issue("missing-h1", p.url, "No <h1> on the page"));
    else if ((p.h1Count ?? 0) > 1) out.push(issue("multiple-h1", p.url, `${p.h1Count} <h1> elements`));
    if ((p.imagesMissingAlt ?? 0) > 0) {
      out.push(issue("images-missing-alt", p.url, `${p.imagesMissingAlt} of ${p.images} ${p.images === 1 ? "image" : "images"} without alt text`));
    }
    if (p.noindex) out.push(issue("noindex", p.url, p.noindex));
    else if ((p.wordCount ?? 0) < THIN_WORDS) out.push(issue("thin-content", p.url, `${p.wordCount ?? 0} words of body copy`));
  }

  // Duplicates among indexable pages.
  const dup = (field: "title" | "metaDescription", type: IssueType) => {
    const groups = new Map<string, CrawledPage[]>();
    for (const p of content) {
      const v = p[field];
      if (!v || p.noindex) continue;
      const k = v.toLowerCase();
      groups.set(k, [...(groups.get(k) ?? []), p]);
    }
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      for (const p of list) {
        const others = list.filter((o) => o !== p).map((o) => shortPath(o.url));
        const more = others.length > 1 ? ` and ${others.length - 1} more` : "";
        out.push(issue(type, p.url, `Same ${field === "title" ? "title" : "description"} as ${others[0]}${more}`));
      }
    }
  };
  dup("title", "duplicate-title");
  dup("metaDescription", "duplicate-meta-description");

  return out;
}
