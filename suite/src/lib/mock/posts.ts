import { ago, at } from "@/lib/mock/now";

/** Website posts (SITE_SPEC 7.7, 8). Ordered like the list: scheduled, drafts, then newest first. */
export type PostStatus = "published" | "draft" | "scheduled" | "failed";

export type PostTag = "Product" | "Guides" | "Company" | "Newsletter" | "Customers";

export type Post = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  status: PostStatus;
  author: string;
  tag: PostTag;
  featured: boolean;
  /** Naive local ISO: published/scheduled date, or the last edit for drafts. */
  publishedAt: string;
  /** Null when the post has no traffic yet. */
  visitors: number | null;
  /** 0–1; null when the post was not sent as an email. */
  openRate: number | null;
  clicks: number | null;
  members: number | null;
  readMinutes: number;
};

export const POSTS: Post[] = [
  {
    id: "p2",
    title: "Field notes: spring",
    slug: "field-notes-spring",
    excerpt: "Three things we learned moving our own marketing into one place.",
    status: "scheduled",
    author: "Ana Ruiz",
    tag: "Company",
    featured: false,
    publishedAt: at(0, 14, 0),
    visitors: null,
    openRate: null,
    clicks: null,
    members: null,
    readMinutes: 5,
  },
  {
    id: "p10",
    title: "How Lumen Labs runs their pipeline",
    slug: "lumen-labs-pipeline",
    excerpt: "A growth team of four, one customer record and a weekly ritual.",
    status: "scheduled",
    author: "Leo Brandt",
    tag: "Customers",
    featured: false,
    publishedAt: at(5, 9, 0),
    visitors: null,
    openRate: null,
    clicks: null,
    members: null,
    readMinutes: 6,
  },
  {
    id: "p1",
    title: "How we replaced six tools with one",
    slug: "replaced-six-tools-with-one",
    excerpt: "Our CRM, newsletter, blog, analytics, SEO and social calendar now share one record.",
    status: "draft",
    author: "Ana Ruiz",
    tag: "Product",
    featured: false,
    publishedAt: ago(120),
    visitors: null,
    openRate: null,
    clicks: null,
    members: null,
    readMinutes: 7,
  },
  {
    id: "p8",
    title: "January roadmap",
    slug: "january-roadmap",
    excerpt: "What we are building next, and what we decided not to build.",
    status: "draft",
    author: "Leo Brandt",
    tag: "Product",
    featured: false,
    publishedAt: at(-3, 16, 40),
    visitors: null,
    openRate: null,
    clicks: null,
    members: null,
    readMinutes: 4,
  },
  {
    id: "p4",
    title: "What we shipped in November",
    slug: "shipped-in-november",
    excerpt: "Segment builder, faster imports and a calmer composer.",
    status: "published",
    author: "Ana Ruiz",
    tag: "Product",
    featured: false,
    publishedAt: at(-1, 7, 0),
    visitors: 2140,
    openRate: 0.541,
    clicks: 344,
    members: 31,
    readMinutes: 4,
  },
  {
    id: "p3",
    title: "Six tools, one record",
    slug: "six-tools-one-record",
    excerpt: "Why every page view, open and deal should sit on the same timeline.",
    status: "published",
    author: "Ana Ruiz",
    tag: "Company",
    featured: true,
    publishedAt: at(-2, 9, 0),
    visitors: 6412,
    openRate: 0.612,
    clicks: 884,
    members: 96,
    readMinutes: 6,
  },
  {
    id: "p6",
    title: "Why we stopped buying leads",
    slug: "stopped-buying-leads",
    excerpt: "Rented lists looked cheap until we counted the unsubscribes.",
    status: "failed",
    author: "Leo Brandt",
    tag: "Guides",
    featured: false,
    publishedAt: at(-3, 8, 30),
    visitors: 1204,
    openRate: null,
    clicks: 41,
    members: 12,
    readMinutes: 5,
  },
  {
    id: "p5",
    title: "Owning your marketing data",
    slug: "owning-your-marketing-data",
    excerpt: "Self-hosting, exports and what happens when a vendor changes its pricing.",
    status: "published",
    author: "Ana Ruiz",
    tag: "Guides",
    featured: false,
    publishedAt: at(-9, 10, 0),
    visitors: 3880,
    openRate: 0.613,
    clicks: 512,
    members: 58,
    readMinutes: 8,
  },
  {
    id: "p7",
    title: "A self-hosting checklist for small teams",
    slug: "self-hosting-checklist",
    excerpt: "Backups, email deliverability and the boring parts that matter.",
    status: "published",
    author: "Leo Brandt",
    tag: "Guides",
    featured: true,
    publishedAt: at(-14, 9, 0),
    visitors: 5240,
    openRate: null,
    clicks: 702,
    members: 74,
    readMinutes: 9,
  },
  {
    id: "p9",
    title: "The case for plain-text newsletters",
    slug: "plain-text-newsletters",
    excerpt: "Fewer images, more replies: a small experiment with big results.",
    status: "published",
    author: "Ana Ruiz",
    tag: "Newsletter",
    featured: false,
    publishedAt: at(-21, 8, 0),
    visitors: 2960,
    openRate: 0.478,
    clicks: 266,
    members: 22,
    readMinutes: 5,
  },
];

/** Total posts on the site (the list shows the latest 10). */
export const POST_TOTAL = 48;

export const POST_TAGS: PostTag[] = ["Product", "Guides", "Company", "Newsletter", "Customers"];
export const POST_AUTHORS = ["Ana Ruiz", "Leo Brandt"];
