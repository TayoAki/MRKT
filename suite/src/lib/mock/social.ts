/**
 * Social calendar mock data (SITE_SPEC 8, 7.12). Hard-coded and deterministic. All times are
 * naive local strings (see `now.ts`). The mock "now" is Thu Dec 17, 2026, 11:20.
 */

export type Network = "linkedin" | "x" | "instagram" | "threads" | "bluesky" | "youtube" | "mastodon" | "facebook";

export const NETWORKS: Record<Network, { label: string; color: string; limit: number }> = {
  linkedin: { label: "LinkedIn", color: "#0a66c2", limit: 3000 },
  x: { label: "X", color: "#000000", limit: 280 },
  instagram: { label: "Instagram", color: "#d6249f", limit: 2200 },
  threads: { label: "Threads", color: "#000000", limit: 500 },
  bluesky: { label: "Bluesky", color: "#0085ff", limit: 300 },
  youtube: { label: "YouTube", color: "#ff0000", limit: 5000 },
  mastodon: { label: "Mastodon", color: "#6364ff", limit: 500 },
  facebook: { label: "Facebook", color: "#0866ff", limit: 63206 },
};

export type ChannelStatus = "ok" | "reconnect" | "disabled";

export type Channel = {
  id: string;
  name: string;
  network: Network;
  handle: string;
  avatarInitials: string;
  /** Avatar tile color. */
  color: string;
  group: "Northwind" | "Founder accounts";
  status: ChannelStatus;
  /** Shown in previews, e.g. "Founder at Northwind". */
  headline: string;
};

export const CHANNEL_GROUPS = ["Northwind", "Founder accounts"] as const;

export const CHANNELS: Channel[] = [
  { id: "li-northwind", name: "Northwind Studio", network: "linkedin", handle: "northwind-studio", avatarInitials: "NS", color: "#1b232c", group: "Northwind", status: "ok", headline: "Design and growth for B2B teams" },
  { id: "x-northwind", name: "Northwind", network: "x", handle: "@northwindhq", avatarInitials: "NS", color: "#1b232c", group: "Northwind", status: "ok", headline: "Design and growth for B2B teams" },
  { id: "ig-northwind", name: "northwind.studio", network: "instagram", handle: "@northwind.studio", avatarInitials: "NS", color: "#1b232c", group: "Northwind", status: "reconnect", headline: "Studio" },
  { id: "yt-northwind", name: "Northwind Studio", network: "youtube", handle: "@northwindstudio", avatarInitials: "NS", color: "#1b232c", group: "Northwind", status: "disabled", headline: "Studio" },
  { id: "li-ana", name: "Ana Ruiz", network: "linkedin", handle: "ana-ruiz", avatarInitials: "AR", color: "#d6409f", group: "Founder accounts", status: "ok", headline: "Founder at Northwind" },
  { id: "bs-ana", name: "Ana Ruiz", network: "bluesky", handle: "@ana.northwind.studio", avatarInitials: "AR", color: "#d6409f", group: "Founder accounts", status: "ok", headline: "Founder at Northwind" },
];

export function channelById(id: string): Channel {
  return CHANNELS.find((c) => c.id === id) ?? CHANNELS[0];
}

export const TAGS = {
  Launch: "#8e4ec6",
  Blog: "#d6409f",
  Hiring: "#12a594",
  Event: "#f76a15",
} as const;
export type TagName = keyof typeof TAGS;
export const DEFAULT_TAG_COLOR = "#171717";

export const METHODS = {
  web: { label: "Web", color: "#6b7280" },
  api: { label: "API", color: "#2563eb" },
  mcp: { label: "MCP", color: "#9333ea" },
  auto: { label: "Auto", color: "#d97706" },
} as const;
export type Method = keyof typeof METHODS;

export type PostState = "queue" | "published" | "error" | "draft";

export type SocialPost = {
  id: string;
  channelId: string;
  text: string;
  /** Naive local ISO time. */
  at: string;
  state: PostState;
  tag?: TagName;
  method: Method;
  error?: string;
};

/** The week shown by default: Mon Dec 14 – Sun Dec 20, 2026. */
export const WEEK_START = "2026-12-14T00:00:00";

