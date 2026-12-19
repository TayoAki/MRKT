import "server-only";
import { asc, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { goals as goalsTable } from "@/db/schema";
import { getSettings } from "@/server/settings";
import { zonedParts } from "@/lib/datetime";
import { DIMENSION_IDS, DIRECT, countryName, flagEmoji, stateSig, type DashState, type DimensionId, type Filter } from "@/components/app-pages/analytics/config";
import { getPeriod, previousPeriod, type Period } from "@/components/app-pages/analytics/periods";
import type { DashboardData, GoalStat, SeriesPoint, TableRow, Totals } from "@/components/app-pages/analytics/types";
import { channelOf } from "./referrer";

/**
 * Analytics dashboard numbers (SITE_SPEC 7.9) from the `pageviews` table.
 *
 * One indexed range scan per load: SQLite packs the window's rows (current + previous period,
 * time-ordered) into a single JSON array, which is far cheaper than materializing one row object
 * per event. JS then interns visitor/session ids to integers and aggregates each period in one
 * pass over its slice of rows. Visits are rebuilt from the rows, so session-level dimensions
 * (entry/exit page, referrer, channel, campaign) filter exactly, and every number honours the
 * active filters. Time buckets and the heatmap use the workspace time zone.
 */

/* ------------------------------------------------------------------ */
/* Rows                                                                */
/* ------------------------------------------------------------------ */

// Column order of the JSON rows.
const VID = 0, SID = 1, TYPE = 2, NAME = 3, PATH = 4, REF = 5, USRC = 6, UMED = 7, UCMP = 8, BROWSER = 9, OS = 10, DEVICE = 11, COUNTRY = 12, CITY = 13, AT = 14;
type Row = [string, string, "pageview" | "event", string | null, string, string | null, string | null, string | null, string | null, string | null, string | null, string | null, string | null, string | null, number];

const ROW_JSON = sql`json_array(visitor_id, session_id, type, name, path, referrer, utm_source, utm_medium, utm_campaign, browser, os, device, country, city, created_at)`;

async function fetchRows(from: number, to: number): Promise<Row[]> {
  const db = await getDb();
  const res = await db.get<{ j: string | null }>(sql`
    SELECT json_group_array(${ROW_JSON}) AS j
    FROM (SELECT * FROM pageviews WHERE created_at >= ${from} AND created_at < ${to} ORDER BY created_at)
  `);
  return res?.j ? sorted(JSON.parse(res.j) as Row[]) : [];
}

/** Rows of every session active since `since` (for the realtime count with session-level filters). */
async function fetchActiveSessionRows(since: number): Promise<Row[]> {
  const db = await getDb();
  const res = await db.get<{ j: string | null }>(sql`
    SELECT json_group_array(${ROW_JSON}) AS j
    FROM (
      SELECT * FROM pageviews
      WHERE session_id IN (SELECT DISTINCT session_id FROM pageviews WHERE created_at >= ${since})
        AND created_at >= ${since - 12 * 3_600_000}
      ORDER BY created_at
    )
  `);
  return res?.j ? sorted(JSON.parse(res.j) as Row[]) : [];
}

/** Rows must be in time order; SQLite keeps the subquery order, this is a cheap guard. */
function sorted(rows: Row[]): Row[] {
  for (let i = 1; i < rows.length; i++) if (rows[i][AT] < rows[i - 1][AT]) return rows.sort((a, b) => a[AT] - b[AT]);
  return rows;
}

/** Rows plus integer ids for visitors and sessions (interned once, shared by every pass). */
type Prepared = { rows: Row[]; vid: Int32Array; sid: Int32Array; visitors: number; sessions: number };

function prepare(rows: Row[]): Prepared {
  const vids = new Map<string, number>();
  const sids = new Map<string, number>();
  const vid = new Int32Array(rows.length);
  const sid = new Int32Array(rows.length);
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    let v = vids.get(r[VID]);
    if (v === undefined) vids.set(r[VID], (v = vids.size));
    let s = sids.get(r[SID]);
    if (s === undefined) sids.set(r[SID], (s = sids.size));
    vid[i] = v;
    sid[i] = s;
  }
  return { rows, vid, sid, visitors: vids.size, sessions: sids.size };
}

