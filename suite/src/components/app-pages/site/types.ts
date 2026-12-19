import type { PostStatus } from "./post-meta";

/** Serializable shapes passed from the Website server code to its client components. */

export type PostView = "all" | "drafts" | "scheduled" | "published";

export type PostFilters = { view: PostView; tag: string | null; author: string | null; q: string };

export type PostListItem = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  status: PostStatus;
  tag: string | null;
  featured: boolean;
  authorName: string | null;
  cover: string | null;
  publishedAt: Date | null;
  scheduledAt: Date | null;
  updatedAt: Date;
  readMinutes: number;
  /** A newsletter campaign exists for this post (sent or queued). */
  emailed: boolean;
  /** Distinct visitors on /blog/<slug>; null when the post isn't live. */
  visitors: number | null;
  /** Newsletter open rate 0–1; null when the post wasn't emailed (or nothing was delivered yet). */
  openRate: number | null;
  /** Newsletter recipients who clicked; null when the post wasn't emailed. */
  clicks: number | null;
  /** People who subscribed from this post's page; null when the post isn't live. */
  members: number | null;
};

export type PostListData = {
  rows: PostListItem[];
  /** Rows matching the filters (before the page limit). */
  matching: number;
  /** All posts in the workspace. */
  total: number;
  limit: number;
  tags: string[];
  authors: string[];
  filters: PostFilters;
};

export type EditorPost = {
  id: string;
  title: string;
  slug: string;
  /** The slug follows the title until the user edits it. */
  autoSlug: boolean;
  excerpt: string;
  html: string;
  tag: string | null;
  cover: string | null;
  featured: boolean;
  authorName: string;
  status: PostStatus;
  publishedAt: Date | null;
  scheduledAt: Date | null;
  emailed: boolean;
  updatedAt: Date;
};

export type AudienceOption = { id: "all" | "customers" | "engaged"; label: string; description: string; count: number };

export type ChannelOption = { id: string; name: string; network: string; handle: string | null };

export type PublishOptions = {
  audiences: AudienceOption[];
  channels: ChannelOption[];
  newsletterName: string;
  siteDomain: string;
  publishedCount: number;
  tags: string[];
};
