/**
 * Analytics dashboard configuration shared by the server (queries) and the client (UI).
 * Pure module: no React, no server-only imports.
 *
 * Dashboard state lives in the URL (Umami): `?date=30day&offset=0&compare=prev&referrer=eq.google.com`.
 */

/* ------------------------------------------------------------------ */
/* Date presets                                                        */
/* ------------------------------------------------------------------ */

export type DatePreset = "0day" | "24hour" | "0week" | "7day" | "0month" | "30day" | "90day" | "0year" | "6month" | "12month" | "all";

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

/** How far back the period stepper may go. */
export const MIN_OFFSET = -3650;

/* ------------------------------------------------------------------ */
/* Breakdown dimensions                                                */
/* ------------------------------------------------------------------ */

export type DimensionId = "path" | "entry" | "exit" | "referrer" | "channel" | "campaign" | "browser" | "os" | "device" | "country" | "city";

/** Filterable dimensions: `field` is the chip label, `head` the table's label column. */
export const DIMENSIONS: Record<DimensionId, { field: string; head: string }> = {
  path: { field: "Path", head: "Path" },
  entry: { field: "Entry page", head: "Entry page" },
  exit: { field: "Exit page", head: "Exit page" },
  referrer: { field: "Referrer", head: "Referrer" },
  channel: { field: "Channel", head: "Channel" },
  campaign: { field: "Campaign", head: "Campaign" },
  browser: { field: "Browser", head: "Browser" },
  os: { field: "OS", head: "OS" },
  device: { field: "Device", head: "Device" },
  country: { field: "Country", head: "Country" },
  city: { field: "City", head: "City" },
};

export const DIMENSION_IDS = Object.keys(DIMENSIONS) as DimensionId[];
export const isDimension = (v: string): v is DimensionId => v in DIMENSIONS;

/** The four Umami breakdown panels and their segmented tabs (SITE_SPEC 7.9). */
export const PANELS: Array<{ id: string; title: string; tabs: Array<{ value: DimensionId; label: string }> }> = [
  { id: "pages", title: "Pages", tabs: [{ value: "path", label: "Path" }, { value: "entry", label: "Entry" }, { value: "exit", label: "Exit" }] },
  { id: "sources", title: "Sources", tabs: [{ value: "referrer", label: "Referrers" }, { value: "channel", label: "Channels" }, { value: "campaign", label: "Campaigns" }] },
  { id: "environment", title: "Environment", tabs: [{ value: "browser", label: "Browsers" }, { value: "os", label: "OS" }, { value: "device", label: "Devices" }] },
  { id: "location", title: "Location", tabs: [{ value: "country", label: "Countries" }, { value: "city", label: "Cities" }] },
];

export const CHANNELS = ["Organic search", "Direct", "Social", "Email", "Referral", "Paid"] as const;
export type Channel = (typeof CHANNELS)[number];

/** Referrer value used for visits without an external referrer. */
export const DIRECT = "Direct";

export const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/* ------------------------------------------------------------------ */
/* Display helpers                                                     */
/* ------------------------------------------------------------------ */

let regionNames: Intl.DisplayNames | null = null;

/** "US" → "United States" (falls back to the code). */
export function countryName(code: string): string {
  try {
    regionNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    return regionNames.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

/** "us" → 🇺🇸 */
export function flagEmoji(code: string): string {
  if (!/^[a-z]{2}$/i.test(code)) return "🏳️";
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)));
}

/** Human label for a stored dimension value (country codes, lowercase devices). */
export function displayValue(dim: DimensionId, value: string): string {
  if (dim === "country") return countryName(value);
  if (dim === "device") return value.charAt(0).toUpperCase() + value.slice(1);
  return value;
}

/* ------------------------------------------------------------------ */
/* URL state                                                           */
/* ------------------------------------------------------------------ */

export type Compare = "prev" | "none";
export type Filter = { table: DimensionId; value: string };
export type DashState = { date: DatePreset; offset: number; compare: Compare; filters: Filter[] };

export const DEFAULT_STATE: DashState = { date: DEFAULT_PRESET, offset: 0, compare: "prev", filters: [] };

type ParamsLike = { get(k: string): string | null };

/** Parses `?date=…&offset=…&compare=…&<dimension>=eq.<value>` into dashboard state. */
export function parseState(params: ParamsLike): DashState {
  const date = params.get("date");
  const offset = Number(params.get("offset") ?? 0);
  const filters: Filter[] = [];
  for (const key of DIMENSION_IDS) {
    const v = params.get(key);
    if (v && v.startsWith("eq.") && v.length > 3 && v.length <= 512) filters.push({ table: key, value: v.slice(3) });
  }
  const preset = isPreset(date) ? date : DEFAULT_STATE.date;
  return {
    date: preset,
    offset: Number.isFinite(offset) && offset < 0 && preset !== "all" ? Math.max(MIN_OFFSET, Math.trunc(offset)) : 0,
    compare: params.get("compare") === "none" ? "none" : "prev",
    filters,
  };
}

/** Builds a `get()`-able view of Next.js `searchParams` (string | string[] values). */
export function paramsFromRecord(sp: Record<string, string | string[] | undefined>): ParamsLike {
  return {
    get(k) {
      const v = sp[k];
      return Array.isArray(v) ? (v[0] ?? null) : (v ?? null);
    },
  };
}

export function serializeState(s: DashState): string {
  const p = new URLSearchParams();
  p.set("date", s.date);
  p.set("offset", String(s.offset));
  p.set("compare", s.compare);
  for (const f of s.filters) p.set(f.table, `eq.${f.value}`);
  return p.toString();
}

/** Stable signature of the window + filters (chart animation keys). */
export function stateSig(s: DashState): string {
  return `${s.date}:${s.offset}|${s.filters.map((f) => `${f.table}=${f.value}`).join("&")}`;
}
