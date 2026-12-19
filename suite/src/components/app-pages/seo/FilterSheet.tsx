"use client";

import { MagnifyingGlass, X } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { INTENT_COLOR, INTENT_LABEL, INTENT_ORDER, type Intent, type KwRow } from "./constants";
import { inkBtn } from "./optic";

/* SITE_SPEC 7.10 filter sheet: a right drawer that edits a draft; the apply button carries a live count. */

export type KeywordFilters = {
  minVol: string;
  maxVol: string;
  kdMin: string;
  kdMax: string;
  intents: Intent[];
  include: string;
  exclude: string;
};

export const EMPTY_FILTERS: KeywordFilters = { minVol: "", maxVol: "", kdMin: "", kdMax: "", intents: [], include: "", exclude: "" };

function num(s: string): number | null {
  const n = Number(s.replace(/[,\s]/g, ""));
  return s.trim() === "" || Number.isNaN(n) ? null : n;
}

function terms(s: string): string[] {
  return s
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
}

export function applyFilters(rows: KwRow[], f: KeywordFilters): KwRow[] {
  const minVol = num(f.minVol);
  const maxVol = num(f.maxVol);
  const kdMin = num(f.kdMin);
  const kdMax = num(f.kdMax);
  const inc = terms(f.include);
  const exc = terms(f.exclude);
  return rows.filter((r) => {
    // Rows without data (keywords added by hand) never match a numeric range.
    if (minVol !== null && (r.volume === null || r.volume < minVol)) return false;
    if (maxVol !== null && (r.volume === null || r.volume > maxVol)) return false;
    if (kdMin !== null && (r.kd === null || r.kd < kdMin)) return false;
    if (kdMax !== null && (r.kd === null || r.kd > kdMax)) return false;
    if (f.intents.length && !f.intents.includes(r.intent)) return false;
    if (inc.length && !inc.some((t) => r.keyword.includes(t))) return false;
    if (exc.length && exc.some((t) => r.keyword.includes(t))) return false;
    return true;
  });
}

function compact(n: number): string {
  return n >= 1000 ? `${Math.round(n / 100) / 10}K`.replace(".0K", "K") : String(n);
}

/** Applied filters as chip descriptors. */
export function filterChips(f: KeywordFilters): { key: keyof KeywordFilters | "vol" | "kd"; name: string; value: string }[] {
  const out: { key: keyof KeywordFilters | "vol" | "kd"; name: string; value: string }[] = [];
  const minVol = num(f.minVol);
  const maxVol = num(f.maxVol);
  if (minVol !== null || maxVol !== null) {
    out.push({
      key: "vol",
      name: "Volume",
      value: minVol !== null && maxVol !== null ? `${compact(minVol)} – ${compact(maxVol)}` : minVol !== null ? `≥ ${compact(minVol)}` : `≤ ${compact(maxVol!)}`,
    });
  }
  const kdMin = num(f.kdMin);
  const kdMax = num(f.kdMax);
  if (kdMin !== null || kdMax !== null) {
    out.push({ key: "kd", name: "KD", value: kdMin !== null && kdMax !== null ? `${kdMin} – ${kdMax}` : kdMin !== null ? `≥ ${kdMin}` : `≤ ${kdMax}` });
  }
  if (f.intents.length) out.push({ key: "intents", name: "Intent", value: f.intents.map((i) => INTENT_LABEL[i]).join(", ") });
  if (f.include.trim()) out.push({ key: "include", name: "Includes", value: terms(f.include).join(", ") });
  if (f.exclude.trim()) out.push({ key: "exclude", name: "Excludes", value: terms(f.exclude).join(", ") });
  return out;
}

export function clearChip(f: KeywordFilters, key: string): KeywordFilters {
  if (key === "vol") return { ...f, minVol: "", maxVol: "" };
  if (key === "kd") return { ...f, kdMin: "", kdMax: "" };
  if (key === "intents") return { ...f, intents: [] };
  if (key === "include") return { ...f, include: "" };
  if (key === "exclude") return { ...f, exclude: "" };
  return f;
}

const VOLUME_PRESETS = [
  { label: "< 1K", min: "", max: "1000" },
  { label: "1K – 10K", min: "1000", max: "10000" },
  { label: "10K – 50K", min: "10000", max: "50000" },
  { label: "50K+", min: "50000", max: "" },
];

