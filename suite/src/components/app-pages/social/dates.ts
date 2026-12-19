import { MONTHS } from "@/lib/format";
import { NOW, toNaive } from "@/lib/mock/now";

/* Calendar date helpers. Everything works on naive local times, anchored on the fixed mock NOW. */

export const HOURS = Array.from({ length: 15 }, (_, i) => 7 + i); // 7:00 – 21:00
export const WEEKDAYS_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const WEEKDAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function parse(naive: string): Date {
  return new Date(naive);
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes());
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Monday of the week containing `d`. */
export function startOfWeek(d: Date): Date {
  const day = (d.getDay() + 6) % 7; // Mon = 0
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - day);
}

export function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function dayKey(d: Date): string {
  return toNaive(startOfDay(d)).slice(0, 10);
}

/** Monday-first weekday index (Mon = 0). */
export function weekdayIndex(d: Date): number {
  return (d.getDay() + 6) % 7;
}

export const TODAY = startOfDay(NOW);

/** A slot is past when its hour started before the current hour (the current hour stays open). */
export function isPastSlot(day: Date, hour: number): boolean {
  const slot = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour);
  const nowHour = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate(), NOW.getHours());
  return slot.getTime() < nowHour.getTime();
}

export function isPastDay(day: Date): boolean {
  return startOfDay(day).getTime() < TODAY.getTime();
}

/** "9:00", "14:30" */
export function clock(d: Date): string {
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** "Dec 14 – Dec 20, 2026" */
export function weekLabel(start: Date): string {
  const end = addDays(start, 6);
  return `${MONTHS[start.getMonth()]} ${start.getDate()} – ${MONTHS[end.getMonth()]} ${end.getDate()}, ${end.getFullYear()}`;
}

/** "Thursday, Dec 17, 2026" */
export function dayLabel(d: Date): string {
  return `${WEEKDAYS_LONG[weekdayIndex(d)]}, ${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "December 2026" */
export function monthLabel(d: Date): string {
  return `${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
}

/** 42 days (6 Monday-first weeks) covering the month of `d`. */
export function monthGrid(d: Date): Date[] {
  const first = new Date(d.getFullYear(), d.getMonth(), 1);
  const start = startOfWeek(first);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

/** "Fri, Dec 18 · 9:00 AM" */
export function slotLabel(d: Date): string {
  const h = d.getHours();
  return `${WEEKDAYS_SHORT[weekdayIndex(d)]}, ${MONTHS[d.getMonth()]} ${d.getDate()} · ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

export { toNaive };
