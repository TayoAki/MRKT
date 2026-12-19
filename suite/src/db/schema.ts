import { sql } from "drizzle-orm";
import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

/**
 * MRKT database schema (SQLite via libSQL + Drizzle). One workspace per database.
 * Timestamps are integer milliseconds (`mode: "timestamp_ms"` → Date in TS).
 * JSON columns use `mode: "json"` with a `$type<>()` for typing.
 */

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () =>
  integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`);
const updatedAt = () =>
  integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`)
    .$onUpdateFn(() => new Date());

/* ------------------------------------------------------------------ */
/* Platform                                                            */
/* ------------------------------------------------------------------ */

export const users = sqliteTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ["owner", "admin", "member"] }).notNull().default("member"),
  createdAt: createdAt(),
});

export const sessions = sqliteTable(
  "sessions",
  {
    /** SHA-256 of the session token (the raw token only lives in the cookie). */
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/** Key/value workspace settings (see src/server/settings.ts for keys and types). */
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value", { mode: "json" }).$type<unknown>(),
  updatedAt: updatedAt(),
});

export const apiKeys = sqliteTable("api_keys", {
  id: id(),
  name: text("name").notNull(),
  /** First 8 chars of the key, shown in the UI. */
  prefix: text("prefix").notNull(),
  keyHash: text("key_hash").notNull().unique(),
  createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
  lastUsedAt: integer("last_used_at", { mode: "timestamp_ms" }),
  createdAt: createdAt(),
});

