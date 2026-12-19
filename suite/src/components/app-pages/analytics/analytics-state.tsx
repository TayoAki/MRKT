"use client";

import { useSearchParams } from "next/navigation";
import { createContext, Suspense, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { DEFAULT_PRESET, TABLES, isPreset, type DatePreset, type Filter } from "@/lib/mock/analytics";

/**
 * Dashboard state lives in the URL (Umami): `?date=30day&offset=0&compare=prev&referrer=eq.google.com`.
 *
 * The provider renders the default state on the server (so the whole dashboard prerenders), and a
 * small <UrlSync> inside <Suspense> reads `useSearchParams` after hydration and adopts the URL's
 * state. Changes write the URL with `history.replaceState`, which Next.js syncs into
 * `useSearchParams` without a server round trip.
 */
export type Compare = "prev" | "none";
export type DashState = { date: DatePreset; offset: number; compare: Compare; filters: Filter[] };

const DEFAULT: DashState = { date: DEFAULT_PRESET, offset: 0, compare: "prev", filters: [] };
const FILTER_KEYS = Object.keys(TABLES);

export function parseState(params: URLSearchParams | { get(k: string): string | null }): DashState {
  const date = params.get("date");
  const offset = Number(params.get("offset") ?? 0);
  const filters: Filter[] = [];
  for (const key of FILTER_KEYS) {
    const v = params.get(key);
    if (v && v.startsWith("eq.")) filters.push({ table: key, value: v.slice(3) });
  }
  return {
    date: isPreset(date) ? date : DEFAULT.date,
    offset: Number.isFinite(offset) && offset < 0 && date !== "all" ? Math.max(-120, Math.trunc(offset)) : 0,
    compare: params.get("compare") === "none" ? "none" : "prev",
    filters,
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

type Ctx = {
  state: DashState;
  update: (patch: Partial<DashState>) => void;
  addFilter: (f: Filter) => void;
  removeFilter: (table: string) => void;
};

const AnalyticsCtx = createContext<Ctx | null>(null);

export function useDashboard(): Ctx {
  const c = useContext(AnalyticsCtx);
  if (!c) throw new Error("useDashboard must be used inside <AnalyticsProvider>");
  return c;
}

export function AnalyticsProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DashState>(DEFAULT);

  const write = useCallback((next: DashState) => {
    setState(next);
    window.history.replaceState(null, "", `${window.location.pathname}?${serializeState(next)}`);
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      state,
      update: (patch) => write({ ...state, ...patch }),
      addFilter: (f) => write({ ...state, filters: [...state.filters.filter((x) => x.table !== f.table), f] }),
      removeFilter: (table) => write({ ...state, filters: state.filters.filter((x) => x.table !== table) }),
    }),
    [state, write],
  );

  return (
    <AnalyticsCtx.Provider value={value}>
      {children}
      <Suspense fallback={null}>
        <UrlSync state={state} adopt={setState} />
      </Suspense>
    </AnalyticsCtx.Provider>
  );
}

/** Adopts the URL's state on load and on back/forward or ⌘K navigation. */
function UrlSync({ state, adopt }: { state: DashState; adopt: (s: DashState) => void }) {
  const params = useSearchParams();
  const qs = params.toString();
  useEffect(() => {
    const parsed = parseState(new URLSearchParams(qs));
    if (serializeState(parsed) !== serializeState(state)) adopt(parsed);
    // Only react to URL changes; local changes already wrote the URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qs]);
  return null;
}