const KD_PRESETS = [
  { label: "Easy", min: "0", max: "29", color: "#2e9a5e" },
  { label: "Medium", min: "30", max: "49", color: "#c99510" },
  { label: "Hard", min: "50", max: "69", color: "#dd6e1f" },
  { label: "Very hard", min: "70", max: "100", color: "#d03a30" },
];

const field =
  "h-8 w-full min-w-0 rounded-[9px] bg-[var(--o-field)] px-2.5 text-[13px] text-[var(--o-ink)] tabular-nums shadow-[inset_0_0_0_1px_var(--o-line-2)] outline-none placeholder:text-[var(--o-ink-4)] focus:shadow-[inset_0_0_0_1px_var(--o-accent),0_0_0_3px_var(--o-accent-tint)]";

const preset = (on: boolean) =>
  cn(
    "inline-flex h-6 items-center gap-1.5 rounded-[6px] px-2 text-xs font-medium transition-colors",
    on
      ? "bg-[var(--o-accent-tint)] text-[var(--o-accent)] shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--o-accent)_40%,transparent)]"
      : "bg-[var(--o-fill)] text-[var(--o-ink-2)] shadow-[inset_0_0_0_1px_var(--o-line)] hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]",
  );

function Group({ title, hint, onClear, children }: { title: string; hint?: ReactNode; onClear?: () => void; children: ReactNode }) {
  return (
    <div className="py-3 [&+&]:shadow-[inset_0_1px_0_var(--o-line)]">
      <div className="mb-2 flex items-baseline gap-2">
        <b className="font-semibold">{title}</b>
        {hint && <span className="ml-auto text-xs text-[var(--o-ink-2)]">{hint}</span>}
        {onClear && (
          <button type="button" onClick={onClear} className={cn("text-xs text-[var(--o-accent)] hover:underline", !hint && "ml-auto")}>
            Clear
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

export function FilterSheet({
  open,
  title = "Filter keyword ideas",
  rows,
  draft,
  onChange,
  onApply,
  onClose,
}: {
  open: boolean;
  title?: string;
  rows: KwRow[];
  draft: KeywordFilters;
  onChange: (patch: Partial<KeywordFilters>) => void;
  onApply: () => void;
  onClose: () => void;
}) {
  const shown = useMemo(() => applyFilters(rows, draft).length, [rows, draft]);
  const intentCounts = useMemo(() => {
    const m = new Map<Intent, number>();
    for (const r of rows) m.set(r.intent, (m.get(r.intent) ?? 0) + 1);
    return m;
  }, [rows]);
  const firstField = useRef<HTMLInputElement>(null);
  const hasAny = filterChips(draft).length > 0;

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => firstField.current?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      <div className="fixed inset-0 z-40 animate-fade-in bg-[var(--o-scrim)] backdrop-blur-[6px] backdrop-saturate-[1.2]" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-label={title}
        className="fixed inset-y-2 right-2 z-50 flex w-[360px] max-w-[calc(100vw-16px)] animate-slide-in-right flex-col overflow-hidden rounded-[14px] bg-[var(--o-float-face)] text-[13px] shadow-[var(--sh-o-menu)] backdrop-blur-[24px] backdrop-saturate-[1.8]"
      >
        <div className="flex items-start gap-3 px-4 pt-4 pb-1">
          <div className="min-w-0">
            <b className="block font-semibold">{title}</b>
            <span className="text-xs text-[var(--o-ink-2)]">The table updates when you press Show.</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            className="ml-auto grid size-7 shrink-0 place-items-center rounded-[9px] text-[var(--o-ink-3)] hover:bg-[var(--o-hover)]"
          >
            <X size={14} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-1 [scrollbar-width:thin]">
          <Group title="Words" onClear={draft.include || draft.exclude ? () => onChange({ include: "", exclude: "" }) : undefined}>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2">
              <label className="min-w-0">
                <span className="mb-1.5 block text-xs text-[var(--o-ink-2)]">Include terms</span>
                <span className="relative block">
                  <MagnifyingGlass size={14} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[var(--o-ink-3)]" />
                  <input
                    ref={firstField}
                    value={draft.include}
                    onChange={(e) => onChange({ include: e.target.value })}
                    placeholder="crm, email"
                    className={cn(field, "pl-7")}
                  />
                </span>
              </label>
              <label className="min-w-0">
                <span className="mb-1.5 block text-xs text-[var(--o-ink-2)]">Exclude terms</span>
                <input value={draft.exclude} onChange={(e) => onChange({ exclude: e.target.value })} placeholder="login, free" className={field} />
              </label>
            </div>
          </Group>

          <Group
            title="Volume"
            hint="Monthly searches"
            onClear={draft.minVol || draft.maxVol ? () => onChange({ minVol: "", maxVol: "" }) : undefined}
          >
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <input inputMode="numeric" aria-label="Minimum volume" value={draft.minVol} onChange={(e) => onChange({ minVol: e.target.value })} placeholder="Min" className={field} />
              <span className="text-[var(--o-ink-3)]">–</span>
              <input inputMode="numeric" aria-label="Maximum volume" value={draft.maxVol} onChange={(e) => onChange({ maxVol: e.target.value })} placeholder="Max" className={field} />
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              {VOLUME_PRESETS.map((p) => {
                const on = draft.minVol === p.min && draft.maxVol === p.max;
                return (
                  <button
                    key={p.label}
                    type="button"
                    aria-pressed={on}
                    onClick={() => onChange(on ? { minVol: "", maxVol: "" } : { minVol: p.min, maxVol: p.max })}
                    className={preset(on)}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </Group>

          <Group
            title="Keyword difficulty"
            hint="0 – 100"
            onClear={draft.kdMin || draft.kdMax ? () => onChange({ kdMin: "", kdMax: "" }) : undefined}
          >
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <input inputMode="numeric" aria-label="Minimum difficulty" value={draft.kdMin} onChange={(e) => onChange({ kdMin: e.target.value })} placeholder="Min" className={field} />
              <span className="text-[var(--o-ink-3)]">–</span>
              <input inputMode="numeric" aria-label="Maximum difficulty" value={draft.kdMax} onChange={(e) => onChange({ kdMax: e.target.value })} placeholder="Max" className={field} />
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              {KD_PRESETS.map((p) => {
                const on = draft.kdMin === p.min && draft.kdMax === p.max;
                return (
                  <button
                    key={p.label}
                    type="button"
                    aria-pressed={on}
                    onClick={() => onChange(on ? { kdMin: "", kdMax: "" } : { kdMin: p.min, kdMax: p.max })}
                    className={preset(on)}
                  >
                    <i className="size-1.5 rounded-full" style={{ background: p.color }} />
                    {p.label}
                  </button>
                );
              })}
            </div>
          </Group>

          <Group
            title="Search intent"
            hint={draft.intents.length ? `${draft.intents.length} selected` : "Any"}
            onClear={draft.intents.length ? () => onChange({ intents: [] }) : undefined}
          >
            <div className="grid grid-cols-2 gap-1">
              {INTENT_ORDER.map((intent) => {
                const on = draft.intents.includes(intent);
                const count = intentCounts.get(intent) ?? 0;
                return (
                  <button
                    key={intent}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    disabled={count === 0 && !on}
                    onClick={() =>
                      onChange({ intents: on ? draft.intents.filter((i) => i !== intent) : [...draft.intents, intent] })
                    }
                    className={cn(
                      "flex h-8 items-center gap-2 rounded-[9px] px-2.5 text-left font-medium transition-[background-color,color,box-shadow] duration-100 disabled:cursor-default disabled:opacity-45",
                      on
                        ? "bg-[var(--o-accent-tint)] text-[var(--o-ink)] shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--o-accent)_45%,transparent)]"
                        : "bg-[var(--o-fill)] text-[var(--o-ink-2)] shadow-[inset_0_0_0_1px_var(--o-line)] hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]",
                    )}
                  >
                    <i className="size-1.5 shrink-0 rounded-full" style={{ background: INTENT_COLOR[intent] }} />
                    {INTENT_LABEL[intent]}
                    <span className="ml-auto text-xs text-[var(--o-ink-3)] tabular-nums">{count}</span>
                  </button>
                );
              })}
            </div>
          </Group>
        </div>

        <div className="flex items-center justify-between gap-3 px-4 py-3 text-[var(--o-ink-2)] shadow-[inset_0_1px_0_var(--o-line-2)]">
          <button
            type="button"
            disabled={!hasAny}
            onClick={() => onChange({ ...EMPTY_FILTERS })}
            className="h-8 rounded-[9px] px-2 font-medium hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)] disabled:pointer-events-none disabled:opacity-40"
          >
            Clear all
          </button>
          <button type="button" onClick={onApply} disabled={shown === 0} className={cn(inkBtn, "px-4")}>
            <span>
              Show <b className="font-semibold tabular-nums">{shown}</b> of <span className="tabular-nums">{rows.length}</span> keywords
            </span>
          </button>
        </div>
      </div>
    </>
  );
}
