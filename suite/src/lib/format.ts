import { NOW } from "@/lib/mock/now";

const nf = new Intl.NumberFormat("en-US");

/** 24912 -> "24,912" */
export function formatNumber(n: number): string {
  return nf.format(n);
}

function trim(n: number): string {
  return (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, "");
}

/** 24912 -> "24.9K", 1_204_000 -> "1.2M" */
export function formatCompact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${trim(n / 1_000_000)}M`;
  if (abs >= 1_000) return `${trim(n / 1_000)}K`;
  return String(Math.round(n));
}

/** 412300 -> "$412,300"; compact: "$412.3K" */
export function formatMoney(n: number, opts: { compact?: boolean } = {}): string {
  if (opts.compact) return `$${formatCompact(n)}`;
  return `$${nf.format(Math.round(n))}`;
}

/** 0.524 -> "52.4%" */
export function formatPercent(ratio: number, digits = 1): string {
  const s = (ratio * 100).toFixed(digits);
  return `${digits > 0 ? s.replace(/\.0+$/, "") : s}%`;
}

/** 161 -> "2m 41s" */
export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return m ? `${m}m ${String(s).padStart(2, "0")}s` : `${s}s`;
}

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toDate(v: string | Date): Date {
  return typeof v === "string" ? new Date(v) : v;
}

/** "Dec 17" */
export function formatDay(v: string | Date): string {
  const d = toDate(v);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

/** "Dec 17, 2026" */
export function formatDate(v: string | Date): string {
  const d = toDate(v);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

/** "9:00 AM" */
export function formatTime(v: string | Date): string {
  const d = toDate(v);
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  return `${h % 12 || 12}:${m} ${h < 12 ? "AM" : "PM"}`;
}

/** "09:00" */
export function formatClock(v: string | Date): string {
  const d = toDate(v);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** "Thu" */
export function formatWeekday(v: string | Date): string {
  return DAYS[toDate(v).getDay()];
}

/** Relative time against the fixed mock NOW: "12 min ago", "3 hours ago", "Yesterday", "4 days ago", "Dec 2". */
export function formatRelative(v: string | Date): string {
  const d = toDate(v);
  const diff = NOW.getTime() - d.getTime();
  const min = Math.round(diff / 60_000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  const hours = Math.round(min / 60);
  if (hours < 24 && d.getDate() === NOW.getDate()) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.max(1, Math.round(diff / 86_400_000));
  if (days <= 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return formatDay(d);
}
