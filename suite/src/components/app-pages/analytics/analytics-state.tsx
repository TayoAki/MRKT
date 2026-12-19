"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useOptimistic, useState, useTransition, type ReactNode } from "react";
import { serializeState, type Compare, type DashState, type Filter } from "./config";
import type { DashboardData, SiteInfo } from "./types";

export type { Compare, DashState };

/**
 * Dashboard state lives in the URL (Umami): `?date=30day&offset=0&compare=prev&referrer=eq.google.com`.
 *
 * The page (a Server Component) parses the URL and computes the numbers. A change here updates the
 * controls instantly through `useOptimistic`, then `router.replace`s the URL inside a transition so
 * the server re-renders the dashboard for the new window; the previous numbers stay on screen
 * (slightly dimmed) until the new ones arrive. Back/forward re-render from the URL the same way.
 */
type Ctx = {
  state: DashState;
  data: DashboardData;
  site: SiteInfo;
  /** A server re-render for a new state is in flight. */
  pending: boolean;
  update: (patch: Partial<DashState>) => void;
  addFilter: (f: Filter) => void;
  removeFilter: (table: Filter["table"]) => void;
  installOpen: boolean;
  setInstallOpen: (open: boolean) => void;
};

const AnalyticsCtx = createContext<Ctx | null>(null);

export function useDashboard(): Ctx {
  const c = useContext(AnalyticsCtx);
  if (!c) throw new Error("useDashboard must be used inside <AnalyticsProvider>");
  return c;
}

export function AnalyticsProvider({ state: serverState, data, site, children }: { state: DashState; data: DashboardData; site: SiteInfo; children: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useOptimistic(serverState);
  const [pending, startTransition] = useTransition();
  const [installOpen, setInstallOpen] = useState(false);

  const write = useCallback(
    (next: DashState) => {
      startTransition(() => {
        setState(next);
        router.replace(`/app/analytics?${serializeState(next)}`, { scroll: false });
      });
    },
    [router, setState],
  );

  const value = useMemo<Ctx>(
    () => ({
      state,
      data,
      site,
      pending,
      update: (patch) => write({ ...state, ...patch }),
      addFilter: (f) => write({ ...state, filters: [...state.filters.filter((x) => x.table !== f.table), f] }),
      removeFilter: (table) => write({ ...state, filters: state.filters.filter((x) => x.table !== table) }),
      installOpen,
      setInstallOpen,
    }),
    [state, data, site, pending, write, installOpen],
  );

  return <AnalyticsCtx.Provider value={value}>{children}</AnalyticsCtx.Provider>;
}
