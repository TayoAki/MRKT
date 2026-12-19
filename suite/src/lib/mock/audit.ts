/**
 * SEO site audit mock data (SITE_SPEC 8, 7.11). Hard-coded and deterministic.
 * Issue counts are the number of affected pages, so the severity totals (4 / 8 / 9 = 21)
 * match the summary and the issue list.
 */

export type Severity = "critical" | "warning" | "notice";

export const SEVERITY_ORDER: Severity[] = ["critical", "warning", "notice"];

export const SEVERITY: Record<Severity, { label: string; section: string; plural: string; color: string }> = {
  critical: { label: "Critical", section: "Critical", plural: "critical", color: "#c0362c" },
  warning: { label: "Warning", section: "Warnings", plural: "warnings", color: "#a65706" },
  notice: { label: "Notice", section: "Notices", plural: "notices", color: "#1a5fd8" },
};

export const AUDIT = {
  domain: "northwind.studio",
  url: "https://northwind.studio",
  /** Nightly run, earlier on the mock "today" (Thu Dec 17, 2026). */
  finishedAt: "2026-12-17T02:12:00",
  pagesCrawled: 42,
  pageLimit: 50,
  took: "2m 22s",
  issues: 21,
  health: 86,
  avgResponseMs: 145,
  performance: 92,
  accessibility: 78,
};

export type AffectedPage = { path: string; detail: string };

export type AuditIssue = {
  id: string;
  severity: Severity;
  title: string;
  explanation: string;
  howToFix: string;
  pages: AffectedPage[];
};

export const ISSUES: AuditIssue[] = [
  {
    id: "broken-internal-link",
    severity: "critical",
    title: "Broken internal link",
    explanation:
      "These pages link to an internal URL that returns an error (4xx or 5xx). Visitors hit a dead end, link equity leaks away, and crawlers spend their budget on pages that are not there.",
    howToFix:
      "Point each link at the live URL, or remove it. If the target moved, link straight to the new address instead of relying on a redirect.",
    pages: [
      { path: "/blog/six-tools-one-record", detail: "Links to /docs/old-import" },
      { path: "/docs/self-hosting", detail: "Links to /docs/v1/install" },
      { path: "/changelog", detail: "Links to /blog/winter-release-2025" },
    ],
  },
  {
    id: "missing-title",
    severity: "critical",
    title: "Missing title tag",
    explanation:
      "This page has no <title> element. Search results fall back to text pulled from the page, which rarely matches what people searched for, and browser tabs show the bare URL.",
    howToFix: "Add a unique title of 50–60 characters that leads with the page's main topic and ends with the brand.",
    pages: [{ path: "/lp/webinar-dec", detail: "No <title> in <head>" }],
  },
  {
    id: "duplicate-meta-description",
    severity: "warning",
    title: "Duplicate meta description",
    explanation:
      "Several pages share the same meta description. Search engines may ignore it and write their own snippet, and the pages compete with each other for the same query.",
    howToFix: "Write a distinct description of 120–155 characters for each page that says what only that page offers.",
    pages: [
      { path: "/blog/field-notes-spring", detail: "Same description as /blog/field-notes-summer" },
      { path: "/blog/field-notes-summer", detail: "Same description as /blog/field-notes-spring" },
      { path: "/features/email", detail: "Same description as /features/automations" },
      { path: "/features/automations", detail: "Same description as /features/email" },
    ],
  },
  {
    id: "images-missing-alt",
    severity: "warning",
    title: "Images missing alt text",
    explanation:
      "Some images have no alt attribute. Screen readers announce them as unlabeled images, and image search has nothing to index them by.",
    howToFix:
      "Describe what each image shows in a short phrase. Decorative images can use an empty alt=\"\" so screen readers skip them.",
    pages: [
      { path: "/about", detail: "1 of 13 images without alt text" },
      { path: "/blog/six-tools-one-record", detail: "3 of 8 images without alt text" },
    ],
  },
  {
    id: "redirect-chain",
    severity: "warning",
    title: "Redirect chain",
    explanation:
      "A URL redirects more than once before it reaches a page. Every hop adds latency, and crawlers may give up before the final destination.",
    howToFix: "Redirect the first URL straight to the final one, and update internal links to point at the final URL.",
    pages: [{ path: "/pricing-old", detail: "/pricing-old → /plans → /pricing · 2 hops" }],
  },
  {
    id: "thin-content",
    severity: "warning",
    title: "Thin content",
    explanation:
      "This page has very little body copy. Pages with almost no text rarely rank, and visitors who land on them leave without an answer.",
    howToFix:
      "Expand the page with the details a visitor needs (agenda, speakers, what they will learn), or noindex it if it is only a short-lived landing page.",
    pages: [{ path: "/lp/webinar-dec", detail: "112 words of body copy" }],
  },
  {
    id: "title-too-long",
    severity: "notice",
    title: "Title too long",
    explanation: "The title is longer than about 60 characters, so search results cut it off and the ending may disappear mid-phrase.",
    howToFix: "Shorten the title to roughly 50–60 characters, putting the most important words first.",
    pages: [
      { path: "/blog/six-tools-one-record", detail: "“How We Replaced Six Marketing Tools With One Open-Source Suite” · 63 characters, max 60" },
      { path: "/blog/field-notes-spring", detail: "“Field Notes: Everything We Shipped and Learned in Spring 2026” · 62 characters, max 60" },
      { path: "/blog/field-notes-summer", detail: "“Field Notes: Everything We Shipped and Learned in Summer 2026” · 62 characters, max 60" },
      { path: "/docs/self-hosting", detail: "“Self-Hosting Guide: Install, Configure and Upgrade on Your Own Server” · 69 characters, max 60" },
      { path: "/features/automations", detail: "“Marketing Automations That Follow Every Contact Across Every Channel” · 68 characters, max 60" },
      { path: "/careers", detail: "“Careers at Northwind Studio: Join a Small Team Doing Careful Work” · 64 characters, max 60" },
      { path: "/blog/owning-your-data", detail: "“Webinar Recap: Owning Your Marketing Data Without Losing Your Weekends” · 70 characters, max 60" },
    ],
  },
  {
    id: "slow-response",
    severity: "notice",
    title: "Slow server response",
    explanation:
      "The server took longer than 600 ms to send the first byte. Slow responses delay everything else on the page and can reduce how often the site is crawled.",
    howToFix: "Cache the rendered page at the edge, or find the slow database query or API call that blocks the response.",
    pages: [
      { path: "/docs/self-hosting", detail: "Responded in 1.24 s" },
      { path: "/blog", detail: "Responded in 812 ms" },
    ],
  },
];

