import type { Severity } from "@/components/app-pages/seo/constants";

/**
 * Site audit issue registry: one entry per issue type the crawler can report, with the
 * severity, the explanation and the how-to-fix text shown in the audit detail. Issue rows in
 * `audit_issues` store only the type id, the page and a per-page detail.
 */

export type IssueDef = {
  severity: Severity;
  title: string;
  explanation: string;
  howToFix: string;
};

export const ISSUE_TYPES = {
  "broken-internal-link": {
    severity: "critical",
    title: "Broken internal link",
    explanation:
      "These pages link to an internal URL that returns an error (4xx or 5xx) or does not answer. Visitors hit a dead end, link equity leaks away, and crawlers spend their budget on pages that are not there.",
    howToFix:
      "Point each link at the live URL, or remove it. If the target moved, link straight to the new address instead of relying on a redirect.",
  },
  "http-error": {
    severity: "critical",
    title: "Page returns an error",
    explanation:
      "The server answered with a 4xx or 5xx status for this page. Search engines drop pages that keep failing, and every link pointing here leads to an error.",
    howToFix:
      "Restore the page or redirect it (301) to the closest live page. If the error is a 5xx, check the server logs for the failing request.",
  },
  "missing-title": {
    severity: "critical",
    title: "Missing title tag",
    explanation:
      "This page has no <title> element. Search results fall back to text pulled from the page, which rarely matches what people searched for, and browser tabs show the bare URL.",
    howToFix: "Add a unique title of 50–60 characters that leads with the page's main topic and ends with the brand.",
  },
  "duplicate-title": {
    severity: "warning",
    title: "Duplicate title",
    explanation:
      "Several pages share the same title. Search engines cannot tell which page answers a query best, so the pages compete with each other and results look interchangeable.",
    howToFix: "Give each page its own title that names what only that page covers.",
  },
  "missing-meta-description": {
    severity: "warning",
    title: "Missing meta description",
    explanation:
      "This page has no meta description. Search engines write their own snippet from page text, which often reads poorly and lowers the click-through rate.",
    howToFix: "Add a description of 120–155 characters that says what the page offers and why someone should click.",
  },
  "duplicate-meta-description": {
    severity: "warning",
    title: "Duplicate meta description",
    explanation:
      "Several pages share the same meta description. Search engines may ignore it and write their own snippet, and the pages compete with each other for the same query.",
    howToFix: "Write a distinct description of 120–155 characters for each page that says what only that page offers.",
  },
  "missing-h1": {
    severity: "warning",
    title: "Missing H1 heading",
    explanation:
      "The page has no <h1>. The main heading tells visitors and search engines what the page is about, and screen reader users jump to it first.",
    howToFix: "Add one <h1> near the top that states the page's topic in plain words.",
  },
  "images-missing-alt": {
    severity: "warning",
    title: "Images missing alt text",
    explanation:
      "Some images have no alt attribute. Screen readers announce them as unlabeled images, and image search has nothing to index them by.",
    howToFix:
      "Describe what each image shows in a short phrase. Decorative images can use an empty alt=\"\" so screen readers skip them.",
  },
  "redirect-chain": {
    severity: "warning",
    title: "Redirect chain",
    explanation:
      "A URL redirects more than once before it reaches a page. Every hop adds latency, and crawlers may give up before the final destination.",
    howToFix: "Redirect the first URL straight to the final one, and update internal links to point at the final URL.",
  },
  "thin-content": {
    severity: "warning",
    title: "Thin content",
    explanation:
      "This page has very little body copy. Pages with almost no text rarely rank, and visitors who land on them leave without an answer.",
    howToFix:
      "Expand the page with the details a visitor needs, or noindex it if it is only a short-lived landing page.",
  },
  "multiple-h1": {
    severity: "notice",
    title: "Multiple H1 headings",
    explanation:
      "The page has more than one <h1>. It still works, but a single main heading makes the page's topic clearer to readers, assistive technology and search engines.",
    howToFix: "Keep one <h1> for the page topic and turn the others into <h2> section headings.",
  },
  "title-too-long": {
    severity: "notice",
    title: "Title too long",
    explanation: "The title is longer than about 60 characters, so search results cut it off and the ending may disappear mid-phrase.",
    howToFix: "Shorten the title to roughly 50–60 characters, putting the most important words first.",
  },
  "slow-response": {
    severity: "notice",
    title: "Slow server response",
    explanation:
      "The server took longer than 1 second to start sending the page. Slow responses delay everything else on the page and can reduce how often the site is crawled.",
    howToFix: "Cache the rendered page at the edge, or find the slow database query or API call that blocks the response.",
  },
  noindex: {
    severity: "notice",
    title: "Page is noindex",
    explanation:
      "This page asks search engines not to index it (robots meta tag or X-Robots-Tag header). That is right for private or utility pages, but a mistake on pages you want found.",
    howToFix: "Remove the noindex directive if the page should appear in search results; otherwise no change is needed.",
  },
} satisfies Record<string, IssueDef>;

export type IssueType = keyof typeof ISSUE_TYPES;

/** Issue definition for a stored type, with a readable fallback for unknown (older) types. */
export function issueDef(type: string, severity: Severity = "notice"): IssueDef {
  const def = (ISSUE_TYPES as Record<string, IssueDef>)[type];
  if (def) return def;
  const title = type.replace(/[-_]+/g, " ").replace(/^./, (c) => c.toUpperCase());
  return { severity, title, explanation: "", howToFix: "" };
}
