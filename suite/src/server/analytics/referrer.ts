import "server-only";
import type { Channel } from "@/components/app-pages/analytics/config";

/** Referrer normalization and channel attribution (Organic search, Direct, Social, Email, Referral, Paid). */

/** "https://www.Google.com/search?q=…" → "google.com"; null for empty or unparseable values. */
export function referrerDomain(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let host: string;
  try {
    host = new URL(raw.includes("://") ? raw : `https://${raw}`).hostname;
  } catch {
    return null;
  }
  host = host.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  if (!host || host.length > 253 || !/^[a-z0-9.-]+$/.test(host)) return null;
  return host;
}

/** Same site, or a subdomain of it (www.example.com ⊂ example.com, app.example.com ⊂ example.com). */
export function isSameSite(domain: string, site: string | null | undefined): boolean {
  if (!site) return false;
  const s = site.toLowerCase().replace(/^www\./, "");
  return domain === s || domain.endsWith(`.${s}`) || s.endsWith(`.${domain}`);
}

const SEARCH = ["google", "bing", "duckduckgo", "yahoo", "baidu", "yandex", "ecosia", "qwant", "startpage", "kagi", "naver", "seznam", "sogou", "ask", "aol", "search.brave", "you"];
const SEARCH_RE = new RegExp(`(^|\\.)(${SEARCH.map((s) => s.replace(".", "\\.")).join("|")})\\.[a-z.]{2,}$`);

const SOCIAL = [
  "linkedin.com",
  "lnkd.in",
  "x.com",
  "twitter.com",
  "t.co",
  "facebook.com",
  "fb.com",
  "fb.me",
  "instagram.com",
  "threads.net",
  "reddit.com",
  "news.ycombinator.com",
  "bsky.app",
  "mastodon.social",
  "youtube.com",
  "youtu.be",
  "tiktok.com",
  "pinterest.com",
  "quora.com",
  "discord.com",
  "t.me",
  "producthunt.com",
  "medium.com",
  "dev.to",
];

const EMAIL = ["mail.google.com", "outlook.live.com", "outlook.office.com", "outlook.office365.com", "mail.yahoo.com", "mail.proton.me", "app.fastmail.com", "com.google.android.gm", "mail.aol.com"];

const matches = (domain: string, list: string[]) => list.some((d) => domain === d || domain.endsWith(`.${d}`));

const PAID_MEDIUM = /^(cpc|ppc|cpm|cpv|cpa|cpp|paid.*|.*[-_ ]paid|display|banner|ads?|retargeting|affiliate)$/i;
const EMAIL_TAG = /e-?mail|newsletter/i;
const SOCIAL_MEDIUM = /^(social|social[-_ ]?(network|media|post)|sm|organic[-_ ]?social)$/i;

/** Channel of a visit from its referrer domain and UTM tags. */
export function channelOf(referrer: string | null, utmSource: string | null, utmMedium: string | null): Channel {
  const medium = utmMedium?.trim() ?? "";
  const source = utmSource?.trim().toLowerCase() ?? "";
  if (medium && PAID_MEDIUM.test(medium)) return "Paid";
  if (EMAIL_TAG.test(medium) || EMAIL_TAG.test(source) || (referrer && matches(referrer, EMAIL))) return "Email";
  if (SOCIAL_MEDIUM.test(medium) || (referrer && matches(referrer, SOCIAL)) || (source && matches(source, SOCIAL))) return "Social";
  if (referrer && (SEARCH_RE.test(referrer) || referrer === "search.brave.com")) return "Organic search";
  if (source && SEARCH.includes(source)) return "Organic search";
  if (referrer || source) return "Referral";
  return "Direct";
}
