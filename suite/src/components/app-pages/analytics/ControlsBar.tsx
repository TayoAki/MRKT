"use client";

import { CaretDown, CaretLeft, CaretRight, Check, Code, X } from "@phosphor-icons/react";
import { useEffect, useState, useTransition } from "react";
import { liveVisitors } from "@/app/app/analytics/actions";
import { Menu } from "@/components/app-pages/crm/Menu";
import { Favicon } from "@/components/ui/parts";
import { Seg } from "@/components/ui/Seg";
import { cn } from "@/lib/cn";
import { useDashboard, type Compare } from "./analytics-state";
import { DATE_PRESETS, DATE_PRESET_GROUPS, DIMENSIONS, displayValue, type Filter } from "./config";
import { getPeriod } from "./periods";

/** How often the live count refreshes while the tab is visible. */
const LIVE_POLL_MS = 30_000;

/** Raised 36px icon button (period stepper), matching the date trigger's height. */
const STEP =
  "grid size-9 place-items-center rounded-[9px] bg-[var(--o-raised)] text-[var(--o-ink)] shadow-[var(--sh-o-raised)] transition-[background-color,scale] duration-150 hover:bg-white active:scale-[0.96] disabled:pointer-events-none disabled:opacity-40";

/** Sticky Umami controls bar (SITE_SPEC 7.9): site, live count, filter chips, date range, stepper, compare. */
export function ControlsBar() {
  const { state, data, site, update, removeFilter, setInstallOpen } = useDashboard();
  const [siteMenu, setSiteMenu] = useState<HTMLElement | null>(null);
  const isAll = state.date === "all";
  const live = useLiveVisitors(data.realtime, data.sig, state.filters);
  const chipLabel = (f: Filter) => data.tables[f.table]?.find((r) => r.value === f.value)?.label ?? displayValue(f.table, f.value);

  return (
    <div className="-mx-6 flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 bg-[var(--o-canvas)]/80 px-6 py-2.5 backdrop-blur-md md:sticky md:top-0 md:z-10 xl:h-14 xl:flex-nowrap xl:py-0">
      <button
        type="button"
        onClick={(e) => setSiteMenu(siteMenu ? null : e.currentTarget)}
        aria-expanded={!!siteMenu}
        className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-white pr-2.5 pl-2.5 text-[13px] font-medium text-[var(--o-ink)] shadow-[inset_0_0_0_1px_var(--o-line-2)] transition-colors hover:bg-[#fbfcfd]"
      >
        <Favicon domain={site.domain} size={16} />
        {site.domain}
        <CaretDown size={12} className="text-[var(--o-ink-3)]" />
      </button>
      {siteMenu && (
        <Menu anchor={siteMenu} onClose={() => setSiteMenu(null)} width={240} label="Website">
          <div className="px-2 pt-1.5 pb-1 text-[11px] font-semibold text-[var(--o-ink-3)]">Websites</div>
          <button
            type="button"
            role="menuitemradio"
            aria-checked
            onClick={() => setSiteMenu(null)}
            className="flex h-8 w-full items-center gap-2 rounded-[9px] px-2 font-medium outline-none hover:bg-[var(--o-hover)] focus-visible:bg-[var(--o-hover)]"
          >
            <Favicon domain={site.domain} size={16} />
            <span className="truncate">{site.domain}</span>
            <Check size={14} weight="bold" className="ml-auto shrink-0 text-[var(--o-ink-2)]" />
          </button>
          <div className="my-1 h-px bg-[var(--o-line)]" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setSiteMenu(null);
              setInstallOpen(true);
            }}
            className="flex h-8 w-full items-center gap-2 rounded-[9px] px-2 text-[var(--o-ink)] outline-none hover:bg-[var(--o-hover)] focus-visible:bg-[var(--o-hover)]"
          >
            <Code size={16} className="shrink-0 text-[var(--o-ink-3)]" />
            Install tracking
          </button>
        </Menu>
      )}

      <span className="flex shrink-0 items-center gap-2 text-[13px] text-[var(--o-ink-2)]">
        <span className="relative flex size-2">
          <span className="absolute inset-0 animate-ping rounded-full bg-[#30a46c] opacity-60" />
          <span className="relative size-2 rounded-full bg-[#30a46c]" />
        </span>
        <span>
          <b className="font-semibold text-[var(--o-ink)] tabular-nums">{live}</b>{" "}
          <span className="max-sm:hidden">{live === 1 ? "visitor" : "visitors"} right now</span>
          <span className="sm:hidden">online</span>
        </span>
      </span>

      <div className="flex w-full flex-wrap items-center gap-2 xl:ml-auto xl:w-auto xl:flex-nowrap">
        {state.filters.length > 0 && (
          <div className="no-scrollbar flex min-w-0 items-center gap-1.5 overflow-x-auto max-xl:w-full xl:max-w-[420px]">
            {state.filters.map((f) => (
              <span
                key={f.table}
                className="inline-flex h-7 shrink-0 animate-pop items-center gap-1.5 rounded-full bg-white pr-1 pl-2.5 text-[12px] shadow-[inset_0_0_0_1px_var(--o-line-2)] [--gap:0ms]"
              >
                <span className="font-semibold text-[var(--o-accent)]">{DIMENSIONS[f.table].field}</span>
                <span className="text-[var(--o-ink-3)]">is</span>
                <span className="max-w-[180px] truncate font-medium text-[var(--o-ink)]">{chipLabel(f)}</span>
                <button
                  type="button"
                  onClick={() => removeFilter(f.table)}
                  aria-label={`Remove ${DIMENSIONS[f.table].field} filter`}
                  className="grid size-5 place-items-center rounded-full text-[var(--o-ink-3)] hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]"
                >
                  <X size={11} weight="bold" />
                </button>
              </span>
            ))}
          </div>
        )}

        <DatePicker />

        <div className="flex items-center gap-1">
          <button type="button" aria-label="Previous period" disabled={isAll} onClick={() => update({ offset: state.offset - 1 })} className={STEP}>
            <CaretLeft size={14} weight="bold" />
          </button>
          <button
            type="button"
            aria-label="Next period"
            disabled={isAll || state.offset >= 0}
            onClick={() => update({ offset: Math.min(0, state.offset + 1) })}
            className={STEP}
          >
            <CaretRight size={14} weight="bold" />
          </button>
        </div>

        <Seg<Compare>
          options={[
            { value: "none", label: "No compare" },
            { value: "prev", label: "Previous period" },
          ]}
          value={state.compare}
          onChange={(compare) => update({ compare })}
          ariaLabel="Compare"
          className="shrink-0"
        />
      </div>
    </div>
  );
}