export const jobs = sqliteTable(
  "jobs",
  {
    id: id(),
    type: text("type").notNull(),
    payload: text("payload", { mode: "json" }).$type<Record<string, unknown>>().notNull().default({}),
    runAt: integer("run_at", { mode: "timestamp_ms" }).notNull(),
    status: text("status", { enum: ["pending", "running", "done", "failed"] }).notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    /** Optional dedupe key: enqueue() skips if a pending job with the same key exists. */
    dedupeKey: text("dedupe_key"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("jobs_due_idx").on(t.status, t.runAt), index("jobs_dedupe_idx").on(t.dedupeKey)],
);

/* ------------------------------------------------------------------ */
/* CRM                                                                 */
/* ------------------------------------------------------------------ */

export const companies = sqliteTable("companies", {
  id: id(),
  name: text("name").notNull(),
  domain: text("domain"),
  industry: text("industry"),
  employees: integer("employees"),
  arr: integer("arr"),
  city: text("city"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const PERSON_STAGES = ["lead", "subscriber", "mql", "opportunity", "customer", "churned"] as const;
export type PersonStage = (typeof PERSON_STAGES)[number];

export const MODULE_IDS = ["crm", "email", "site", "analytics", "seo", "social"] as const;
export type ModuleKey = (typeof MODULE_IDS)[number];

export const people = sqliteTable(
  "people",
  {
    id: id(),
    firstName: text("first_name").notNull().default(""),
    lastName: text("last_name").notNull().default(""),
    email: text("email").notNull().unique(),
    companyId: text("company_id").references(() => companies.id, { onDelete: "set null" }),
    jobTitle: text("job_title"),
    stage: text("stage", { enum: PERSON_STAGES }).notNull().default("lead"),
    /** Lifetime value in whole dollars. */
    value: integer("value").notNull().default(0),
    score: integer("score").notNull().default(0),
    /** Owner display name (a teammate). */
    owner: text("owner"),
    city: text("city"),
    country: text("country"),
    tags: text("tags", { mode: "json" }).$type<string[]>().notNull().default([]),
    /** Email subscription. */
    subscribed: integer("subscribed", { mode: "boolean" }).notNull().default(false),
    subscribedAt: integer("subscribed_at", { mode: "timestamp_ms" }),
    unsubscribedAt: integer("unsubscribed_at", { mode: "timestamp_ms" }),
    /** How they arrived: website | import | dashboard | api | form. */
    source: text("source").notNull().default("dashboard"),
    /** Analytics visitor id linked when the person identified themselves. */
    visitorId: text("visitor_id"),
    lastTouchModule: text("last_touch_module", { enum: MODULE_IDS }),
    lastTouchLabel: text("last_touch_label"),
    lastTouchAt: integer("last_touch_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("people_company_idx").on(t.companyId), index("people_visitor_idx").on(t.visitorId), index("people_stage_idx").on(t.stage)],
);

export const DEAL_STAGE_IDS = ["new", "qualified", "meeting", "proposal", "negotiation", "won", "lost"] as const;
export type DealStageId = (typeof DEAL_STAGE_IDS)[number];

export const deals = sqliteTable(
  "deals",
  {
    id: id(),
    name: text("name").notNull(),
    companyId: text("company_id").references(() => companies.id, { onDelete: "set null" }),
    contactId: text("contact_id").references(() => people.id, { onDelete: "set null" }),
    amount: integer("amount").notNull().default(0),
    stage: text("stage", { enum: DEAL_STAGE_IDS }).notNull().default("new"),
    closeDate: integer("close_date", { mode: "timestamp_ms" }),
    probability: integer("probability").notNull().default(1),
    /** Order within a kanban column (ascending). */
    position: real("position").notNull().default(0),
    owner: text("owner"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("deals_stage_idx").on(t.stage)],
);

export const notes = sqliteTable(
  "notes",
  {
    id: id(),
    personId: text("person_id")
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    authorName: text("author_name"),
    createdAt: createdAt(),
  },
  (t) => [index("notes_person_idx").on(t.personId)],
);

/** Cross-module timeline. `personId` null = workspace-level activity. `text` may contain **bold** spans. */
export const activities = sqliteTable(
  "activities",
  {
    id: id(),
    personId: text("person_id").references(() => people.id, { onDelete: "cascade" }),
    module: text("module", { enum: MODULE_IDS }).notNull(),
    actor: text("actor").notNull(),
    text: text("text").notNull(),
    meta: text("meta", { mode: "json" }).$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [index("activities_person_idx").on(t.personId, t.createdAt), index("activities_created_idx").on(t.createdAt)],
);

/* ------------------------------------------------------------------ */
/* Email                                                               */
/* ------------------------------------------------------------------ */

export const CAMPAIGN_STATUSES = ["draft", "scheduled", "sending", "sent", "paused", "canceled"] as const;

export const campaigns = sqliteTable("campaigns", {
  id: id(),
  subject: text("subject").notNull().default(""),
  previewText: text("preview_text").notNull().default(""),
  fromName: text("from_name"),
  fromEmail: text("from_email"),
  bodyHtml: text("body_html").notNull().default(""),
  /** all | customers | engaged | leads | stage:<stage> | tag:<tag> */
  audience: text("audience").notNull().default("all"),
  status: text("status", { enum: CAMPAIGN_STATUSES }).notNull().default("draft"),
  /** both | email | web */
  publishTo: text("publish_to").notNull().default("email"),
  /** Set when the campaign was created from a website post. */
  postId: text("post_id"),
  scheduledAt: integer("scheduled_at", { mode: "timestamp_ms" }),
  sentAt: integer("sent_at", { mode: "timestamp_ms" }),
  recipients: integer("recipients").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** One email to one person (campaign or automation). */
export const emailSends = sqliteTable(
  "email_sends",
  {
    id: id(),
    campaignId: text("campaign_id").references(() => campaigns.id, { onDelete: "cascade" }),
    automationId: text("automation_id"),
    /** The automation step that sent this email (automation sends only), for per-step stats. */
    automationStepId: text("automation_step_id"),
    personId: text("person_id").references(() => people.id, { onDelete: "set null" }),
    email: text("email").notNull(),
    subject: text("subject").notNull(),
    status: text("status", { enum: ["queued", "sent", "failed", "bounced"] }).notNull().default("queued"),
    messageId: text("message_id"),
    error: text("error"),
    sentAt: integer("sent_at", { mode: "timestamp_ms" }),
    openedAt: integer("opened_at", { mode: "timestamp_ms" }),
    clickedAt: integer("clicked_at", { mode: "timestamp_ms" }),
    openCount: integer("open_count").notNull().default(0),
    clickCount: integer("click_count").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("sends_campaign_idx").on(t.campaignId), index("sends_person_idx").on(t.personId)],
);

export const emailEvents = sqliteTable(
  "email_events",
  {
    id: id(),
    sendId: text("send_id")
      .notNull()
      .references(() => emailSends.id, { onDelete: "cascade" }),
    type: text("type", { enum: ["open", "click", "unsubscribe"] }).notNull(),
    url: text("url"),
    createdAt: createdAt(),
  },
  (t) => [index("email_events_send_idx").on(t.sendId)],
);

/** Dev mailbox: every email "sent" while no SMTP server is configured lands here. */
export const outbox = sqliteTable("outbox", {
  id: id(),
  to: text("to").notNull(),
  from: text("from").notNull(),
  subject: text("subject").notNull(),
  html: text("html").notNull(),
  createdAt: createdAt(),
});

export type AutomationTrigger =
  | { type: "subscribed" }
  | { type: "form_submitted"; form?: string }
  | { type: "tag_added"; tag: string }
  | { type: "stage_changed"; stage: PersonStage };

export type AutomationStep =
  | { id: string; type: "email"; subject: string; previewText?: string; bodyHtml: string }
  | { id: string; type: "wait"; amount: number; unit: "minutes" | "hours" | "days" }
  | { id: string; type: "condition"; check: "opened_previous" | "clicked_previous" | "has_tag" | "is_customer"; tag?: string; yes: AutomationStep[]; no: AutomationStep[] }
  | { id: string; type: "add_tag"; tag: string }
  | { id: string; type: "set_stage"; stage: PersonStage }
  | { id: string; type: "notify"; message: string };

export const automations = sqliteTable("automations", {
  id: id(),
  name: text("name").notNull(),
  status: text("status", { enum: ["on", "off"] }).notNull().default("off"),
  trigger: text("trigger", { mode: "json" }).$type<AutomationTrigger>().notNull(),
  steps: text("steps", { mode: "json" }).$type<AutomationStep[]>().notNull().default([]),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const automationRuns = sqliteTable(
  "automation_runs",
  {
    id: id(),
    automationId: text("automation_id")
      .notNull()
      .references(() => automations.id, { onDelete: "cascade" }),
    personId: text("person_id")
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    /** Path of step ids already executed, e.g. ["s1","s2","c1:yes","s5"]. */
    path: text("path", { mode: "json" }).$type<string[]>().notNull().default([]),
    status: text("status", { enum: ["active", "waiting", "finished", "exited", "failed"] }).notNull().default("active"),
    lastSendId: text("last_send_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("runs_automation_idx").on(t.automationId)],
);

/* ------------------------------------------------------------------ */
/* Website                                                             */
/* ------------------------------------------------------------------ */

export const posts = sqliteTable(
  "posts",
  {
    id: id(),
    title: text("title").notNull().default(""),
    slug: text("slug").notNull(),
    excerpt: text("excerpt").notNull().default(""),
    html: text("html").notNull().default(""),
    /** Optional cover: a CSS gradient or an image URL. */
    cover: text("cover"),
    tag: text("tag"),
    status: text("status", { enum: ["draft", "scheduled", "published"] }).notNull().default("draft"),
    featured: integer("featured", { mode: "boolean" }).notNull().default(false),
    authorName: text("author_name"),
    scheduledAt: integer("scheduled_at", { mode: "timestamp_ms" }),
    publishedAt: integer("published_at", { mode: "timestamp_ms" }),
    newsletterCampaignId: text("newsletter_campaign_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("posts_slug_idx").on(t.slug)],
);

/* ------------------------------------------------------------------ */
/* Analytics                                                           */
/* ------------------------------------------------------------------ */

export const pageviews = sqliteTable(
  "pageviews",
  {
    id: id(),
    visitorId: text("visitor_id").notNull(),
    sessionId: text("session_id").notNull(),
    /** pageview | event */
    type: text("type", { enum: ["pageview", "event"] }).notNull().default("pageview"),
    name: text("name"),
    path: text("path").notNull(),
    title: text("title"),
    referrer: text("referrer"),
    utmSource: text("utm_source"),
    utmMedium: text("utm_medium"),
    utmCampaign: text("utm_campaign"),
    browser: text("browser"),
    os: text("os"),
    device: text("device"),
    country: text("country"),
    city: text("city"),
    /** Custom event properties from `mrkt.track(name, props)` (flat string/number/boolean map). */
    props: text("props", { mode: "json" }).$type<Record<string, string | number | boolean>>(),
    createdAt: createdAt(),
  },
  (t) => [
    index("pv_created_idx").on(t.createdAt),
    index("pv_session_idx").on(t.sessionId),
    index("pv_visitor_idx").on(t.visitorId),
  ],
);

export const goals = sqliteTable("goals", {
  id: id(),
  name: text("name").notNull(),
  type: text("type", { enum: ["path", "event"] }).notNull(),
  value: text("value").notNull(),
  createdAt: createdAt(),
});

/* ------------------------------------------------------------------ */
/* SEO                                                                 */
/* ------------------------------------------------------------------ */

export const keywords = sqliteTable(
  "keywords",
  {
    id: id(),
    keyword: text("keyword").notNull(),
    volume: integer("volume"),
    kd: integer("kd"),
    cpc: real("cpc"),
    competition: real("competition"),
    intent: text("intent"),
    trend: text("trend", { mode: "json" }).$type<number[]>(),
    /** Tracked position for the workspace domain (null = not ranking / not checked). */
    position: integer("position"),
    previousPosition: integer("previous_position"),
    rankingUrl: text("ranking_url"),
    lastCheckedAt: integer("last_checked_at", { mode: "timestamp_ms" }),
    saved: integer("saved", { mode: "boolean" }).notNull().default(false),
    tracked: integer("tracked", { mode: "boolean" }).notNull().default(false),
    source: text("source").notNull().default("manual"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("keywords_keyword_idx").on(t.keyword)],
);

/** Cached provider responses for keyword research (avoid paying twice). */
export const researchCache = sqliteTable("research_cache", {
  key: text("key").primaryKey(),
  value: text("value", { mode: "json" }).$type<unknown>(),
  createdAt: createdAt(),
});

export const audits = sqliteTable("audits", {
  id: id(),
  url: text("url").notNull(),
  status: text("status", { enum: ["queued", "running", "done", "failed"] }).notNull().default("queued"),
  maxPages: integer("max_pages").notNull().default(50),
  pagesCrawled: integer("pages_crawled").notNull().default(0),
  avgResponseMs: integer("avg_response_ms"),
  error: text("error"),
  startedAt: integer("started_at", { mode: "timestamp_ms" }),
  finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
  createdAt: createdAt(),
});

export const auditPages = sqliteTable(
  "audit_pages",
  {
    id: id(),
    auditId: text("audit_id")
      .notNull()
      .references(() => audits.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    statusCode: integer("status_code"),
    title: text("title"),
    metaDescription: text("meta_description"),
    h1Count: integer("h1_count"),
    wordCount: integer("word_count"),
    images: integer("images"),
    imagesMissingAlt: integer("images_missing_alt"),
    responseMs: integer("response_ms"),
  },
  (t) => [index("audit_pages_audit_idx").on(t.auditId)],
);

export const auditIssues = sqliteTable(
  "audit_issues",
  {
    id: id(),
    auditId: text("audit_id")
      .notNull()
      .references(() => audits.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    severity: text("severity", { enum: ["critical", "warning", "notice"] }).notNull(),
    pageUrl: text("page_url").notNull(),
    detail: text("detail"),
  },
  (t) => [index("audit_issues_audit_idx").on(t.auditId)],
);

/* ------------------------------------------------------------------ */
/* Social                                                              */
/* ------------------------------------------------------------------ */

export const SOCIAL_NETWORKS = ["bluesky", "mastodon", "webhook", "linkedin", "x", "instagram", "threads", "youtube"] as const;
export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];

export const channels = sqliteTable("channels", {
  id: id(),
  name: text("name").notNull(),
  network: text("network", { enum: SOCIAL_NETWORKS }).notNull(),
  handle: text("handle"),
  /** Network credentials (Bluesky: { identifier, appPassword, service }; Mastodon: { instance, token }; webhook: { url }). Never sent to the client. */
  credentials: text("credentials", { mode: "json" }).$type<Record<string, string>>(),
  status: text("status", { enum: ["active", "needs_reconnect", "disabled"] }).notNull().default("active"),
  group: text("group"),
  createdAt: createdAt(),
});

export const socialPosts = sqliteTable(
  "social_posts",
  {
    id: id(),
    channelId: text("channel_id")
      .notNull()
      .references(() => channels.id, { onDelete: "cascade" }),
    /** Shared id for posts created together in one composer submit. */
    groupId: text("group_id"),
    text: text("text").notNull(),
    scheduledAt: integer("scheduled_at", { mode: "timestamp_ms" }).notNull(),
    state: text("state", { enum: ["draft", "queue", "published", "error"] }).notNull().default("queue"),
    tag: text("tag"),
    method: text("method", { enum: ["web", "api", "mcp", "auto"] }).notNull().default("web"),
    publishedAt: integer("published_at", { mode: "timestamp_ms" }),
    externalUrl: text("external_url"),
    error: text("error"),
    postId: text("post_id"),
    /** Repeat rule: after a successful publish, the next occurrence is queued this far ahead. Null = never. */
    repeat: text("repeat", { enum: ["day", "week", "month"] }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("social_scheduled_idx").on(t.scheduledAt), index("social_state_idx").on(t.state)],
);
