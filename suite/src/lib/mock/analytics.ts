/**
 * Web analytics mock data (SITE_SPEC 8, 7.9). Deterministic: every number comes from a seeded
 * PRNG at module scope and the fixed mock NOW (Thu Dec 17, 2026 11:20).
 *
 * The daily series runs from the site's first tracked day (Jan 1, 2025) to today. It is
 * calibrated so the canonical "Last 30 days" view reads exactly like the spec:
 * Visitors 24,912 (+12%) · Visits 32.6K (+9%) · Views 78.2K (+15%) · Bounce 38% (−4%) ·
 * Visit duration 2m 41s (+6%), ending at ~1,050 visitors a day.
 */
import { MONTHS, DAYS } from "@/lib/format";
import { NOW } from "@/lib/mock/now";
import { hashString, mulberry32 } from "@/lib/mock/random";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type Totals = {
  visitors: number;
  visits: number;
  views: number;
  /** Visits that bounced. */
  bounces: number;
  /** Total visit time in seconds. */
  totaltime: number;
};

export type Bucket = Totals & {
  key: string;
  /** Short axis label: "Dec 12", "9 AM", "Jul". */
  label: string;
  /** Tooltip / toast title: "Sat, Dec 12", "Dec 17, 9:00 AM", "July 2026". */
  title: string;
  /** Bucket lies after NOW (rendered empty). */
  future?: boolean;
};

export type Unit = "hour" | "day" | "month";

export type DatePreset =
  | "0day"
  | "24hour"
  | "0week"
  | "7day"
  | "0month"
  | "30day"
  | "90day"
  | "0year"
  | "6month"
  | "12month"
  | "all";

/** Umami date presets, grouped as in its date menu (separators between groups). */
export const DATE_PRESET_GROUPS: Array<Array<{ value: DatePreset; label: string }>> = [
  [
    { value: "0day", label: "Today" },
    { value: "24hour", label: "Last 24 hours" },
  ],
  [
    { value: "0week", label: "This week" },
    { value: "7day", label: "Last 7 days" },
  ],
  [
    { value: "0month", label: "This month" },
    { value: "30day", label: "Last 30 days" },
    { value: "90day", label: "Last 90 days" },
    { value: "0year", label: "This year" },
  ],
  [
    { value: "6month", label: "Last 6 months" },
    { value: "12month", label: "Last 12 months" },
  ],
  [{ value: "all", label: "All time" }],
];

export const DATE_PRESETS: Array<{ value: DatePreset; label: string }> = DATE_PRESET_GROUPS.flat();
export const DEFAULT_PRESET: DatePreset = "30day";
export const isPreset = (v: string | null | undefined): v is DatePreset => !!v && DATE_PRESETS.some((p) => p.value === v);

export const SITE_DOMAIN = "northwind.studio";
export const LIVE_VISITORS = 27;

/* ------------------------------------------------------------------ */
/* Daily series                                                        */
/* ------------------------------------------------------------------ */

const LAUNCH = new Date(2025, 0, 1);
const TODAY = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate());
const DAY_MS = 86_400_000;

/** Day index (0 = launch day) of a local calendar date. */
function dayIndexOf(d: Date): number {
  return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - LAUNCH.getTime()) / DAY_MS);
}
function dateOfIndex(i: number): Date {
  return new Date(LAUNCH.getFullYear(), LAUNCH.getMonth(), LAUNCH.getDate() + i);
}

const TODAY_INDEX = dayIndexOf(TODAY);
/** Weekly seasonality, Sun..Sat: weekdays busy, weekends quiet. */
const WEEKDAY = [0.72, 1.05, 1.12, 1.1, 1.06, 0.95, 0.7];
/** Hour-of-day profile (local time), peaks mid-morning and mid-afternoon. */
const HOUR_RAW = [0.18, 0.12, 0.09, 0.08, 0.09, 0.14, 0.28, 0.52, 0.82, 1, 1.04, 0.98, 0.9, 0.94, 0.98, 0.95, 0.86, 0.74, 0.62, 0.55, 0.5, 0.44, 0.36, 0.26];
const HOUR_SUM = HOUR_RAW.reduce((s, v) => s + v, 0);
export const HOUR_PROFILE = HOUR_RAW.map((v) => v / HOUR_SUM);

