/** Serializable dashboard data passed from the analytics page (server) to its client components. */
import type { DimensionId } from "./config";
import type { Unit } from "./periods";

export type Totals = {
  visitors: number;
  /** Visits (sessions). */
  visits: number;
  views: number;
  /** Visits with a single page view. */
  bounces: number;
  /** Summed visit time in seconds (last − first event per visit). */
  totaltime: number;
};

export type SeriesPoint = Totals & { start: number; label: string; title: string; future: boolean };

export type TableRow = {
  /** Raw value used for filters (`country=eq.US`). */
  value: string;
  /** Display label ("United States"). */
  label: string;
  count: number;
  /** Icon key resolved by the UI ("favicon", "direct", "chrome", "flag" …). */
  icon?: string;
  /** Favicon domain or flag emoji, depending on the icon key. */
  meta?: string;
};

export type GoalStat = { id: string; name: string; type: "path" | "event"; value: string; converted: number; total: number };

export type DashboardData = {
  /** Window + filter signature these numbers belong to. */
  sig: string;
  now: number;
  tz: string;
  /** Earliest tracked event (for "All time"), null when nothing was tracked yet. */
  firstAt: number | null;
  unit: Unit;
  rangeLabel: string;
  series: SeriesPoint[];
  /** Same buckets one period earlier (null for All time). */
  previous: SeriesPoint[] | null;
  totals: Totals;
  prevTotals: Totals | null;
  tables: Record<DimensionId, TableRow[]>;
  /** Sun..Sat × 24 hours, in the workspace time zone. */
  heatmap: { visitors: number[][]; views: number[][] };
  goals: GoalStat[];
  /** Distinct visitors in the last 5 minutes (filters applied). */
  realtime: number;
  /** Server compute time for the dashboard numbers (ms). */
  computeMs: number;
};

export type SiteInfo = {
  domain: string;
  siteId: string;
  /** Absolute URL of the tracker script. */
  scriptUrl: string;
};
