/**
 * Date windows for the analytics dashboard, computed in the workspace time zone.
 * Pure module shared by the server (bucketing queries) and the client (instant range labels).
 */
import { zonedParts, zonedTime } from "@/lib/datetime";
import type { DatePreset } from "./config";

export type Unit = "hour" | "day" | "month";

export type PeriodBucket = {
  /** Inclusive start (UTC ms). */
  start: number;
  /** Exclusive end (UTC ms). */
  end: number;
  /** Axis label: "Dec 12", "9 AM", "Jul". */
  label: string;
  /** Tooltip / toast title: "Sat, Dec 12", "Dec 17, 9:00 AM", "July 2026". */
  title: string;
  /** Starts after now (rendered empty). */
  future: boolean;
};

export type Period = {
  preset: DatePreset;
  offset: number;
  unit: Unit;
  from: number;
  to: number;
  buckets: PeriodBucket[];
  /** Range text shown when stepped away from the present: "Oct 18 – Nov 16, 2026". */
  rangeLabel: string;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const FULL_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const HOUR = 3_600_000;

type Ymd = { y: number; m: number; d: number; wd: number };

/** Normalized calendar date (month 1–12; overflowing days/months roll over). */
function ymd(y: number, m: number, d: number): Ymd {
  const t = new Date(Date.UTC(y, m - 1, d));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), wd: t.getUTCDay() };
}

const dayStart = (c: Ymd, tz: string) => zonedTime(c.y, c.m, c.d, 0, 0, tz).getTime();
const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;
const hourTitle = (c: { m: number; d: number }, h: number) => `${MONTHS[c.m - 1]} ${c.d}, ${h % 12 || 12}:00 ${h < 12 ? "AM" : "PM"}`;
const fmtDay = (c: Ymd, withYear = false) => `${MONTHS[c.m - 1]} ${c.d}${withYear ? `, ${c.y}` : ""}`;

function dayBucket(c: Ymd, tz: string, now: number): PeriodBucket {
  const start = dayStart(c, tz);
  return {
    start,
    end: dayStart(ymd(c.y, c.m, c.d + 1), tz),
    label: `${MONTHS[c.m - 1]} ${c.d}`,
    title: `${DAYS[c.wd]}, ${MONTHS[c.m - 1]} ${c.d}`,
    future: start > now,
  };
}

function monthBucket(y: number, m: number, tz: string, now: number, withYear: boolean): PeriodBucket {
  const c = ymd(y, m, 1);
  const start = dayStart(c, tz);
  return {
    start,
    end: dayStart(ymd(c.y, c.m + 1, 1), tz),
    label: withYear && c.m === 1 ? `${MONTHS[0]} ${String(c.y).slice(2)}` : MONTHS[c.m - 1],
    title: `${FULL_MONTHS[c.m - 1]} ${c.y}`,
    future: start > now,
  };
}

function dayRange(preset: DatePreset, offset: number, first: Ymd, count: number, tz: string, now: number): Period {
  const buckets = Array.from({ length: count }, (_, i) => dayBucket(ymd(first.y, first.m, first.d + i), tz, now));
  const last = ymd(first.y, first.m, first.d + count - 1);
  return {
    preset,
    offset,
    unit: "day",
    buckets,
    from: buckets[0].start,
    to: buckets[buckets.length - 1].end,
    rangeLabel: `${fmtDay(first, first.y !== last.y)} – ${fmtDay(last, true)}`,
  };
}

/**
 * The buckets for a date preset stepped back `offset` periods (offset ≤ 0), in time zone `tz`.
 * `firstAt` (earliest tracked event) sets where "All time" starts.
 */