/** 14 posts in the current week. */
const WEEK_POSTS: SocialPost[] = [
  { id: "p1", channelId: "li-northwind", at: "2026-12-14T09:00:00", state: "published", tag: "Launch", method: "web", text: "Six tools, one customer record: a recap of our spring launch, and what comes next." },
  { id: "p2", channelId: "x-northwind", at: "2026-12-14T12:30:00", state: "published", tag: "Blog", method: "api", text: "New on the blog: field notes from a year of self-hosting our marketing stack." },
  { id: "p3", channelId: "li-ana", at: "2026-12-15T15:00:00", state: "published", tag: "Hiring", method: "web", text: "We're hiring a lifecycle marketer. Remote in Europe, small team, careful work." },
  { id: "p4", channelId: "x-northwind", at: "2026-12-16T09:00:00", state: "published", tag: "Blog", method: "mcp", text: "How we cut our stack from six tools to one, in one thread." },
  { id: "p5", channelId: "ig-northwind", at: "2026-12-16T13:00:00", state: "error", tag: "Event", method: "auto", text: "Webinar this Thursday: owning your marketing data. Link in bio.", error: "The Instagram token expired. Reconnect the channel and retry." },
  { id: "p6", channelId: "li-northwind", at: "2026-12-17T09:00:00", state: "published", tag: "Event", method: "api", text: "Today at 4 PM: owning your marketing data, a live session with Ana Ruiz." },
  { id: "p7", channelId: "x-northwind", at: "2026-12-17T09:00:00", state: "published", tag: "Event", method: "mcp", text: "Today at 4 PM CET: owning your marketing data. Bring questions." },
  { id: "p8", channelId: "bs-ana", at: "2026-12-17T14:00:00", state: "draft", tag: "Blog", method: "web", text: "Notes on a year of building in the open" },
  { id: "p9", channelId: "li-northwind", at: "2026-12-17T16:00:00", state: "queue", tag: "Event", method: "auto", text: "We're live: owning your marketing data. Join the session here." },
  { id: "p10", channelId: "li-northwind", at: "2026-12-18T09:00:00", state: "queue", tag: "Launch", method: "web", text: "Six tools, one customer record. Here's how we moved Northwind's whole marketing stack into MRKT in a weekend 👇" },
  { id: "p11", channelId: "x-northwind", at: "2026-12-18T11:00:00", state: "queue", tag: "Launch", method: "mcp", text: "Six tools, one record. The full write-up is on the blog." },
  { id: "p12", channelId: "li-ana", at: "2026-12-18T15:00:00", state: "draft", tag: "Blog", method: "web", text: "Year in review: twelve months, one record" },
  { id: "p13", channelId: "bs-ana", at: "2026-12-19T10:00:00", state: "queue", method: "api", text: "Shipping notes: calendar drag and drop is live for everyone." },
  { id: "p14", channelId: "x-northwind", at: "2026-12-20T18:00:00", state: "queue", tag: "Blog", method: "auto", text: "Weekend reading: our notes on cookie-free analytics." },
];

/** ~20 more posts across December for the month view. */
const MONTH_POSTS: SocialPost[] = [
  { id: "m1", channelId: "li-northwind", at: "2026-12-01T09:00:00", state: "published", method: "web", text: "December at the studio: what we're shipping before the break." },
  { id: "m2", channelId: "x-northwind", at: "2026-12-02T11:00:00", state: "published", tag: "Blog", method: "api", text: "Why we stopped buying point tools for marketing." },
  { id: "m3", channelId: "li-ana", at: "2026-12-03T09:00:00", state: "published", tag: "Hiring", method: "web", text: "Two roles open at Northwind. Both remote." },
  { id: "m4", channelId: "bs-ana", at: "2026-12-03T16:00:00", state: "published", method: "web", text: "Small teams win with fewer tabs open." },
  { id: "m5", channelId: "ig-northwind", at: "2026-12-04T10:00:00", state: "published", tag: "Event", method: "web", text: "Workshop photos from Lisbon." },
  { id: "m6", channelId: "li-northwind", at: "2026-12-07T09:00:00", state: "published", tag: "Launch", method: "web", text: "The calendar now shows every channel in one place." },
  { id: "m7", channelId: "x-northwind", at: "2026-12-08T12:00:00", state: "published", tag: "Blog", method: "mcp", text: "Field notes: what a shared customer record changed for us." },
  { id: "m8", channelId: "li-ana", at: "2026-12-08T15:00:00", state: "published", method: "web", text: "A note on writing less and publishing more." },
  { id: "m9", channelId: "bs-ana", at: "2026-12-08T17:00:00", state: "published", method: "api", text: "Open source is a promise about your data." },
  { id: "m10", channelId: "x-northwind", at: "2026-12-09T09:00:00", state: "published", tag: "Event", method: "auto", text: "Save the date: owning your marketing data, Dec 17." },
  { id: "m11", channelId: "li-northwind", at: "2026-12-10T10:00:00", state: "published", tag: "Blog", method: "web", text: "How we audit our own site every night." },
  { id: "m12", channelId: "ig-northwind", at: "2026-12-11T14:00:00", state: "published", method: "web", text: "Friday at the studio." },
  { id: "m13", channelId: "li-northwind", at: "2026-12-21T09:00:00", state: "queue", tag: "Blog", method: "web", text: "Webinar recap: owning your marketing data." },
  { id: "m14", channelId: "x-northwind", at: "2026-12-22T09:00:00", state: "queue", tag: "Launch", method: "mcp", text: "Spring launch: six tools, one record. It's out." },
  { id: "m15", channelId: "li-ana", at: "2026-12-22T12:00:00", state: "queue", tag: "Launch", method: "web", text: "Today we're opening the doors to everyone." },
  { id: "m16", channelId: "bs-ana", at: "2026-12-23T10:00:00", state: "queue", method: "api", text: "Last shipping notes of the year." },
  { id: "m17", channelId: "li-northwind", at: "2026-12-28T09:00:00", state: "queue", tag: "Blog", method: "web", text: "Year in review: what one record taught us." },
  { id: "m18", channelId: "x-northwind", at: "2026-12-29T11:00:00", state: "queue", method: "auto", text: "Our most-read posts of 2026." },
  { id: "m19", channelId: "li-ana", at: "2026-12-30T15:00:00", state: "queue", tag: "Hiring", method: "web", text: "Join us in January: two roles, one small team." },
  { id: "m20", channelId: "x-northwind", at: "2026-12-31T12:00:00", state: "queue", tag: "Event", method: "auto", text: "See you in 2027. Thanks for reading along." },
];

export const SOCIAL_POSTS: SocialPost[] = [...MONTH_POSTS, ...WEEK_POSTS].sort((a, b) => a.at.localeCompare(b.at));

export const COMPOSER_DEFAULT_TEXT =
  "Six tools, one customer record. Here's how we moved Northwind's whole marketing stack into MRKT in a weekend 👇";

/** Default composer slot: Fri Dec 18, 9:00 AM. */
export const COMPOSER_DEFAULT_AT = "2026-12-18T09:00:00";