type Day = Totals & { index: number; date: Date };

/** Canonical "Last 30 days" totals (current, previous). */
const TARGET = {
  cur: { visitors: 24_912, visits: 32_618, views: 78_212, bounce: 0.38, duration: 161 },
  prev: { visitors: 22_243, visits: 29_925, views: 68_010, bounce: 0.3958, duration: 152 },
};

function buildDaily(): Day[] {
  const rand = mulberry32(20261217);
  const growth = Math.log(1.12) / 30;
  const n = TODAY_INDEX + 1;
  const raw: number[] = [];
  const noise: Array<[number, number, number, number]> = [];
  for (let i = 0; i < n; i++) {
    const dow = dateOfIndex(i).getDay();
    const trend = 1050 * Math.exp(growth * (i - TODAY_INDEX));
    // The spring-launch build-up lifts the last two weeks.
    const lift = i > TODAY_INDEX - 14 ? 1 + 0.3 * Math.pow((i - (TODAY_INDEX - 14)) / 14, 1.4) : 1;
    raw.push(trend * lift * WEEKDAY[dow] * (1 + 0.14 * (rand() - 0.5)));
    noise.push([1 + 0.08 * (rand() - 0.5), 1 + 0.06 * (rand() - 0.5), 1 + 0.1 * (rand() - 0.5), 1 + 0.16 * (rand() - 0.5)]);
  }
  const curStart = TODAY_INDEX - 29;
  const prevStart = TODAY_INDEX - 59;
  const sum = (a: number[], from: number, to: number) => a.slice(from, to + 1).reduce((s, v) => s + v, 0);

  // Calibrate visitors: older days get one factor so cur/prev is exactly the target ratio.
  const sCur = sum(raw, curStart, TODAY_INDEX);
  const sPrev = sum(raw, prevStart, curStart - 1);
  const older = sCur / ((TARGET.cur.visitors / TARGET.prev.visitors) * sPrev);
  const scale = TARGET.cur.visitors / sCur;
  const visitors = raw.map((v, i) => Math.round(v * scale * (i < curStart ? older : 1)));
  // Rounding residuals land on the last day of each window.
  visitors[TODAY_INDEX] += TARGET.cur.visitors - sum(visitors, curStart, TODAY_INDEX);
  visitors[curStart - 1] += TARGET.prev.visitors - sum(visitors, prevStart, curStart - 1);

  const ratios = (i: number) => {
    const t = i >= curStart ? TARGET.cur : TARGET.prev;
    return {
      views: t.views / t.visitors,
      visits: t.visits / t.visitors,
      bounce: t.bounce,
      duration: t.duration,
    };
  };

  const days: Day[] = visitors.map((v, i) => {
    const r = ratios(i);
    const [nv, ns, nb, nd] = noise[i];
    const visits = Math.round(v * r.visits * ns);
    return {
      index: i,
      date: dateOfIndex(i),
      visitors: v,
      views: Math.round(v * r.views * nv),
      visits,
      bounces: Math.round(visits * r.bounce * nb),
      totaltime: Math.round(visits * r.duration * nd),
    };
  });

  // Make the two calibrated windows land exactly on the targets: scale the window evenly,
  // then put the last few units of rounding on its final day.
  const fix = (from: number, to: number, t: (typeof TARGET)["cur"]) => {
    const tot = (k: keyof Totals) => days.slice(from, to + 1).reduce((s, d) => s + d[k], 0);
    const goal: Partial<Record<keyof Totals, number>> = {
      views: t.views,
      visits: t.visits,
      bounces: Math.round(t.visits * t.bounce),
      totaltime: Math.round(t.visits * t.duration),
    };
    for (const k of ["views", "visits", "bounces", "totaltime"] as const) {
      const f = goal[k]! / tot(k);
      for (let i = from; i <= to; i++) days[i][k] = Math.round(days[i][k] * f);
      days[to][k] += goal[k]! - tot(k);
    }
  };
  fix(curStart, TODAY_INDEX, TARGET.cur);
  fix(prevStart, curStart - 1, TARGET.prev);
  return days;
}