export function issueById(id: string): AuditIssue | undefined {
  return ISSUES.find((i) => i.id === id);
}

export function severityCounts(): Record<Severity, number> {
  const out: Record<Severity, number> = { critical: 0, warning: 0, notice: 0 };
  for (const i of ISSUES) out[i.severity] += i.pages.length;
  return out;
}

export type AuditPage = {
  path: string;
  status: number;
  title: string;
  words: number;
  images: number;
  imagesMissingAlt: number;
  speedMs: number;
};

/** First 15 of the 42 crawled pages. */
export const PAGES: AuditPage[] = [
  { path: "/", status: 200, title: "Northwind Studio · Design and growth for B2B teams", words: 840, images: 12, imagesMissingAlt: 0, speedMs: 98 },
  { path: "/pricing", status: 200, title: "Pricing · Northwind Studio", words: 1120, images: 4, imagesMissingAlt: 0, speedMs: 112 },
  { path: "/blog", status: 200, title: "Blog · Northwind Studio", words: 610, images: 18, imagesMissingAlt: 0, speedMs: 812 },
  { path: "/blog/six-tools-one-record", status: 200, title: "How We Replaced Six Marketing Tools With One Open-Source Suite", words: 2140, images: 8, imagesMissingAlt: 3, speedMs: 131 },
  { path: "/blog/field-notes-spring", status: 200, title: "Field Notes: Everything We Shipped and Learned in Spring 2026", words: 1580, images: 6, imagesMissingAlt: 0, speedMs: 124 },
  { path: "/blog/field-notes-summer", status: 200, title: "Field Notes: Everything We Shipped and Learned in Summer 2026", words: 1460, images: 5, imagesMissingAlt: 0, speedMs: 119 },
  { path: "/blog/owning-your-data", status: 200, title: "Webinar Recap: Owning Your Marketing Data Without Losing Your Weekends", words: 1890, images: 3, imagesMissingAlt: 0, speedMs: 140 },
  { path: "/features/automations", status: 200, title: "Marketing Automations That Follow Every Contact Across Every Channel", words: 1010, images: 6, imagesMissingAlt: 0, speedMs: 108 },
  { path: "/docs/self-hosting", status: 200, title: "Self-Hosting Guide: Install, Configure and Upgrade on Your Own Server", words: 3420, images: 9, imagesMissingAlt: 0, speedMs: 1240 },
  { path: "/about", status: 200, title: "About · Northwind Studio", words: 720, images: 13, imagesMissingAlt: 1, speedMs: 96 },
  { path: "/careers", status: 200, title: "Careers at Northwind Studio: Join a Small Team Doing Careful Work", words: 680, images: 4, imagesMissingAlt: 0, speedMs: 101 },
  { path: "/changelog", status: 200, title: "Changelog · Northwind Studio", words: 2260, images: 2, imagesMissingAlt: 0, speedMs: 137 },
  { path: "/lp/webinar-dec", status: 200, title: "", words: 112, images: 1, imagesMissingAlt: 0, speedMs: 88 },
  { path: "/pricing-old", status: 301, title: "", words: 0, images: 0, imagesMissingAlt: 0, speedMs: 42 },
  { path: "/docs/old-import", status: 404, title: "Page not found · Northwind Studio", words: 38, images: 0, imagesMissingAlt: 0, speedMs: 61 },
];

/** Agent prompt for one issue, or for every critical issue when none is given. */
export function auditPrompt(issue?: AuditIssue): string {
  const list = issue ? [issue] : ISSUES.filter((i) => i.severity === "critical");
  const lines = [
    `Fix these SEO issues on ${AUDIT.url} (site audit of ${AUDIT.pagesCrawled} pages, Dec 17, 2026).`,
    "",
  ];
  for (const i of list) {
    lines.push(`## ${i.title} (${SEVERITY[i.severity].label.toLowerCase()}, ${i.pages.length} ${i.pages.length === 1 ? "page" : "pages"})`);
    lines.push(i.explanation);
    lines.push(`How to fix: ${i.howToFix}`);
    for (const p of i.pages) lines.push(`- ${p.path}: ${p.detail}`);
    lines.push("");
  }
  lines.push("Make the smallest change that fixes each page, then list what you changed.");
  return lines.join("\n");
}
