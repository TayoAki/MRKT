/*
 * Social module constants and view types, shared by the client components and the server
 * (src/server/social/*). Plain data only: no React, no database imports.
 */

/** Same ids as `SOCIAL_NETWORKS` in src/db/schema.ts. */
export const NETWORK_IDS = ["bluesky", "mastodon", "webhook", "linkedin", "x", "instagram", "threads", "youtube"] as const;
export type Network = (typeof NETWORK_IDS)[number];

/** Networks MRKT can connect and publish to in this install (no OAuth app needed). */
export const CONNECTABLE: readonly Network[] = ["bluesky", "mastodon", "webhook"];
/** Networks that need a per-install OAuth app (not configured here). */
export const NEEDS_API_APP: readonly Network[] = ["linkedin", "x", "instagram", "threads", "youtube"];

export function canPublishTo(network: Network): boolean {
  return CONNECTABLE.includes(network);
}

export const NETWORKS: Record<Network, { label: string; color: string; limit: number; blurb: string }> = {
  bluesky: { label: "Bluesky", color: "#0085ff", limit: 300, blurb: "Sign in with an app password." },
  mastodon: { label: "Mastodon", color: "#6364ff", limit: 500, blurb: "Any instance, with an access token." },
  webhook: { label: "Webhook", color: "#c2298a", limit: 5000, blurb: "Slack, Zapier, Make, n8n or your own endpoint." },
  linkedin: { label: "LinkedIn", color: "#0a66c2", limit: 3000, blurb: "Needs a LinkedIn developer app." },
  x: { label: "X", color: "#000000", limit: 280, blurb: "Needs an X developer app." },
  instagram: { label: "Instagram", color: "#d6249f", limit: 2200, blurb: "Needs a Meta developer app." },
  threads: { label: "Threads", color: "#000000", limit: 500, blurb: "Needs a Meta developer app." },
  youtube: { label: "YouTube", color: "#ff0000", limit: 5000, blurb: "Needs a Google Cloud OAuth app." },
};

/** What setting up an OAuth app involves, per network (shown for networks that need one). */
export const API_APP_HELP: Partial<Record<Network, string>> = {
  linkedin:
    "Posting to LinkedIn goes through LinkedIn's API, which only accepts apps registered in the LinkedIn developer portal with the Share on LinkedIn product approved. This install has no LinkedIn app configured, so it can't connect LinkedIn accounts yet.",
  x: "Posting to X needs an app in the X developer portal with write access (a paid API tier). This install has no X app configured, so it can't connect X accounts yet.",
  instagram:
    "Instagram publishing works only for professional accounts linked to a Facebook Page, through a Meta app that passed App Review. This install has no Meta app configured, so it can't connect Instagram yet.",
  threads:
    "Threads publishing goes through the Threads API, which needs a Meta app with the threads_content_publish permission. This install has no Meta app configured, so it can't connect Threads yet.",
  youtube:
    "YouTube posts go through the YouTube Data API, which needs a Google Cloud project with an OAuth consent screen. This install has no Google app configured, so it can't connect YouTube yet.",
};

export const TAGS = {
  Launch: "#8e4ec6",
  Blog: "#d6409f",
  Hiring: "#12a594",
  Event: "#f76a15",
} as const;
export type TagName = keyof typeof TAGS;
export const TAG_NAMES = Object.keys(TAGS) as TagName[];
export const DEFAULT_TAG_COLOR = "#171717";
export function tagColor(tag: string | null | undefined): string {
  return tag && tag in TAGS ? TAGS[tag as TagName] : DEFAULT_TAG_COLOR;
}

export const METHODS = {
  web: { label: "Web", color: "#6b7280" },
  api: { label: "API", color: "#2563eb" },
  mcp: { label: "MCP", color: "#9333ea" },
  auto: { label: "Auto", color: "#d97706" },
} as const;
export type Method = keyof typeof METHODS;

export type PostState = "queue" | "published" | "error" | "draft";
export type Repeat = "day" | "week" | "month";
export const REPEAT_LABELS: Record<Repeat | "never", string> = {
  never: "Never",
  day: "Every day",
  week: "Every week",
  month: "Every month",
};

export type ChannelStatus = "ok" | "reconnect" | "disabled";

/** A channel as the client sees it. Credentials never leave the server. */
export type ChannelView = {
  id: string;
  name: string;
  network: Network;
  handle: string | null;
  group: string | null;
  /** `reconnect` covers expired credentials and channels that were never connected (demo data). */
  status: ChannelStatus;
  /** Has stored credentials and a network MRKT can publish to. */
  connected: boolean;
  initials: string;
  color: string;
  /** Character limit for this channel (Mastodon instances can raise theirs). */
  limit: number;
};

export type PostView = {
  id: string;
  channelId: string;
  groupId: string | null;
  text: string;
  scheduledAt: Date;
  state: PostState;
  tag: string | null;
  method: Method;
  publishedAt: Date | null;
  externalUrl: string | null;
  error: string | null;
  repeat: Repeat | null;
  /** Website post this announces (posts created by the Website publish flow). */
  postId: string | null;
};

export type CalendarView = "day" | "week" | "month";

/**
 * Length as the network counts it. Bluesky counts graphemes (an emoji is 1), the others count
 * code points. Good enough for limits; Mastodon counts every link as 23, so this errs long.
 */
export function textLength(text: string, network: Network): number {
  if (network === "bluesky") return graphemeCount(text);
  return [...text].length;
}

let segmenter: Intl.Segmenter | null = null;
export function graphemeCount(text: string): number {
  if (typeof Intl === "undefined" || !("Segmenter" in Intl)) return [...text].length;
  segmenter ??= new Intl.Segmenter("en", { granularity: "grapheme" });
  return [...segmenter.segment(text)].length;
}