export function getPeriod(preset: DatePreset, offset: number, now: number, tz: string, firstAt?: number | null): Period {
  const o = Math.min(0, Math.trunc(offset) || 0);
  const p = zonedParts(now, tz);
  const today = ymd(p.year, p.month, p.day);

  switch (preset) {
    case "0day": {
      const day = ymd(today.y, today.m, today.d + o);
      const next = ymd(day.y, day.m, day.d + 1);
      const buckets: PeriodBucket[] = Array.from({ length: 24 }, (_, h) => {
        const start = zonedTime(day.y, day.m, day.d, h, 0, tz).getTime();
        const end = h === 23 ? dayStart(next, tz) : zonedTime(day.y, day.m, day.d, h + 1, 0, tz).getTime();
        return { start, end, label: hourLabel(h), title: hourTitle(day, h), future: start > now };
      });
      return {
        preset,
        offset: o,
        unit: "hour",
        buckets,
        from: buckets[0].start,
        to: buckets[23].end,
        rangeLabel: o === -1 ? "Yesterday" : fmtDay(day, true),
      };
    }
    case "24hour": {
      const lastStart = zonedTime(today.y, today.m, today.d, p.hour, 0, tz).getTime() + o * 24 * HOUR;
      const buckets: PeriodBucket[] = [];
      for (let k = 23; k >= 0; k--) {
        const start = lastStart - k * HOUR;
        const lp = zonedParts(start, tz);
        buckets.push({ start, end: start + HOUR, label: hourLabel(lp.hour), title: hourTitle({ m: lp.month, d: lp.day }, lp.hour), future: start > now });
      }
      const a = zonedParts(buckets[0].start, tz);
      const b = zonedParts(buckets[23].start, tz);
      return {
        preset,
        offset: o,
        unit: "hour",
        buckets,
        from: buckets[0].start,
        to: buckets[23].end,
        rangeLabel: `${fmtDay(ymd(a.year, a.month, a.day))} – ${fmtDay(ymd(b.year, b.month, b.day), true)}`,
      };
    }
    case "0week":
      return dayRange(preset, o, ymd(today.y, today.m, today.d - today.wd + o * 7), 7, tz, now);
    case "7day":
      return dayRange(preset, o, ymd(today.y, today.m, today.d - 6 + o * 7), 7, tz, now);
    case "30day":
      return dayRange(preset, o, ymd(today.y, today.m, today.d - 29 + o * 30), 30, tz, now);
    case "90day":
      return dayRange(preset, o, ymd(today.y, today.m, today.d - 89 + o * 90), 90, tz, now);
    case "0month": {
      const first = ymd(today.y, today.m + o, 1);
      const days = ymd(first.y, first.m + 1, 0).d;
      return { ...dayRange(preset, o, first, days, tz, now), rangeLabel: `${FULL_MONTHS[first.m - 1]} ${first.y}` };
    }
    case "0year": {
      const year = today.y + o;
      const buckets = Array.from({ length: 12 }, (_, m) => monthBucket(year, m + 1, tz, now, false));
      return { preset, offset: o, unit: "month", buckets, from: buckets[0].start, to: buckets[11].end, rangeLabel: String(year) };
    }
    case "6month":
    case "12month": {
      const n = preset === "6month" ? 6 : 12;
      const buckets = Array.from({ length: n }, (_, i) => monthBucket(today.y, today.m - (n - 1) + o * n + i, tz, now, true));
      const a = ymd(today.y, today.m - (n - 1) + o * n, 1);
      const b = ymd(today.y, today.m + o * n, 1);
      return {
        preset,
        offset: o,
        unit: "month",
        buckets,
        from: buckets[0].start,
        to: buckets[n - 1].end,
        rangeLabel: `${MONTHS[a.m - 1]} ${a.y} – ${MONTHS[b.m - 1]} ${b.y}`,
      };
    }
    case "all":
    default: {
      const f = zonedParts(firstAt && firstAt < now ? firstAt : now, tz);
      const buckets: PeriodBucket[] = [];
      // Months from the first tracked month to this month (capped at 10 years).
      const span = Math.min(120, (today.y - f.year) * 12 + (today.m - f.month));
      for (let i = 0; i <= span; i++) buckets.push(monthBucket(today.y, today.m - span + i, tz, now, true));
      return { preset: "all", offset: 0, unit: "month", buckets, from: buckets[0].start, to: buckets[buckets.length - 1].end, rangeLabel: "All time" };
    }
  }
}

/** The comparison window: same preset, one period earlier. `null` for All time. */
export function previousPeriod(p: Period, now: number, tz: string): Period | null {
  if (p.preset === "all") return null;
  return getPeriod(p.preset, p.offset - 1, now, tz);
}

/**
 * Drill-down target for a clicked chart bucket: a day opens "Today" stepped back to that day,
 * a month opens "This month" stepped back to that month. Hours have no drill-down.
 */
export function drillDown(unit: Unit, bucket: PeriodBucket, now: number, tz: string): { date: DatePreset; offset: number } | null {
  if (unit === "hour") return null;
  const b = zonedParts(bucket.start + 1, tz);
  const t = zonedParts(now, tz);
  if (unit === "day") {
    const days = Math.round((Date.UTC(t.year, t.month - 1, t.day) - Date.UTC(b.year, b.month - 1, b.day)) / 86_400_000);
    return days >= 0 ? { date: "0day", offset: -days } : null;
  }
  const months = (t.year - b.year) * 12 + (t.month - b.month);
  return months >= 0 ? { date: "0month", offset: -months } : null;
}