export const DAILY: Day[] = buildDaily();

/** The plain 30-day series `{ date, visitors, views }` (SITE_SPEC 8), plus the previous period. */
export const SERIES_30: Array<{ date: string; visitors: number; views: number }> = DAILY.slice(-30).map((d) => ({
  date: isoDay(d.date),
  visitors: d.visitors,
  views: d.views,
}));
export const SERIES_30_PREVIOUS: Array<{ date: string; visitors: number; views: number }> = DAILY.slice(-60, -30).map((d) => ({
  date: isoDay(d.date),
  visitors: d.visitors,
  views: d.views,
}));

function isoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/* ------------------------------------------------------------------ */
/* Windows (buckets for a preset + offset)                             */
/* ------------------------------------------------------------------ */

const ZERO: Totals = { visitors: 0, visits: 0, views: 0, bounces: 0, totaltime: 0 };
const FULL_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const FULL_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function hash01(key: string): number {
  return hashString(key) / 4294967296;
}

/** Deterministic multiplier in [1 - spread, 1 + spread]. */
export function jitter(key: string, spread: number): number {
  return 1 + spread * (hash01(key) * 2 - 1);
}

function dayTotals(i: number): Totals {
  const d = DAILY[i];
  return d ? { visitors: d.visitors, visits: d.visits, views: d.views, bounces: d.bounces, totaltime: d.totaltime } : ZERO;
}

function add(a: Totals, b: Totals): Totals {
  return {
    visitors: a.visitors + b.visitors,
    visits: a.visits + b.visits,
    views: a.views + b.views,
    bounces: a.bounces + b.bounces,
    totaltime: a.totaltime + b.totaltime,
  };
}

function scaleTotals(t: Totals, f: number): Totals {
  return {
    visitors: Math.round(t.visitors * f),
    visits: Math.round(t.visits * f),
    views: Math.round(t.views * f),
    bounces: Math.round(t.bounces * f),
    totaltime: Math.round(t.totaltime * f),
  };
}