/** First index with `at >= t` in time-ordered rows. */
function lowerBound(rows: Row[], t: number): number {
  let lo = 0;
  let hi = rows.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (rows[mid][AT] < t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/* ------------------------------------------------------------------ */
/* Sessions + filters                                                  */
/* ------------------------------------------------------------------ */

type Session = {
  visitor: number;
  start: number;
  end: number;
  pageviews: number;
  entry: string | null;
  exit: string | null;
  referrer: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  campaign: string | null;
  channel: string;
  browser: string | null;
  os: string | null;
  device: string | null;
  country: string | null;
  city: string | null;
  /** The visit viewed the path filter's page. */
  hasPath: boolean;
  /** Passes all filters. */
  pass: boolean;
};

const SESSION_DIMS: DimensionId[] = ["entry", "exit", "referrer", "channel", "campaign", "browser", "os", "device", "country", "city"];

/** Value of a session-level dimension. */
function sessionValue(s: Session, dim: DimensionId): string | null {
  switch (dim) {
    case "entry":
      return s.entry;
    case "exit":
      return s.exit;
    case "referrer":
      return s.referrer ?? DIRECT;
    case "channel":
      return s.channel;
    case "campaign":
      return s.campaign;
    case "browser":
      return s.browser;
    case "os":
      return s.os;
    case "device":
      return s.device;
    case "country":
      return s.country;
    case "city":
      return s.city;
    default:
      return null;
  }
}

/** Rebuilds the visits in rows [lo, hi) and marks the ones that pass the filters. Indexed by session id. */
function buildSessions(p: Prepared, lo: number, hi: number, filters: Filter[]): { byId: Array<Session | undefined>; list: Session[] } {
  const pathFilter = filters.find((f) => f.table === "path")?.value;
  const byId = new Array<Session | undefined>(p.sessions);
  const list: Session[] = [];
  for (let i = lo; i < hi; i++) {
    const r = p.rows[i];
    const at = r[AT];
    let s = byId[p.sid[i]];
    if (!s) {
      s = {
        visitor: p.vid[i],
        start: at,
        end: at,
        pageviews: 0,
        entry: null,
        exit: null,
        referrer: null,
        utmSource: null,
        utmMedium: null,
        campaign: null,
        channel: "Direct",
        browser: r[BROWSER],
        os: r[OS],
        device: r[DEVICE],
        country: r[COUNTRY],
        city: r[CITY],
        hasPath: false,
        pass: false,
      };
      byId[p.sid[i]] = s;
      list.push(s);
    }
    s.end = at;
    // The first external referrer / UTM set of the visit attributes it.
    if (!s.referrer && r[REF]) s.referrer = r[REF];
    if (!s.utmSource && !s.utmMedium && !s.campaign && (r[USRC] || r[UMED] || r[UCMP])) {
      s.utmSource = r[USRC];
      s.utmMedium = r[UMED];
      s.campaign = r[UCMP];
    }
    if (r[TYPE] !== "pageview") continue;
    s.pageviews++;
    if (s.entry === null) s.entry = r[PATH];
    s.exit = r[PATH];
    if (pathFilter !== undefined && r[PATH] === pathFilter) s.hasPath = true;
  }
  const sessionFilters = filters.filter((f) => f.table !== "path");
  for (const s of list) {
    s.channel = channelOf(s.referrer, s.utmSource, s.utmMedium);
    s.pass = s.pageviews > 0 && (pathFilter === undefined || s.hasPath) && sessionFilters.every((f) => sessionValue(s, f.table) === f.value);
  }
  return { byId, list };
}

/* ------------------------------------------------------------------ */
/* Time zone helper                                                    */
/* ------------------------------------------------------------------ */

/** Fast UTC offset lookup (ms) for many timestamps: one Intl call per UTC day, per hour on DST days. */
function offsetFn(tz: string): (ms: number) => number {
  const at = (ms: number) => {
    const p = zonedParts(ms, tz);
    const minute = ms - (((ms % 60_000) + 60_000) % 60_000);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - minute;
  };
  const byDay = new Map<number, number>();
  const byHour = new Map<number, number>();
  return (ms) => {
    const day = Math.floor(ms / 86_400_000);
    let off = byDay.get(day);
    if (off === undefined) {
      const a = at(day * 86_400_000);
      off = a === at((day + 1) * 86_400_000 - 1) ? a : NaN;
      byDay.set(day, off);
    }
    if (!Number.isNaN(off)) return off;
    const hour = Math.floor(ms / 3_600_000);
    let h = byHour.get(hour);
    if (h === undefined) {
      h = at(hour * 3_600_000);
      byHour.set(hour, h);
    }
    return h;
  };
}

/* ------------------------------------------------------------------ */
/* Aggregation                                                         */
/* ------------------------------------------------------------------ */

type GoalDef = { id: string; name: string; type: "path" | "event"; value: string };

function goalMatcher(g: GoalDef): (type: string, path: string, name: string | null) => boolean {
  if (g.type === "event") return (type, _path, name) => type === "event" && name === g.value;
  if (g.value.endsWith("*")) {
    const prefix = g.value.slice(0, -1);
    return (type, path) => type === "pageview" && path.startsWith(prefix);
  }
  return (type, path) => type === "pageview" && path === g.value;
}

type Aggregate = {
  totals: Totals;
  series: SeriesPoint[];
  tables?: Record<DimensionId, TableRow[]>;
  heatmap?: { visitors: number[][]; views: number[][] };
  goals?: GoalStat[];
};

function addTo(map: Map<string, Set<number>>, key: string, v: number) {
  let set = map.get(key);
  if (!set) map.set(key, (set = new Set()));
  set.add(v);
}

/**
 * Totals and time series for one period; with `full`, also the breakdown tables, heatmap and goals.
 * Relies on time order: buckets and hour slots only move forward, so "distinct visitors per bucket"
 * is a per-visitor "last bucket counted" marker instead of a set per bucket.
 */
function aggregate(p: Prepared, period: Period, filters: Filter[], tz: string, full: { goals: GoalDef[] } | null): Aggregate {
  const lo = lowerBound(p.rows, period.from);
  const hi = lowerBound(p.rows, period.to);
  const { byId, list } = buildSessions(p, lo, hi, filters);
  const pathFilter = filters.find((f) => f.table === "path")?.value;
  const buckets = period.buckets;
  const n = buckets.length;
  const bVisitors = new Array<number>(n).fill(0);
  const bViews = new Array<number>(n).fill(0);
  const bVisits = new Array<number>(n).fill(0);
  const bBounces = new Array<number>(n).fill(0);
  const bTime = new Array<number>(n).fill(0);
  const lastBucket = new Int32Array(p.visitors).fill(-1);
  const seen = new Uint8Array(p.visitors);
  let visitors = 0;
  let views = 0;

  const off = full ? offsetFn(tz) : null;
  const hmVisitors = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  const hmViews = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  const lastSlot = full ? new Int32Array(p.visitors).fill(-1) : null;
  const pathVisitors = new Map<string, Set<number>>();
  const goalDefs = full?.goals ?? [];
  const goalMatch = goalDefs.map(goalMatcher);
  const goalVisitors = goalDefs.map(() => new Set<number>());

  let b = 0;
  for (let i = lo; i < hi; i++) {
    const s = byId[p.sid[i]];
    if (!s?.pass) continue;
    const r = p.rows[i];
    const v = p.vid[i];
    for (let g = 0; g < goalMatch.length; g++) if (goalMatch[g](r[TYPE], r[PATH], r[NAME])) goalVisitors[g].add(v);
    if (r[TYPE] !== "pageview") continue;
    if (pathFilter !== undefined && r[PATH] !== pathFilter) continue;
    const at = r[AT];
    while (b < n - 1 && at >= buckets[b + 1].start) b++;
    views++;
    bViews[b]++;
    if (!seen[v]) {
      seen[v] = 1;
      visitors++;
    }
    if (lastBucket[v] !== b) {
      lastBucket[v] = b;
      bVisitors[b]++;
    }
    if (full) {
      addTo(pathVisitors, r[PATH], v);
      const local = at + off!(at);
      const slot = Math.floor(local / 3_600_000);
      const dow = (((Math.floor(local / 86_400_000) + 4) % 7) + 7) % 7;
      const hour = ((slot % 24) + 24) % 24;
      hmViews[dow][hour]++;
      if (lastSlot![v] !== slot) {
        lastSlot![v] = slot;
        hmVisitors[dow][hour]++;
      }
    }
  }

  let visits = 0;
  let bounces = 0;
  let totaltime = 0;
  const dimVisitors = new Map<DimensionId, Map<string, Set<number>>>(SESSION_DIMS.map((d) => [d, new Map()]));
  const cityCountry = new Map<string, string>();
  b = 0;
  for (const s of list) {
    if (!s.pass) continue;
    visits++;
    const bounced = s.pageviews === 1;
    const secs = Math.round((s.end - s.start) / 1000);
    if (bounced) bounces++;
    totaltime += secs;
    // Sessions are listed in start order, so the bucket pointer only moves forward.
    while (b < n - 1 && s.start >= buckets[b + 1].start) b++;
    bVisits[b]++;
    if (bounced) bBounces[b]++;
    bTime[b] += secs;
    if (full) {
      for (const dim of SESSION_DIMS) {
        const val = sessionValue(s, dim);
        if (val) addTo(dimVisitors.get(dim)!, val, s.visitor);
      }
      if (s.city && s.country) cityCountry.set(s.city, s.country);
    }
  }

  const series: SeriesPoint[] = buckets.map((bk, i) => ({
    start: bk.start,
    label: bk.label,
    title: bk.title,
    future: bk.future,
    visitors: bVisitors[i],
    visits: bVisits[i],
    views: bViews[i],
    bounces: bBounces[i],
    totaltime: bTime[i],
  }));
  const totals: Totals = { visitors, visits, views, bounces, totaltime };
  if (!full) return { totals, series };

  const tables = {} as Record<DimensionId, TableRow[]>;
  for (const dim of DIMENSION_IDS) {
    const counts = dim === "path" ? pathVisitors : dimVisitors.get(dim)!;
    tables[dim] = [...counts.entries()]
      .map(([value, set]) => tableRow(dim, value, set.size, cityCountry))
      .sort((x, y) => y.count - x.count || x.label.localeCompare(y.label))
      .slice(0, 50);
  }

  const goals: GoalStat[] = goalDefs.map((g, i) => ({ ...g, converted: Math.min(goalVisitors[i].size, visitors), total: visitors }));
  return { totals, series, tables, heatmap: { visitors: hmVisitors, views: hmViews }, goals };
}

const CHANNEL_ICONS: Record<string, string> = { "Organic search": "search", Direct: "direct", Social: "social", Email: "email", Referral: "referral", Paid: "paid" };

function tableRow(dim: DimensionId, value: string, count: number, cityCountry: Map<string, string>): TableRow {
  switch (dim) {
    case "referrer":
      return value === DIRECT ? { value, label: value, count, icon: "direct" } : { value, label: value, count, icon: "favicon", meta: value };
    case "channel":
      return { value, label: value, count, icon: CHANNEL_ICONS[value] };
    case "campaign":
      return { value, label: value, count, icon: "campaign" };
    case "browser":
      return { value, label: value, count, icon: value === "Chrome" ? "chrome" : value === "Safari" ? "safari" : "browser" };
    case "os": {
      const icon = value === "macOS" || value === "iOS" ? "apple" : value === "Windows" ? "windows" : value === "Android" ? "android" : value === "Linux" ? "linux" : undefined;
      return { value, label: value, count, icon };
    }
    case "device":
      return { value, label: value.charAt(0).toUpperCase() + value.slice(1), count, icon: value };
    case "country":
      return { value, label: countryName(value), count, icon: "flag", meta: flagEmoji(value) };
    case "city": {
      const cc = cityCountry.get(value);
      return { value, label: value, count, icon: "flag", meta: cc ? flagEmoji(cc) : "🏳️" };
    }
    default:
      return { value, label: value, count };
  }
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

const REALTIME_MS = 5 * 60_000;

async function firstEventAt(): Promise<number | null> {
  const db = await getDb();
  const r = await db.get<{ t: number | null }>(sql`SELECT MIN(created_at) AS t FROM pageviews`);
  return r?.t ?? null;
}

/** Distinct visitors in the last 5 minutes, with the dashboard's filters applied. */
export async function realtimeVisitors(filters: Filter[], now = Date.now()): Promise<number> {
  const since = now - REALTIME_MS;
  const rows = await fetchActiveSessionRows(since);
  if (!rows.length) return 0;
  const p = prepare(rows);
  const { byId } = buildSessions(p, 0, rows.length, filters);
  const pathFilter = filters.find((f) => f.table === "path")?.value;
  const live = new Set<number>();
  for (let i = lowerBound(rows, since); i < rows.length; i++) {
    if (!byId[p.sid[i]]?.pass) continue;
    if (pathFilter !== undefined && rows[i][PATH] !== pathFilter) continue;
    live.add(p.vid[i]);
  }
  return live.size;
}

/** Everything the analytics dashboard shows for a URL state. */
export async function getDashboard(state: DashState): Promise<DashboardData> {
  const started = performance.now();
  const [settings, firstAt, goalRows] = await Promise.all([
    getSettings(),
    firstEventAt(),
    getDb().then((db) => db.select().from(goalsTable).orderBy(asc(goalsTable.createdAt))),
  ]);
  const tz = settings.timezone || "UTC";
  const now = Date.now();
  const period = getPeriod(state.date, state.offset, now, tz, firstAt);
  const prev = previousPeriod(period, now, tz);
  const from = Math.min(period.from, prev?.from ?? period.from);
  const to = Math.min(period.to, now + 60_000);

  const [rows, realtime] = await Promise.all([fetchRows(from, to), realtimeVisitors(state.filters, now)]);
  const prepared = prepare(rows);
  const goals: GoalDef[] = goalRows.map((g) => ({ id: g.id, name: g.name, type: g.type, value: g.value }));
  const cur = aggregate(prepared, period, state.filters, tz, { goals });
  const before = prev ? aggregate(prepared, prev, state.filters, tz, null) : null;

  return {
    sig: stateSig(state),
    now,
    tz,
    firstAt,
    unit: period.unit,
    rangeLabel: period.rangeLabel,
    series: cur.series,
    previous: before?.series ?? null,
    totals: cur.totals,
    prevTotals: before?.totals ?? null,
    tables: cur.tables!,
    heatmap: cur.heatmap!,
    goals: cur.goals!,
    realtime,
    computeMs: Math.round(performance.now() - started),
  };
}
