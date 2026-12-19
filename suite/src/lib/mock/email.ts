import { formatDay, formatWeekday } from "@/lib/format";
import { at } from "@/lib/mock/now";
import { mulberry32 } from "@/lib/mock/random";

/**
 * Email module mock data (SITE_SPEC 7.4–7.6, 8). Deterministic: every series is generated once at
 * module scope from a seeded PRNG and normalized to the exact totals the spec gives.
 */

export type EmailPeriod = "7d" | "30d";

/** 60 days of history: index 0 = 59 days before NOW, index 59 = today (Thu Dec 17). */
const HISTORY = 60;
const DAY_KEYS: string[] = Array.from({ length: HISTORY }, (_, i) => at(i - (HISTORY - 1), 0, 0));

/** Splits `total` into integers proportional to `weights`, summing exactly to `total` (largest remainder). */
function distribute(weights: number[], total: number): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  const raw = weights.map((w) => (w / sum) * total);
  const out = raw.map(Math.floor);
  let rest = total - out.reduce((a, b) => a + b, 0);
  const order = raw.map((v, i) => ({ i, frac: v - Math.floor(v) })).sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; rest > 0; k = (k + 1) % order.length, rest--) out[order[k].i] += 1;
  return out;
}

// ---------------------------------------------------------------------------------------------
// Subscribers: 3,612 sixty days ago → 3,926 thirty days ago → 4,312 today ("+386 in 30 days").

const SUBSCRIBERS_NOW = 4312;
const SUBSCRIBERS_30_AGO = 3926;
const SUBSCRIBERS_60_AGO = 3612;

const subscriberCounts: number[] = (() => {
  const rand = mulberry32(4312);
  const weight = (i: number) => {
    const day = new Date(DAY_KEYS[i]).getDay();
    const weekend = day === 0 || day === 6 ? 0.55 : 1;
    // A slow ramp so the period reads as accelerating growth, plus daily noise.
    return (0.6 + i / HISTORY) * weekend * (0.55 + rand() * 0.9);
  };
  const weights = Array.from({ length: HISTORY }, (_, i) => weight(i));
  // Increments for days 1..29 (previous period) and 30..59 (current period).
  const prev = distribute(weights.slice(1, 30), SUBSCRIBERS_30_AGO - SUBSCRIBERS_60_AGO);
  const curr = distribute(weights.slice(30), SUBSCRIBERS_NOW - SUBSCRIBERS_30_AGO);
  const counts = [SUBSCRIBERS_60_AGO];
  for (const inc of [...prev, ...curr]) counts.push(counts[counts.length - 1] + inc);
  return counts;
})();

// ---------------------------------------------------------------------------------------------
// Emails sent per day: 61,204 in the last 30 days, 54,980 in the 30 days before.

const SENT_30 = 61204;
const SENT_PREVIOUS_30 = 54980;
/** Days (offset from today) with a newsletter send on top of the automations and transactional mail. */
const CAMPAIGN_DAYS = new Set([-1, -9, -15, -21, -28, -36, -42, -49, -56]);

const sentPerDay: number[] = (() => {
  const rand = mulberry32(61204);
  const weights = DAY_KEYS.map((key, i) => {
    const offset = i - (HISTORY - 1);
    const day = new Date(key).getDay();
    let w = day === 0 ? 0.42 : day === 6 ? 0.48 : 1;
    w *= 0.82 + rand() * 0.36;
    if (CAMPAIGN_DAYS.has(offset)) w *= 2.7;
    if (offset === 0) w *= 0.62; // today, up to 11:20
    return w;
  });
  return [...distribute(weights.slice(0, 30), SENT_PREVIOUS_30), ...distribute(weights.slice(30), SENT_30)];
})();

// ---------------------------------------------------------------------------------------------

export type SeriesPoint = { key: string; label: string; title: string };

function points(from: number, to: number): SeriesPoint[] {
  return DAY_KEYS.slice(from, to).map((key) => ({ key, label: formatDay(key), title: `${formatWeekday(key)}, ${formatDay(key)}` }));
}

export type EmailKpi = {
  label: string;
  value: string;
  change: string;
  /** Judged by the metric's own direction: higher is better, except bounces and unsubscribes. */
  good: boolean;
};