/** Umami date-range select with grouped presets (SITE_SPEC 7.9, research umami §5.3 E). */
function DatePicker() {
  const { state, data, update } = useDashboard();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const open = !!anchor;
  const preset = DATE_PRESETS.find((p) => p.value === state.date)!;
  // Computed locally (same time zone and clock as the server) so the label changes instantly.
  const label = state.offset === 0 ? preset.label : getPeriod(state.date, state.offset, data.now, data.tz, data.firstAt).rangeLabel;

  return (
    <>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => setAnchor(anchor ? null : e.currentTarget)}
        className={cn(
          "flex h-9 w-[200px] shrink-0 items-center justify-between rounded-[9px] bg-white pr-2 pl-2.5 text-[13px] text-[var(--o-ink)] shadow-[inset_0_0_0_1px_var(--o-line-2)] transition-shadow",
          open && "shadow-[inset_0_0_0_1px_var(--o-accent),0_0_0_3px_var(--o-accent-tint)]",
        )}
      >
        <span className="truncate">{label}</span>
        <CaretDown size={14} className={cn("shrink-0 text-[var(--o-ink-3)] transition-transform duration-150", open && "rotate-180")} />
      </button>
      {open && (
        <Menu anchor={anchor} onClose={() => setAnchor(null)} width={220} align="end" label="Date range">
          {DATE_PRESET_GROUPS.map((group, gi) => (
            <div key={gi}>
              {gi > 0 && <div className="my-1 h-px bg-[var(--o-line)]" />}
              {group.map((p) => {
                const selected = p.value === state.date;
                return (
                  <button
                    key={p.value}
                    type="button"
                    role="menuitemradio"
                    aria-checked={selected}
                    onClick={() => {
                      update({ date: p.value, offset: 0 });
                      anchor?.focus();
                      setAnchor(null);
                    }}
                    className={cn(
                      "relative flex h-8 w-full items-center rounded-[6px] pr-8 pl-2 text-left text-[13px] text-[var(--o-ink)] outline-none hover:bg-[var(--o-hover)] focus-visible:bg-[var(--o-hover)]",
                      selected && "bg-[var(--o-fill)]",
                    )}
                  >
                    {p.label}
                    {selected && <Check size={14} weight="bold" className="absolute right-2 text-[var(--o-ink-2)]" />}
                  </button>
                );
              })}
            </div>
          ))}
        </Menu>
      )}
    </>
  );
}

/**
 * "N visitors right now": starts from the server's count and re-polls every 30 s while the
 * tab is visible (and right away when it becomes visible again).
 */
function useLiveVisitors(initial: number, sig: string, filters: Filter[]): number {
  const [live, setLive] = useState({ sig, count: initial });
  const [, startTransition] = useTransition();
  const count = live.sig === sig ? live.count : initial;
  const filterKey = JSON.stringify(filters);

  useEffect(() => {
    let stopped = false;
    const poll = () => {
      if (document.visibilityState !== "visible") return;
      startTransition(async () => {
        const res = await liveVisitors(JSON.parse(filterKey));
        if (!stopped && "ok" in res) setLive({ sig, count: res.count });
      });
    };
    const timer = setInterval(poll, LIVE_POLL_MS);
    document.addEventListener("visibilitychange", poll);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [sig, filterKey]);

  return count;
}
