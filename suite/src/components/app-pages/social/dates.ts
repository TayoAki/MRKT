import { zonedParts, zonedTime } from "@/lib/datetime";
import { MONTHS } from "@/lib/format";
import type { CalendarView } from "./config";

/*
 * Calendar date helpers. The calendar works on "wall" dates: Date objects whose UTC fields hold the
 * wall-clock time in the workspace time zone (so "Fri 9:00" is Date.UTC(…, 9, 0)). UTC has no DST,
 * day arithmetic is exact, and server render and client hydration agree whatever the machine's zone.
 * Convert with `toWall` (real instant → wall) and `fromWall` (wall → real instant).
 */

export const DEFAULT_HOURS = { first: 7, last: 21 }; // 7:00 – 21:00
export const WEEKDAYS_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const WEEKDAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAY = 86_400_000;

export function wallDate(year: number, month0: number, day: number, hour = 0, minute = 0): Date {
  return new Date(Date.UTC(year, month0, day, hour, minute));
}

/** Real instant → wall date in `tz`. */
export function toWall(d: Date, tz: string): Date {
  const p = zonedParts(d, tz);
  return wallDate(p.year, p.month - 1, p.day, p.hour, p.minute);
}

/** Wall date in `tz` → real instant. */
export function fromWall(w: Date, tz: string): Date {
  return zonedTime(w.getUTCFullYear(), w.getUTCMonth() + 1, w.getUTCDate(), w.getUTCHours(), w.getUTCMinutes(), tz);
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getTime() + n * DAY);
}

export function addMonths(d: Date, n: number): Date {
  return wallDate(d.getUTCFullYear(), d.getUTCMonth() + n, 1);
}

export function startOfDay(d: Date): Date {
  return wallDate(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/** Monday-first weekday index (Mon = 0). */
export function weekdayIndex(d: Date): number {
  return (d.getUTCDay() + 6) % 7;
}

/** Monday of the week containing `d`. */
export function startOfWeek(d: Date): Date {
  return addDays(startOfDay(d), -weekdayIndex(d));
}

export function sameDay(a: Date, b: Date): boolean {
  return a.getUTCFullYear() === b.getUTCFullYear() && a.getUTCMonth() === b.getUTCMonth() && a.getUTCDate() === b.getUTCDate();
}

/** "YYYY-MM-DD" of a wall date. */
export function dayKeyOf(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Parses "YYYY-MM-DD" into a wall date (null when malformed). */
export function parseDayKey(s: string | null | undefined): Date | null {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  const w = wallDate(y, m - 1, d);
  return Number.isNaN(w.getTime()) || dayKeyOf(w) !== s ? null : w;
}

export function parseView(v: string | null | undefined): CalendarView {
  return v === "day" || v === "month" ? v : "week";
}

/** A slot is past when its hour started before the current hour (the current hour stays open). */
export function isPastSlot(day: Date, hour: number, now: Date): boolean {
  const slot = wallDate(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hour);
  const nowHour = wallDate(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), now.getUTCHours());
  return slot.getTime() < nowHour.getTime();
}

export function isPastDay(day: Date, now: Date): boolean {
  return startOfDay(day).getTime() < startOfDay(now).getTime();
}

/** "9:00", "14:30" */
export function clock(d: Date): string {
  return `${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

/** "Dec 14 – Dec 20, 2026" */
export function weekLabel(start: Date): string {
  const end = addDays(start, 6);
  return `${MONTHS[start.getUTCMonth()]} ${start.getUTCDate()} – ${MONTHS[end.getUTCMonth()]} ${end.getUTCDate()}, ${end.getUTCFullYear()}`;
}

/** "Thursday, Dec 17, 2026" */
export function dayLabel(d: Date): string {
  return `${WEEKDAYS_LONG[weekdayIndex(d)]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

/** "December 2026" */
export function monthLabel(d: Date): string {
  return `${MONTHS_LONG[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** "Dec 17" */
export function shortDay(d: Date): string {
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** 42 days (6 Monday-first weeks) covering the month of `d`. */
export function monthGrid(d: Date): Date[] {
  const start = startOfWeek(wallDate(d.getUTCFullYear(), d.getUTCMonth(), 1));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

/** "Fri, Dec 18 · 9:00 AM" */
export function slotLabel(d: Date): string {
  const h = d.getUTCHours();
  return `${WEEKDAYS_SHORT[weekdayIndex(d)]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()} · ${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** Wall-date range [from, to) shown by a view around `cursor`. */
export function visibleRange(view: CalendarView, cursor: Date): { from: Date; to: Date } {
  if (view === "day") return { from: startOfDay(cursor), to: addDays(startOfDay(cursor), 1) };
  if (view === "week") {
    const from = startOfWeek(cursor);
    return { from, to: addDays(from, 7) };
  }
  const grid = monthGrid(cursor);
  return { from: grid[0], to: addDays(grid[grid.length - 1], 1) };
}

/** Moves the cursor one view-length back or forward. */
export function stepCursor(view: CalendarView, cursor: Date, dir: 1 | -1): Date {
  if (view === "day") return addDays(cursor, dir);
  if (view === "week") return addDays(cursor, 7 * dir);
  return addMonths(cursor, dir);
}

/** The next whole hour from `now` inside the default slot hours (or 9:00 the next morning). */
export function nextSlot(now: Date): Date {
  const h = now.getUTCHours() + 1;
  if (h < DEFAULT_HOURS.first) return wallDate(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 9);
  if (h > DEFAULT_HOURS.last) return addDays(wallDate(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 9), 1);
  return wallDate(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), h);
}
