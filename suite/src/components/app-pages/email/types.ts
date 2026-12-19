/**
 * Serializable shapes the Email pages receive from `src/server/email/queries.ts`.
 * Client-safe: types only.
 */

import type { AutomationStep, AutomationTrigger, PersonStage } from "@/db/schema";

export type CampaignStatus = "draft" | "scheduled" | "sending" | "sent" | "paused" | "canceled";

export type SeriesPoint = { key: string; label: string; title: string };

export type EmailKpi = {
  label: string;
  value: string;
  change: string;
  /** Judged by the metric's own direction; null when there's nothing to compare with. */
  good: boolean | null;
};

export type EmailPeriodData = {
  span: string;
  kpis: EmailKpi[];
  subscribers: {
    total: number;
    gained: number;
    current: number[];
    previous: number[];
    days: SeriesPoint[];
    floor: number;
  };
  sent: {
    total: number;
    previousTotal: number;
    current: number[];
    previous: number[];
    days: SeriesPoint[];
    previousDays: SeriesPoint[];
  };
};

export type EmailOverviewData = {
  newsletterName: string;
  subscribers: number;
  periods: Record<"7d" | "30d", EmailPeriodData>;
};

export type CampaignStatsRow = {
  recipients: number;
  delivered: number;
  opened: number;
  clicked: number;
  unsubscribed: number;
  bounced: number;
  openRate: number | null;
  clickRate: number | null;
};

export type CampaignRow = CampaignStatsRow & {
  id: string;
  subject: string;
  audience: string;
  audienceLabel: string;
  status: CampaignStatus;
  publishTo: string;
  scheduledAt: Date | null;
  sentAt: Date | null;
  updatedAt: Date;
};

export type CampaignReport = {
  campaign: CampaignRow;
  topLinks: { url: string; clicks: number; people: number }[];
  recentOpens: { name: string; email: string; at: Date; personId: string | null }[];
  failed: number;
  postSlug: string | null;
};

export type AudienceOption = {
  id: string;
  label: string;
  description: string;
  group: "lists" | "stages" | "tags";
  count: number;
};

export type ComposerCampaign = {
  id: string;
  subject: string;
  previewText: string;
  fromName: string;
  fromEmail: string;
  bodyHtml: string;
  audience: string;
  status: CampaignStatus;
  publishTo: "both" | "email" | "web";
  scheduledAt: Date | null;
  sentAt: Date | null;
  recipients: number;
};

export type BestTime = {
  /** 7 rows (Mon–Sun) × 6 slots (6 AM, 9 AM, 12 PM, 3 PM, 6 PM, 9 PM), 0–1. */
  grid: number[][];
  opens: number;
  peak: { day: number; slot: number };
} | null;

export type ComposerData = {
  campaign: ComposerCampaign;
  audiences: AudienceOption[];
  unsubscribed: number;
  sample: { firstName: string; lastName: string; company: string | null; city: string | null; email: string };
  defaults: { fromName: string; fromEmail: string; siteDomain: string; newsletterName: string; workspaceName: string; postalAddress: string };
  templateBytes: number;
  bestTime: BestTime;
  stats: CampaignStatsRow | null;
  aiEnabled: boolean;
  /** Present when the campaign was published to the website. */
  postSlug: string | null;
};

export type OutboxItem = { id: string; to: string; from: string; subject: string; createdAt: Date };

export type OutboxData = {
  mode: "smtp" | "outbox";
  items: OutboxItem[];
  total: number;
  selected: (OutboxItem & { html: string }) | null;
};

export type AutomationSummary = { id: string; name: string; status: "on" | "off"; trigger: AutomationTrigger };

export type StepStats = { reached: number; sent?: number; opened?: number; clicked?: number; yes?: number; no?: number };

export type AutomationStats = {
  entered: number;
  inFlow: number;
  finished: number;
  failed: number;
  exited: number;
  steps: Record<string, StepStats>;
  /** Finished runs per path end, keyed by list key ("root", "<conditionId>:yes|no"). */
  ends: Record<string, number>;
};

export type AutomationsData = {
  list: AutomationSummary[];
  current: (AutomationSummary & { steps: AutomationStep[] }) | null;
  stats: AutomationStats;
  tags: string[];
  stages: PersonStage[];
};