function hourLabel(h: number): string {
  return `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;
}

const NOW_HOUR = NOW.getHours();
const NOW_MIN = NOW.getMinutes();

/** Totals for one hour of one day (index), scaled from the day by the hour profile. */
function hourTotals(dayIndex: number, hour: number): Totals {
  if (dayIndex > TODAY_INDEX || (dayIndex === TODAY_INDEX && hour > NOW_HOUR)) return ZERO;
  const partial = dayIndex === TODAY_INDEX && hour === NOW_HOUR ? NOW_MIN / 60 : 1;
  return scaleTotals(dayTotals(dayIndex), HOUR_PROFILE[hour] * jitter(`h:${dayIndex}:${hour}`, 0.18) * partial);
}

function dayBucket(i: number): Bucket {
  const d = dateOfIndex(i);
  return {
    key: `d${i}`,
    label: `${MONTHS[d.getMonth()]} ${d.getDate()}`,
    title: `${FULL_DAYS[d.getDay()].slice(0, 3)}, ${MONTHS[d.getMonth()]} ${d.getDate()}`,
    future: i > TODAY_INDEX,
    ...(i > TODAY_INDEX ? ZERO : dayTotals(i)),
  };
}

function monthBucket(year: number, month: number, withYear: boolean): Bucket {
  let t = ZERO;
  const first = dayIndexOf(new Date(year, month, 1));
  const last = dayIndexOf(new Date(year, month + 1, 0));
  for (let i = Math.max(0, first); i <= Math.min(last, TODAY_INDEX); i++) t = add(t, dayTotals(i));
  return {
    key: `m${year}-${month}`,
    label: withYear && month === 0 ? `${MONTHS[month]} ${String(year).slice(2)}` : MONTHS[month],
    title: `${FULL_MONTHS[month]} ${year}`,
    future: first > TODAY_INDEX,
    ...t,
  };
}

export type Window = {
  preset: DatePreset;
  offset: number;
  unit: Unit;
  buckets: Bucket[];
  /** Range text for the trigger when stepped away from the present: "Oct 18 – Nov 16, 2026". */
  rangeLabel: string;
  /** Short noun for the period, used by the period stepper's labels. */
  step: string;
};

function fmtDay(d: Date, withYear = false): string {
  return `${MONTHS[d.getMonth()]} ${d.getDate()}${withYear ? `, ${d.getFullYear()}` : ""}`;
}

function dayRangeWindow(preset: DatePreset, offset: number, from: number, to: number, step: string): Window {
  const buckets: Bucket[] = [];
  for (let i = from; i <= to; i++) buckets.push(dayBucket(i));
  const a = dateOfIndex(from);
  const b = dateOfIndex(to);
  const sameYear = a.getFullYear() === b.getFullYear();
  return {
    preset,
    offset,
    unit: "day",
    buckets,
    rangeLabel: `${fmtDay(a, !sameYear)} – ${fmtDay(b, true)}`,
    step,
  };
}

/** Buckets for a date preset stepped back `offset` periods (offset ≤ 0). */
export function getWindow(preset: DatePreset, offset = 0): Window {
  const o = Math.min(0, Math.trunc(offset));
  switch (preset) {
    case "0day": {
      const day = TODAY_INDEX + o;
      const d = dateOfIndex(day);
      return {
        preset,
        offset: o,
        unit: "hour",
        buckets: Array.from({ length: 24 }, (_, h) => ({
          key: `h${day}-${h}`,
          label: hourLabel(h),
          title: `${fmtDay(d)}, ${h % 12 || 12}:00 ${h < 12 ? "AM" : "PM"}`,
          future: day === TODAY_INDEX && h > NOW_HOUR,
          ...hourTotals(day, h),
        })),
        rangeLabel: o === -1 ? "Yesterday" : fmtDay(d, true),
        step: "day",
      };
    }
    case "24hour": {
      const end = TODAY_INDEX * 24 + NOW_HOUR + o * 24;
      const buckets: Bucket[] = [];
      for (let k = end - 23; k <= end; k++) {
        const day = Math.floor(k / 24);
        const h = ((k % 24) + 24) % 24;
        const d = dateOfIndex(day);
        buckets.push({ key: `h${day}-${h}`, label: hourLabel(h), title: `${fmtDay(d)}, ${h % 12 || 12}:00 ${h < 12 ? "AM" : "PM"}`, ...hourTotals(day, h) });
      }
      const a = dateOfIndex(Math.floor((end - 23) / 24));
      const b = dateOfIndex(Math.floor(end / 24));
      return { preset, offset: o, unit: "hour", buckets, rangeLabel: `${fmtDay(a)} – ${fmtDay(b, true)}`, step: "24 hours" };
    }
    case "0week": {
      const start = TODAY_INDEX - TODAY.getDay() + o * 7;
      return dayRangeWindow(preset, o, start, start + 6, "week");
    }
    case "7day":
      return dayRangeWindow(preset, o, TODAY_INDEX - 6 + o * 7, TODAY_INDEX + o * 7, "7 days");
    case "30day":
      return dayRangeWindow(preset, o, TODAY_INDEX - 29 + o * 30, TODAY_INDEX + o * 30, "30 days");
    case "90day":
      return dayRangeWindow(preset, o, TODAY_INDEX - 89 + o * 90, TODAY_INDEX + o * 90, "90 days");
    case "0month": {
      const first = new Date(TODAY.getFullYear(), TODAY.getMonth() + o, 1);
      const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
      const w = dayRangeWindow(preset, o, dayIndexOf(first), dayIndexOf(last), "month");
      return { ...w, rangeLabel: `${FULL_MONTHS[first.getMonth()]} ${first.getFullYear()}` };
    }
    case "0year": {
      const year = TODAY.getFullYear() + o;
      return {
        preset,
        offset: o,
        unit: "month",
        buckets: Array.from({ length: 12 }, (_, m) => monthBucket(year, m, false)),
        rangeLabel: String(year),
        step: "year",
      };
    }
    case "6month":
    case "12month": {
      const n = preset === "6month" ? 6 : 12;
      const buckets: Bucket[] = [];
      for (let k = n - 1; k >= 0; k--) {
        const d = new Date(TODAY.getFullYear(), TODAY.getMonth() - k + o * n, 1);
        buckets.push(monthBucket(d.getFullYear(), d.getMonth(), true));
      }
      return {
        preset,
        offset: o,
        unit: "month",
        buckets,
        rangeLabel: `${buckets[0].title.slice(0, 3)} ${buckets[0].title.slice(-4)} – ${buckets[n - 1].title.slice(0, 3)} ${buckets[n - 1].title.slice(-4)}`,
        step: `${n} months`,
      };
    }
    case "all":
    default: {
      const buckets: Bucket[] = [];
      for (let y = LAUNCH.getFullYear(); y <= TODAY.getFullYear(); y++) {
        for (let m = 0; m < 12; m++) {
          if (y === TODAY.getFullYear() && m > TODAY.getMonth()) break;
          buckets.push(monthBucket(y, m, true));
        }
      }
      return { preset: "all", offset: 0, unit: "month", buckets, rangeLabel: "All time", step: "" };
    }
  }
}

/** The comparison window: same preset, one period earlier. `null` for All time. */
export function previousWindow(w: Window): Window | null {
  if (w.preset === "all") return null;
  return getWindow(w.preset, w.offset - 1);
}

export function sumBuckets(buckets: Bucket[]): Totals {
  return buckets.reduce<Totals>((t, b) => add(t, b), ZERO);
}

/** Display metrics derived from totals. */
export function deriveMetrics(t: Totals) {
  return {
    visitors: t.visitors,
    visits: t.visits,
    views: t.views,
    bounceRate: t.visits ? t.bounces / t.visits : 0,
    duration: t.visits ? t.totaltime / t.visits : 0,
  };
}
export type MetricKey = keyof ReturnType<typeof deriveMetrics>;

/** Relative change in percent, rounded; null when there is nothing to compare against. */
export function percentChange(cur: number, prev: number): number | null {
  if (!prev) return null;
  return Math.round(((cur - prev) / prev) * 100);
}

/* ------------------------------------------------------------------ */
/* Breakdown tables                                                    */
/* ------------------------------------------------------------------ */

export type BreakdownRow = {
  label: string;
  /** Base share of traffic for this dimension. */
  share: number;
  /** Icon key resolved by the UI ("favicon", "direct", "chrome", "flag" …). */
  icon?: string;
  /** Favicon domain, flag emoji or muted suffix, depending on the icon key. */
  meta?: string;
};

export type BreakdownTable = {
  id: string;
  /** Filter field shown on chips: "Path", "Referrer", "Country" … */
  field: string;
  /** Header of the label column. */
  head: string;
  /** Multiplier from visitors to this table's total (pages count more than visitors). */
  weight: number;
  rows: BreakdownRow[];
};

const flag = (cc: string) => String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)));

export const TABLES: Record<string, BreakdownTable> = {
  path: {
    id: "path",
    field: "Path",
    head: "Path",
    weight: 1.6,
    rows: [
      { label: "/", share: 0.31 },
      { label: "/pricing", share: 0.14 },
      { label: "/blog/six-tools-one-record", share: 0.11 },
      { label: "/features/crm", share: 0.08 },
      { label: "/docs/self-hosting", share: 0.07 },
      { label: "/blog/field-notes-spring", share: 0.06 },
      { label: "/changelog", share: 0.045 },
      { label: "/about", share: 0.035 },
      { label: "/features/email", share: 0.03 },
      { label: "/docs/import", share: 0.025 },
      { label: "/blog/owning-your-data", share: 0.02 },
      { label: "/security", share: 0.015 },
    ],
  },
  entry: {
    id: "entry",
    field: "Entry page",
    head: "Entry page",
    weight: 1.3,
    rows: [
      { label: "/", share: 0.38 },
      { label: "/blog/six-tools-one-record", share: 0.17 },
      { label: "/pricing", share: 0.08 },
      { label: "/docs/self-hosting", share: 0.075 },
      { label: "/features/crm", share: 0.06 },
      { label: "/blog/field-notes-spring", share: 0.055 },
      { label: "/changelog", share: 0.03 },
      { label: "/about", share: 0.02 },
      { label: "/blog/owning-your-data", share: 0.02 },
      { label: "/features/email", share: 0.015 },
    ],
  },
  exit: {
    id: "exit",
    field: "Exit page",
    head: "Exit page",
    weight: 1.3,
    rows: [
      { label: "/pricing", share: 0.24 },
      { label: "/", share: 0.21 },
      { label: "/docs/self-hosting", share: 0.12 },
      { label: "/blog/six-tools-one-record", share: 0.1 },
      { label: "/features/crm", share: 0.07 },
      { label: "/changelog", share: 0.05 },
      { label: "/blog/field-notes-spring", share: 0.045 },
      { label: "/about", share: 0.03 },
      { label: "/docs/import", share: 0.025 },
      { label: "/security", share: 0.02 },
    ],
  },
  referrer: {
    id: "referrer",
    field: "Referrer",
    head: "Referrer",
    weight: 1,
    rows: [
      { label: "google.com", share: 0.34, icon: "favicon", meta: "google.com" },
      { label: "Direct", share: 0.24, icon: "direct" },
      { label: "linkedin.com", share: 0.1, icon: "favicon", meta: "linkedin.com" },
      { label: "news.ycombinator.com", share: 0.08, icon: "favicon", meta: "news.ycombinator.com" },
      { label: "x.com", share: 0.05, icon: "favicon", meta: "x.com" },
      { label: "github.com", share: 0.045, icon: "favicon", meta: "github.com" },
      { label: "newsletter", share: 0.04, icon: "newsletter", meta: "Northwind Weekly" },
      { label: "bing.com", share: 0.03, icon: "favicon", meta: "bing.com" },
      { label: "duckduckgo.com", share: 0.02, icon: "favicon", meta: "duckduckgo.com" },
      { label: "reddit.com", share: 0.015, icon: "favicon", meta: "reddit.com" },
    ],
  },
  channel: {
    id: "channel",
    field: "Channel",
    head: "Channel",
    weight: 1,
    rows: [
      { label: "Organic search", share: 0.38, icon: "search" },
      { label: "Direct", share: 0.24, icon: "direct" },
      { label: "Social", share: 0.16, icon: "social" },
      { label: "Email", share: 0.11, icon: "email" },
      { label: "Referral", share: 0.08, icon: "referral" },
      { label: "Paid", share: 0.03, icon: "paid" },
    ],
  },
  campaign: {
    id: "campaign",
    field: "Campaign",
    head: "Campaign",
    weight: 0.18,
    rows: [
      { label: "spring-launch", share: 0.31, icon: "campaign" },
      { label: "field-notes-nov", share: 0.22, icon: "campaign" },
      { label: "webinar-data", share: 0.15, icon: "campaign" },
      { label: "black-friday", share: 0.13, icon: "campaign" },
      { label: "pricing-update", share: 0.1, icon: "campaign" },
      { label: "retargeting-q4", share: 0.09, icon: "campaign" },
    ],
  },
  browser: {
    id: "browser",
    field: "Browser",
    head: "Browser",
    weight: 1,
    rows: [
      { label: "Chrome", share: 0.52, icon: "chrome" },
      { label: "Safari", share: 0.24, icon: "safari" },
      { label: "Firefox", share: 0.08, icon: "browser" },
      { label: "Edge", share: 0.07, icon: "browser" },
      { label: "Arc", share: 0.05, icon: "browser" },
      { label: "Brave", share: 0.04, icon: "browser" },
    ],
  },
  os: {
    id: "os",
    field: "OS",
    head: "OS",
    weight: 1,
    rows: [
      { label: "macOS", share: 0.38, icon: "apple" },
      { label: "Windows", share: 0.27, icon: "windows" },
      { label: "iOS", share: 0.17, icon: "apple" },
      { label: "Android", share: 0.12, icon: "android" },
      { label: "Linux", share: 0.06, icon: "linux" },
    ],
  },
  device: {
    id: "device",
    field: "Device",
    head: "Device",
    weight: 1,
    rows: [
      { label: "Desktop", share: 0.64, icon: "desktop" },
      { label: "Mobile", share: 0.31, icon: "mobile" },
      { label: "Tablet", share: 0.05, icon: "tablet" },
    ],
  },
  country: {
    id: "country",
    field: "Country",
    head: "Country",
    weight: 1,
    rows: [
      { label: "United States", share: 0.41, icon: "flag", meta: flag("us") },
      { label: "Germany", share: 0.12, icon: "flag", meta: flag("de") },
      { label: "United Kingdom", share: 0.1, icon: "flag", meta: flag("gb") },
      { label: "France", share: 0.06, icon: "flag", meta: flag("fr") },
      { label: "Canada", share: 0.055, icon: "flag", meta: flag("ca") },
      { label: "Netherlands", share: 0.045, icon: "flag", meta: flag("nl") },
      { label: "India", share: 0.04, icon: "flag", meta: flag("in") },
      { label: "Brazil", share: 0.03, icon: "flag", meta: flag("br") },
      { label: "Spain", share: 0.025, icon: "flag", meta: flag("es") },
      { label: "Australia", share: 0.02, icon: "flag", meta: flag("au") },
      { label: "Japan", share: 0.018, icon: "flag", meta: flag("jp") },
      { label: "Sweden", share: 0.015, icon: "flag", meta: flag("se") },
    ],
  },
  city: {
    id: "city",
    field: "City",
    head: "City",
    weight: 1,
    rows: [
      { label: "New York", share: 0.12, icon: "flag", meta: flag("us") },
      { label: "San Francisco", share: 0.1, icon: "flag", meta: flag("us") },
      { label: "Berlin", share: 0.08, icon: "flag", meta: flag("de") },
      { label: "London", share: 0.08, icon: "flag", meta: flag("gb") },
      { label: "Paris", share: 0.05, icon: "flag", meta: flag("fr") },
      { label: "Toronto", share: 0.045, icon: "flag", meta: flag("ca") },
      { label: "Amsterdam", share: 0.04, icon: "flag", meta: flag("nl") },
      { label: "Bengaluru", share: 0.035, icon: "flag", meta: flag("in") },
      { label: "Austin", share: 0.03, icon: "flag", meta: flag("us") },
      { label: "Munich", share: 0.03, icon: "flag", meta: flag("de") },
    ],
  },
};

/** The four Umami breakdown panels and their segmented tabs (SITE_SPEC 7.9). */
export const PANELS: Array<{ id: string; title: string; tabs: Array<{ value: string; label: string }> }> = [
  { id: "pages", title: "Pages", tabs: [{ value: "path", label: "Path" }, { value: "entry", label: "Entry" }, { value: "exit", label: "Exit" }] },
  { id: "sources", title: "Sources", tabs: [{ value: "referrer", label: "Referrers" }, { value: "channel", label: "Channels" }, { value: "campaign", label: "Campaigns" }] },
  { id: "environment", title: "Environment", tabs: [{ value: "browser", label: "Browsers" }, { value: "os", label: "OS" }, { value: "device", label: "Devices" }] },
  { id: "location", title: "Location", tabs: [{ value: "country", label: "Countries" }, { value: "city", label: "Cities" }] },
];

/** An active "field is value" filter. `table` is the TABLES id it came from. */
export type Filter = { table: string; value: string };

/** Share of traffic a filter keeps (its row's share, nudged a little per value). */
export function filterFactor(f: Filter): number {
  const t = TABLES[f.table];
  const row = t?.rows.find((r) => r.label === f.value);
  if (!row) return 1;
  const total = t.rows.reduce((s, r) => s + r.share, 0);
  return Math.min(1, (row.share / total) * jitter(`ff:${f.table}:${f.value}`, 0.08));
}

export function filtersFactor(filters: Filter[]): number {
  return filters.reduce((f, x) => f * filterFactor(x), 1);
}

/** Scales a window's buckets by the active filters (deterministic per-bucket wobble). */
export function applyFilters(buckets: Bucket[], filters: Filter[]): Bucket[] {
  if (!filters.length) return buckets;
  const base = filtersFactor(filters);
  const sig = filters.map((f) => `${f.table}=${f.value}`).join("&");
  return buckets.map((b) => ({ ...b, ...scaleTotals(b, base * jitter(`fb:${sig}:${b.key}`, 0.12)) }));
}

/** Rows of one breakdown table for a window's visitor total and the active filters. */
export function tableRows(tableId: string, visitors: number, windowKey: string, filters: Filter[]): Array<{ label: string; count: number; row: BreakdownRow }> {
  const t = TABLES[tableId];
  if (!t) return [];
  const own = filters.find((f) => f.table === tableId);
  const others = filters.filter((f) => f.table !== tableId);
  const sig = others.map((f) => `${f.table}=${f.value}`).join("&");
  const rows = t.rows
    .filter((r) => !own || r.label === own.value)
    .map((r) => {
      const wobble = jitter(`t:${tableId}:${r.label}:${windowKey}`, 0.1) * (sig ? jitter(`tf:${sig}:${r.label}`, 0.3) : 1);
      return { label: r.label, row: r, count: Math.max(0, Math.round(visitors * t.weight * r.share * wobble)) };
    })
    .filter((r) => r.count > 0);
  return rows.sort((a, b) => b.count - a.count);
}

/* ------------------------------------------------------------------ */
/* Weekly heatmap (7 × 24)                                             */
/* ------------------------------------------------------------------ */

/** Rows Sun..Sat × 24 hours of visitors for the given buckets (already filtered). */
export function heatmap(w: Window, buckets: Bucket[]): number[][] {
  const grid = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  const wSum = WEEKDAY.reduce((s, v) => s + v, 0);
  buckets.forEach((b, bi) => {
    if (!b.visitors) return;
    if (w.unit === "hour") {
      const [, day, h] = /h(\d+)-(\d+)/.exec(b.key) ?? [];
      grid[dateOfIndex(Number(day)).getDay()][Number(h)] += b.visitors;
      return;
    }
    if (w.unit === "day") {
      const day = Number(b.key.slice(1));
      const dow = dateOfIndex(day).getDay();
      for (let h = 0; h < 24; h++) grid[dow][h] += b.visitors * HOUR_PROFILE[h] * jitter(`hm:${day}:${h}`, 0.22);
      return;
    }
    for (let dow = 0; dow < 7; dow++)
      for (let h = 0; h < 24; h++) grid[dow][h] += b.visitors * (WEEKDAY[dow] / wSum) * HOUR_PROFILE[h] * jitter(`hm:${bi}:${dow}:${h}`, 0.18);
  });
  return grid.map((row) => row.map((v) => Math.round(v)));
}

export const WEEKDAY_LABELS = DAYS;

/* ------------------------------------------------------------------ */
/* Goals                                                               */
/* ------------------------------------------------------------------ */

export type Goal = { id: string; name: string; kind: "event" | "path"; target: string; rate: number };

/** Canonical 30-day conversions: 412, 96 and 3,104 of 24,912 visitors. */
export const GOALS: Goal[] = [
  { id: "g1", name: "Signed up", kind: "event", target: "signup", rate: 412 / 24_912 },
  { id: "g2", name: "Booked a demo", kind: "event", target: "book-demo", rate: 96 / 24_912 },
  { id: "g3", name: "Viewed pricing", kind: "path", target: "/pricing", rate: 3_104 / 24_912 },
];

export function goalConversions(visitors: number, windowKey: string, canonical: boolean): Array<Goal & { converted: number; total: number }> {
  return GOALS.map((g) => ({
    ...g,
    total: visitors,
    converted: Math.round(visitors * g.rate * (canonical ? 1 : jitter(`g:${g.id}:${windowKey}`, 0.15))),
  }));
}