export type EmailPeriodData = {
  span: string;
  kpis: EmailKpi[];
  subscribers: {
    total: number;
    gained: number;
    /** Daily counts for this period and the same days of the period before. */
    current: number[];
    previous: number[];
    days: SeriesPoint[];
    /** Axis floor: the chart plots `count - floor` so the lines use the plot's height. */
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

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

function period(days: number, kpis: EmailKpi[], floor: number, span: string): EmailPeriodData {
  const end = HISTORY;
  const start = end - days;
  const currentSent = sentPerDay.slice(start, end);
  const previousSent = sentPerDay.slice(start - days, start);
  return {
    span,
    kpis,
    subscribers: {
      total: SUBSCRIBERS_NOW,
      gained: SUBSCRIBERS_NOW - subscriberCounts[start - 1],
      current: subscriberCounts.slice(start, end),
      previous: subscriberCounts.slice(start - days, start),
      days: points(start, end),
      floor,
    },
    sent: {
      total: sum(currentSent),
      previousTotal: sum(previousSent),
      current: currentSent,
      previous: previousSent,
      days: points(start, end),
      previousDays: points(start - days, start),
    },
  };
}

const sent7 = sum(sentPerDay.slice(HISTORY - 7));
const sentPrev7 = sum(sentPerDay.slice(HISTORY - 14, HISTORY - 7));
const sent7Change = Math.round((sent7 / sentPrev7 - 1) * 100);

export const EMAIL_PERIODS: Record<EmailPeriod, EmailPeriodData> = {
  "30d": period(
    30,
    [
      { label: "Sent", value: "61.2K", change: "+9%", good: true },
      { label: "Delivered", value: "99.4%", change: "+0.2%", good: true },
      { label: "Opened", value: "52.4%", change: "+3.1%", good: true },
      { label: "Clicked", value: "7.9%", change: "+0.6%", good: true },
      { label: "Bounced", value: "0.6%", change: "−0.1%", good: true },
      { label: "Unsubscribed", value: "0.21%", change: "−0.04%", good: true },
    ],
    3500,
    "30 days",
  ),
  "7d": period(
    7,
    [
      { label: "Sent", value: `${(sent7 / 1000).toFixed(1)}K`, change: `${sent7Change >= 0 ? "+" : "−"}${Math.abs(sent7Change)}%`, good: sent7Change >= 0 },
      { label: "Delivered", value: "99.5%", change: "+0.1%", good: true },
      { label: "Opened", value: "54.1%", change: "+2.2%", good: true },
      { label: "Clicked", value: "8.3%", change: "+0.9%", good: true },
      { label: "Bounced", value: "0.5%", change: "−0.1%", good: true },
      { label: "Unsubscribed", value: "0.24%", change: "+0.03%", good: false },
    ],
    4000,
    "7 days",
  ),
};

// ---------------------------------------------------------------------------------------------
// Composer (7.5)

export type AudienceId = "all" | "customers" | "engaged";

export const AUDIENCES: { id: AudienceId; label: string; count: number; description: string }[] = [
  { id: "all", label: "All subscribers", count: 4312, description: "Everyone subscribed to Northwind Weekly" },
  { id: "customers", label: "Customers", count: 912, description: "Contacts at the Customer stage in CRM" },
  { id: "engaged", label: "Engaged readers", count: 2604, description: "Opened or clicked in the last 30 days" },
];

export const SENDER = { name: "Ana at Northwind", email: "ana@northwind.studio" };

/** Weekdays of the week after NOW, for the schedule day pills (Mon Dec 21 – Sun Dec 27). */
export const SCHEDULE_DAYS: { id: string; weekday: string; date: number; key: string }[] = Array.from({ length: 7 }, (_, i) => {
  const key = at(4 + i, 0, 0);
  const d = new Date(key);
  return { id: formatWeekday(key).toLowerCase(), weekday: formatWeekday(key), date: d.getDate(), key };
});

export const SCHEDULE_TIMES = ["8:00", "9:00", "12:00"] as const;

/** Best-time heatmap: open propensity by weekday (Mon–Sun) × slot (6 AM … 9 PM), 0–1, peak Tue 9 AM. */
export const BEST_TIME_SLOTS = ["6 AM", "9 AM", "12 PM", "3 PM", "6 PM", "9 PM"];
export const BEST_TIME_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const BEST_TIME: number[][] = (() => {
  const rand = mulberry32(905);
  const byDay = [0.82, 1, 0.86, 0.8, 0.66, 0.36, 0.42];
  const bySlot = [0.34, 1, 0.62, 0.46, 0.54, 0.3];
  const grid = byDay.map((d) => bySlot.map((s) => d * s * (0.78 + rand() * 0.2)));
  grid[1][1] = 1; // Tuesday around 9 AM
  const max = Math.max(...grid.flat());
  return grid.map((row) => row.map((v) => Math.round((v / max) * 100) / 100));
})();

// ---------------------------------------------------------------------------------------------
// Automation canvas (7.6): the welcome series. Icons and tones are resolved in the UI.

export type FlowStepType = "email" | "wait" | "condition" | "action" | "crm" | "social";

export type FlowStep = {
  id: string;
  type: FlowStepType;
  /** Email subject, action description or condition check. Unused for waits. */
  title: string;
  /** Footer stat, e.g. "71% opened". */
  stat?: string;
  /** Email preview text. */
  preview?: string;
  /** Wait length. */
  amount?: number;
  unit?: "hours" | "days";
  /** Condition branches and the people who finished each. */
  yes?: FlowStep[];
  no?: FlowStep[];
  finishedYes?: number;
  finishedNo?: number;
};

export const WELCOME_TRIGGER = { title: "Submits the demo form", entered: 1284 };

export const WELCOME_FLOW: FlowStep[] = [
  { id: "s1", type: "crm", title: "Add to CRM as Lead · Owner: Ana", stat: "1,284 added" },
  { id: "s2", type: "email", title: "Welcome to Northwind", preview: "Here is everything you need for your first week.", stat: "71% opened" },
  { id: "s3", type: "wait", title: "", amount: 2, unit: "days" },
  {
    id: "s4",
    type: "condition",
    title: "Opened the welcome email",
    stat: "812 yes · 472 no",
    yes: [{ id: "s5", type: "email", title: "Your setup checklist", preview: "Five steps, about ten minutes in total.", stat: "58% opened" }],
    no: [
      { id: "s6", type: "email", title: "Did this land in spam?", preview: "A quick check that our emails reach you.", stat: "34% opened" },
      { id: "s7", type: "social", title: "Add to retargeting audience", stat: "431 added" },
    ],
    finishedYes: 812,
    finishedNo: 431,
  },
];
