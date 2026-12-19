import type { ModuleId, TagColor } from "@/lib/modules";

/**
 * CRM view model shared by the server (queries, actions) and the client components.
 * Plain types and constants only: safe to import anywhere.
 */

/* ------------------------------------------------------------------ */
/* Stages                                                              */
/* ------------------------------------------------------------------ */

export type Stage = "lead" | "subscriber" | "mql" | "opportunity" | "customer" | "churned";
export const STAGE_ORDER: Stage[] = ["lead", "subscriber", "mql", "opportunity", "customer", "churned"];
export const STAGES: Record<Stage, { label: string; color: TagColor }> = {
  lead: { label: "Lead", color: "gray" },
  subscriber: { label: "Subscriber", color: "sky" },
  mql: { label: "MQL", color: "purple" },
  opportunity: { label: "Opportunity", color: "orange" },
  customer: { label: "Customer", color: "green" },
  churned: { label: "Churned", color: "red" },
};

export type DealStage = "new" | "qualified" | "meeting" | "proposal" | "negotiation" | "won" | "lost";
export const DEAL_STAGES: Array<{ id: DealStage; label: string; color: TagColor }> = [
  { id: "new", label: "New", color: "red" },
  { id: "qualified", label: "Qualified", color: "purple" },
  { id: "meeting", label: "Meeting", color: "sky" },
  { id: "proposal", label: "Proposal", color: "turquoise" },
  { id: "negotiation", label: "Negotiation", color: "orange" },
  { id: "won", label: "Won", color: "green" },
  { id: "lost", label: "Lost", color: "gray" },
];
export const dealStageLabel = (id: DealStage) => DEAL_STAGES.find((s) => s.id === id)?.label ?? id;
export const isOpenDeal = (stage: DealStage) => stage !== "won" && stage !== "lost";

/* ------------------------------------------------------------------ */
/* Records                                                             */
/* ------------------------------------------------------------------ */

export type CompanyRef = { id: string; name: string; domain: string | null };

export type PersonRow = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  companyId: string | null;
  company: CompanyRef | null;
  jobTitle: string;
  stage: Stage;
  value: number;
  score: number;
  owner: string;
  city: string;
  country: string;
  tags: string[];
  subscribed: boolean;
  lastTouch: { module: ModuleId; label: string; at: Date } | null;
  createdAt: Date;
};

export const fullName = (p: { firstName: string; lastName: string }) => `${p.firstName} ${p.lastName}`.trim();

/** Fields the client may change on a person (validated again on the server). */
export type PersonPatch = Partial<{
  firstName: string;
  lastName: string;
  email: string;
  jobTitle: string;
  stage: Stage;
  owner: string;
  companyId: string | null;
  score: number;
  value: number;
  tags: string[];
  city: string;
  country: string;
  subscribed: boolean;
}>;

export type TimelineEntry = {
  id: string;
  module: ModuleId;
  actor: string;
  text: string;
  at: Date;
  /** Twenty "updated N fields" diff, when the entry records field edits. */
  changes?: Array<{ field: string; from: string; to: string }>;
};

export type EmailEntry = {
  id: string;
  subject: string;
  campaignId: string | null;
  status: "queued" | "sent" | "failed" | "bounced";
  sentAt: Date | null;
  openedAt: Date | null;
  clickedAt: Date | null;
  openCount: number;
  clickCount: number;
};

export type NoteEntry = { id: string; body: string; author: string; at: Date };

export type DealRow = {
  id: string;
  name: string;
  companyId: string | null;
  company: CompanyRef | null;
  contactId: string | null;
  contact: { id: string; name: string } | null;
  amount: number;
  stage: DealStage;
  closeDate: Date | null;
  probability: number;
  position: number;
  owner: string;
};

export type PersonDetail = {
  person: PersonRow;
  timeline: TimelineEntry[];
  emails: EmailEntry[];
  notes: NoteEntry[];
  /** Deals where the person is the point of contact. */
  deals: DealRow[];
  /** Other open deals at the person's company (for "Add to deal"). */
  companyDeals: DealRow[];
};

/* ------------------------------------------------------------------ */
/* Table: columns, views, URL params                                   */
/* ------------------------------------------------------------------ */

export type ColKey = "name" | "email" | "company" | "jobTitle" | "stage" | "value" | "lastTouch" | "score" | "owner" | "addedAt";
export type ColKind = "text" | "select" | "score" | "readonly";
export type Column = { key: ColKey; label: string; width: number; kind: ColKind; align?: "right" };

