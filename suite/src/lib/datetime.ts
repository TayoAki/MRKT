/**
 * Time-zone-aware formatting for real (database) dates. Every function takes the workspace
 * time zone (settings.timezone on the server, `useWorkspace().workspace.timezone` on the
 * client), so server HTML and client hydration always agree.
 */

type D = Date | number | string;
const toDate = (d: D) => (d instanceof Date ? d : new Date(d));

const cache = new Map<string, Intl.DateTimeFormat>();
function fmt(tz: string, opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = tz + JSON.stringify(opts);
  let f = cache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone: tz, ...opts });
    cache.set(key, f);
  }
  return f;
}

/** "Dec 17" */
export function dayLabel(d: D, tz: string): string {
  return fmt(tz, { month: "short", day: "numeric" }).format(toDate(d));
}
/** "Dec 17, 2026" */
export function dateLabel(d: D, tz: string): string {
  return fmt(tz, { month: "short", day: "numeric", year: "numeric" }).format(toDate(d));
}
/** "9:00 AM" */
export function timeLabel(d: D, tz: string): string {
  return fmt(tz, { hour: "numeric", minute: "2-digit" }).format(toDate(d));
}
/** "Dec 17, 9:00 AM" */
export function dateTimeLabel(d: D, tz: string): string {
  return fmt(tz, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(toDate(d));
}
/** "Thu" */
export function weekdayLabel(d: D, tz: string): string {
  return fmt(tz, { weekday: "short" }).format(toDate(d));
}

/** Calendar parts of a date in a time zone (month is 1-12, weekday 0=Sun). */
export function zonedParts(d: D, tz: string): { year: number; month: number; day: number; hour: number; minute: number; weekday: number } {
  const parts = fmt(tz, {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
    weekday: "short",
  }).formatToParts(toDate(d));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "0";
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { year: +get("year"), month: +get("month"), day: +get("day"), hour: +get("hour") % 24, minute: +get("minute"), weekday: wd };
}

/** "YYYY-MM-DD" in the time zone (for grouping by day). */
export function dayKey(d: D, tz: string): string {
  const p = zonedParts(d, tz);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/**
 * UTC instant for a wall-clock time in a time zone, e.g. zonedTime(2026, 12, 18, 9, 0, "Europe/Berlin").
 * Used when a user picks "Fri 9:00" in the scheduler.
 */
export function zonedTime(year: number, month: number, day: number, hour: number, minute: number, tz: string): Date {
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  const p = zonedParts(guess, tz);
  const asIfUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  return new Date(guess - (asIfUtc - guess));
}

/** "Just now", "12 min ago", "3 hours ago", "Yesterday", "4 days ago", else "Dec 2". */
export function relativeLabel(d: D, now: Date, tz: string): string {
  const date = toDate(d);
  const diff = now.getTime() - date.getTime();
  if (diff < 0) {
    const ahead = -diff;
    if (ahead < 3_600_000) return `in ${Math.max(1, Math.round(ahead / 60_000))} min`;
    if (ahead < 86_400_000) return `in ${Math.round(ahead / 3_600_000)} hours`;
    return dateTimeLabel(date, tz);
  }
  const min = Math.round(diff / 60_000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  if (dayKey(date, tz) === dayKey(now, tz)) {
    const h = Math.round(min / 60);
    return `${h} hour${h === 1 ? "" : "s"} ago`;
  }
  const days = Math.round(diff / 86_400_000);
  if (days <= 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return dayLabel(date, tz);
}
