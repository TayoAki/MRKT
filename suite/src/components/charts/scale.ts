/** Rounds a max value up to a "nice" axis max (1, 2, 2.5, 5 × 10^n). */
export function niceMax(value: number, ticks = 4): number {
  if (value <= 0) return 1;
  const raw = value / ticks;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const steps = [1, 2, 2.5, 5, 10];
  const step = steps.find((s) => s * pow >= raw)! * pow;
  return step * ticks;
}

/** Builds an SVG polyline path for values in a W×H box (y grows downward). */
export function linePath(values: number[], max: number, w = 600, h = 200): string {
  if (values.length === 0) return "";
  const dx = values.length > 1 ? w / (values.length - 1) : 0;
  return values
    .map((v, i) => `${i === 0 ? "M" : "L"}${(i * dx).toFixed(2)},${(h - (v / max) * h).toFixed(2)}`)
    .join(" ");
}

/** Area path under a line, closed to the baseline. */
export function areaPath(values: number[], max: number, w = 600, h = 200): string {
  const line = linePath(values, max, w, h);
  if (!line) return "";
  return `${line} L${w},${h} L0,${h} Z`;
}
