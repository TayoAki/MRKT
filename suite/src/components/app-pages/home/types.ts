import type { ModuleId } from "@/lib/modules";
import type { DealStage } from "@/components/app-pages/crm/model";

/** Serializable data for the Home page (built by src/server/home/queries.ts). */

export type HomeRange = 7 | 30 | 90;
export const HOME_RANGES: HomeRange[] = [7, 30, 90];

export type HomeMetric = {
  key: "visitors" | "contacts" | "open" | "pipeline" | "keywords";
  value: number | null;
  /** Change vs the previous period: percent, or points/absolute where noted by `deltaSuffix`. */
  delta?: number;
  deltaSuffix?: string;
};

export type TodayItem = {
  id: string;
  at: Date;
  module: ModuleId;
  title: string;
  meta: string;
  href: string;
};

export type HomeCampaign = {
  id: string;
  subject: string;
  list: string;
  status: "draft" | "scheduled" | "sending" | "sent" | "paused" | "canceled";
  recipients: number;
  openRate: number | null;
  date: Date | null;
};

export type HomeActivity = {
  id: string;
  module: ModuleId;
  actor: string;
  text: string;
  at: Date;
  personId: string | null;
};

export type HomeData = {
  range: HomeRange;
  greeting: string;
  firstName: string;
  workspaceName: string;
  metrics: HomeMetric[];
  audience: { total: number; added: number; series: number[]; previous: number[]; labels: string[] };
  today: { label: string; items: TodayItem[]; now: Date };
  pipeline: { total: number; count: number; stages: Array<{ id: DealStage; count: number; amount: number }> };
  campaigns: HomeCampaign[];
  topPages: Array<{ path: string; visitors: number }>;
  activity: HomeActivity[];
};