/** Twenty record table columns (SITE_SPEC 7.2), widths in px. */
export const COLUMNS: Column[] = [
  { key: "name", label: "Name", width: 220, kind: "text" },
  { key: "email", label: "Email", width: 220, kind: "text" },
  { key: "company", label: "Company", width: 180, kind: "select" },
  { key: "jobTitle", label: "Job title", width: 180, kind: "text" },
  { key: "stage", label: "Stage", width: 130, kind: "select" },
  { key: "value", label: "Lifetime value", width: 130, kind: "text", align: "right" },
  { key: "lastTouch", label: "Last touch", width: 160, kind: "readonly" },
  { key: "score", label: "Score", width: 110, kind: "score" },
  { key: "owner", label: "Owner", width: 150, kind: "select" },
  { key: "addedAt", label: "Added", width: 130, kind: "readonly" },
];
const COL_KEYS = new Set<string>(COLUMNS.map((c) => c.key));

export type ViewId = "all" | "customers" | "leads" | "newsletter";
export const VIEWS: Array<{ value: ViewId; label: string; picker: string }> = [
  { value: "all", label: "All", picker: "All people" },
  { value: "customers", label: "Customers", picker: "Customers" },
  { value: "leads", label: "Leads", picker: "Leads" },
  { value: "newsletter", label: "Newsletter", picker: "Newsletter" },
];

export type Sort = { key: ColKey; dir: "asc" | "desc" } | null;
export type Filters = { stages: Stage[]; owners: string[] };

export const PAGE_SIZE = 50;

/** Everything that selects the rows of the people table (mirrors the URL). */
export type ListParams = {
  view: ViewId;
  q: string;
  sort: Sort;
  filters: Filters;
  page: number;
};

export const DEFAULT_PARAMS: ListParams = { view: "all", q: "", sort: null, filters: { stages: [], owners: [] }, page: 1 };

type RawParams = Record<string, string | string[] | undefined> | URLSearchParams;

function read(raw: RawParams, key: string): string {
  const v = raw instanceof URLSearchParams ? raw.get(key) : raw[key];
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

/** Parses the people table state from search params (server page, export route, client). */
export function parseListParams(raw: RawParams): ListParams {
  const view = read(raw, "view");
  const sortKey = read(raw, "sort");
  const dir = read(raw, "dir");
  const stages = read(raw, "stage")
    .split(",")
    .filter((s): s is Stage => (STAGE_ORDER as string[]).includes(s));
  const owners = read(raw, "owner")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);
  const page = Math.max(1, Math.min(100_000, Math.floor(Number(read(raw, "page")) || 1)));
  return {
    view: (VIEWS.some((v) => v.value === view) ? view : "all") as ViewId,
    q: read(raw, "q").slice(0, 200),
    sort: COL_KEYS.has(sortKey) ? { key: sortKey as ColKey, dir: dir === "desc" ? "desc" : "asc" } : null,
    filters: { stages, owners },
    page,
  };
}

/** Serializes list params (plus extras such as person/new) into a query string without "?". */
export function listQuery(p: ListParams, extra: Record<string, string | null | undefined> = {}): string {
  const qs = new URLSearchParams();
  if (p.view !== "all") qs.set("view", p.view);
  if (p.q.trim()) qs.set("q", p.q.trim());
  if (p.sort) {
    qs.set("sort", p.sort.key);
    qs.set("dir", p.sort.dir);
  }
  if (p.filters.stages.length) qs.set("stage", p.filters.stages.join(","));
  if (p.filters.owners.length) qs.set("owner", p.filters.owners.join(","));
  if (p.page > 1) qs.set("page", String(p.page));
  for (const [k, v] of Object.entries(extra)) if (v) qs.set(k, v);
  return qs.toString();
}

/** Aggregates over the whole filtered view (not just the current page). */
export type PeopleStats = {
  count: number;
  value: { sum: number; avg: number; min: number; max: number };
  score: { sum: number; avg: number; min: number; max: number };
  /** Empty cells per column. */
  empty: Record<ColKey, number>;
};

export type PeopleList = {
  rows: PersonRow[];
  total: number;
  stats: PeopleStats;
};

/* ------------------------------------------------------------------ */
/* Activity sentences                                                  */
/* ------------------------------------------------------------------ */

const VERBS = new Set(["read", "sent", "won", "lost", "made", "left", "met", "got", "found", "set", "put", "ran", "shared", "wrote", "took", "gave", "became", "bought"]);

/**
 * Activity text is either a sentence about the actor ("Viewed the pricing page") or about an
 * object ("Deal **X** moved to Proposal"). Returns whether it starts with a verb, so feeds can
 * render "<Actor> viewed the pricing page".
 */
export function startsWithVerb(text: string): boolean {
  const m = /^([A-Za-z]+)\b/.exec(text);
  if (!m) return false;
  const w = m[1];
  if (w[0] === w[0].toLowerCase()) return true;
  const lower = w.toLowerCase();
  return VERBS.has(lower) || (lower.length > 3 && lower.endsWith("ed"));
}

export function lowerFirst(text: string): string {
  return text.replace(/^([A-Z])(?=[a-z])/, (c) => c.toLowerCase());
}

export function upperFirst(text: string): string {
  return text.replace(/^([a-z])/, (c) => c.toUpperCase());
}
