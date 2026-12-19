/**
 * The app's fixed mock "now" (SITE_SPEC 8). Never use Date.now() in render paths.
 *
 * All mock timestamps are "naive" local strings (no `Z`, no offset), e.g. "2026-12-17T09:00:00".
 * `new Date(naive)` parses them as local time on both server and browser, so getHours() etc.
 * return the same values everywhere and hydration never mismatches across time zones.
 */
export const NOW_ISO = "2026-12-17T11:20:00";
export const NOW = new Date(NOW_ISO);

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** Date -> naive local ISO string "YYYY-MM-DDTHH:mm:ss". */
export function toNaive(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** Naive ISO string for NOW minus the given minutes. */
export function ago(minutes: number): string {
  return toNaive(new Date(NOW.getTime() - minutes * 60_000));
}

/** Naive ISO string for NOW plus the given minutes. */
export function ahead(minutes: number): string {
  return toNaive(new Date(NOW.getTime() + minutes * 60_000));
}

/** Naive ISO string for a day offset from NOW's date at a given clock time. */
export function at(dayOffset: number, hour: number, minute = 0): string {
  const d = new Date(NOW);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, minute, 0, 0);
  return toNaive(d);
}
