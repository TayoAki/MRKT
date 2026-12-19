"use client";

import {
  ArrowClockwise,
  ArrowDown,
  ArrowSquareOut,
  ArrowUp,
  BookmarkSimple,
  CaretDown,
  Crosshair,
  DownloadSimple,
  FileText,
  FunnelSimple,
  ListPlus,
  MagnifyingGlass,
  Plus,
  Trash,
  X,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useOptimistic, useRef, useState, useTransition, type ReactNode } from "react";
import {
  checkRanksNow,
  deleteKeywords,
  draftPostBrief,
  refreshKeywordData,
  saveKeywords,
  trackKeywords,
  unsaveKeywords,
  untrackKeywords,
} from "@/app/app/seo/actions";
import { useWorkspace } from "@/components/app/AppShell";
import { EmptyState, Panel } from "@/components/app/Panel";
import { DockAction, SelectionDock } from "@/components/app/SelectionDock";
import { useToast } from "@/components/app/Toast";
import { TimeAgo } from "@/components/ui/TimeAgo";
import { Kbd } from "@/components/ui/parts";
import { Seg } from "@/components/ui/Seg";
import { cn } from "@/lib/cn";
import { dateTimeLabel } from "@/lib/datetime";
import { formatNumber } from "@/lib/format";
import { competitionBand, countryDef, languageDef, urlPath, type CountryCode, type KwRow, type LanguageCode } from "./constants";
import { applyFilters, clearChip, EMPTY_FILTERS, filterChips, FilterSheet, type KeywordFilters } from "./FilterSheet";
import { AddKeywordsDialog, BriefDialog } from "./KeywordDialogs";
import { ariaSort, Checkbox, copyText, Difficulty, IntentLabel, MenuButton, quietSm, raised, SortHeader } from "./optic";

/* SITE_SPEC 7.10 results panel: Optic DataGrid (research/openseo.md §6.8) + selection dock + filter sheet.
   Three views over one grid: keyword ideas for the current search, saved keywords, tracked keywords. */

export type GridView = "ideas" | "saved" | "tracked";
type SortField = "keyword" | "volume" | "kd" | "cpc" | "competition" | "position" | "change";

/**
 * Column templates, dropped by container width like OpenSEO's `@container` rules:
 * ideas/saved ≥760px all columns; 520–760 drops CPC + Competition; <520 also drops Intent + actions.
 * tracked ≥760px all; 520–760 drops Ranking URL + Difficulty; <520 also drops Volume + actions.
 */
const GRID: Record<GridView, string> = {
  ideas:
    "[--cols:36px_minmax(200px,1fr)_96px_124px_84px_108px_140px_92px] @max-[760px]:[--cols:36px_minmax(160px,1fr)_88px_108px_128px_92px] @max-[520px]:[--cols:36px_minmax(0,1fr)_72px_84px]",
  saved:
    "[--cols:36px_minmax(200px,1fr)_96px_124px_84px_108px_140px_120px] @max-[760px]:[--cols:36px_minmax(160px,1fr)_88px_108px_128px_120px] @max-[520px]:[--cols:36px_minmax(0,1fr)_72px_84px]",
  tracked:
    "[--cols:36px_minmax(200px,1fr)_84px_92px_minmax(140px,1fr)_96px_124px_120px] @max-[760px]:[--cols:36px_minmax(160px,1fr)_76px_84px_88px_120px] @max-[520px]:[--cols:36px_minmax(0,1fr)_64px_72px]",
};
const ROW = "grid grid-cols-[var(--cols)] items-center px-2";
const DROP_MD = "@max-[760px]:hidden";
const DROP_SM = "@max-[520px]:hidden";
const PAGE = 50;

const DEFAULT_SORT: Record<GridView, { field: SortField; dir: "asc" | "desc" }> = {
  ideas: { field: "volume", dir: "desc" },
  saved: { field: "volume", dir: "desc" },
  tracked: { field: "position", dir: "asc" },
};

function change(r: KwRow): number | null {
  return r.position !== null && r.previousPosition !== null ? r.previousPosition - r.position : null;
}

function sortValue(r: KwRow, f: SortField): number | null {
  if (f === "change") return change(r);
  if (f === "keyword") return null;
  return r[f];
}

function sortRows(rows: KwRow[], field: SortField, dir: "asc" | "desc"): KwRow[] {
  const sign = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (field === "keyword") return sign * a.keyword.localeCompare(b.keyword);
    const x = sortValue(a, field);
    const y = sortValue(b, field);
    // Missing values always sort last.
    if (x === null && y === null) return a.keyword.localeCompare(b.keyword);
    if (x === null) return 1;
    if (y === null) return -1;
    return sign * (x - y) || a.keyword.localeCompare(b.keyword);
  });
}

function isTyping(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
}

function metricsOf(r: KwRow) {
  return { keyword: r.keyword, volume: r.volume, kd: r.kd, cpc: r.cpc, competition: r.competition, intent: r.intent, trend: r.trend };
}

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function Dash() {
  return <span className="text-[var(--o-ink-4)]">—</span>;
}

type Patch = { keys: string[]; saved?: boolean; tracked?: boolean; remove?: boolean };

function IconAction({ label, onClick, children, on, className }: { label: string; onClick: () => void; children: ReactNode; on?: boolean; className?: string }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={on}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={cn(
        "grid size-7 place-items-center rounded-[8px] hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]",
        on ? "text-[var(--o-accent)]" : "text-[var(--o-ink-3)]",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function KeywordIdeas({
  view,
  onView,
  counts,
  rows,
  ideasTotal,
  ideasLabel,
  currentKey,
  onCurrent,
  onResearch,
  providerConfigured,
  country,
  language,
  rankLocation,
  rankCheck,
  hasMore,
  onLoadMore,
  loadingMore,
}: {
  view: GridView;
  onView: (v: GridView) => void;
  counts: { ideas: number | null; saved: number; tracked: number };
  rows: KwRow[];
  ideasTotal: number;
  /** "for “seed”" note shown next to the ideas count. */
  ideasLabel?: string;
  currentKey: string | null;
  onCurrent: (row: KwRow) => void;
  onResearch: (keyword: string) => void;
  providerConfigured: boolean;
  country: CountryCode;
  language: LanguageCode;
  rankLocation: { country: CountryCode; language: LanguageCode };
  rankCheck: { running: boolean; lastCheckedAt: Date | null; nextAt: Date | null };
  hasMore: boolean;
  onLoadMore: () => void;
  loadingMore: boolean;
}) {
  const { toast } = useToast();
  const { workspace } = useWorkspace();
  const [sortField, setSortField] = useState<SortField>(DEFAULT_SORT[view].field);
  const [sortDir, setSortDir] = useState<"asc" | "desc">(DEFAULT_SORT[view].dir);
  const [checked, setChecked] = useState<Set<string>>(() => new Set());
  const [filters, setFilters] = useState<KeywordFilters>(EMPTY_FILTERS);
  const [draft, setDraft] = useState<KeywordFilters>(EMPTY_FILTERS);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [addOpen, setAddOpen] = useState(false);
  const [brief, setBrief] = useState<{ keywords: string[]; text: string | null } | null>(null);
  const [, startTransition] = useTransition();
  const [checking, startCheck] = useTransition();
  const anchor = useRef<string | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  // A different view starts with its own default sort, a clean selection and no filters.
  const [lastView, setLastView] = useState(view);
  if (view !== lastView) {
    setLastView(view);
    setSortField(DEFAULT_SORT[view].field);
    setSortDir(DEFAULT_SORT[view].dir);
    setChecked(new Set());
    setFilters(EMPTY_FILTERS);
    setShown(PAGE);
  }

  const [optimisticRows, applyPatch] = useOptimistic(rows, (state: KwRow[], patch: Patch) => {
    const keys = new Set(patch.keys);
    if (patch.remove) return state.filter((r) => !keys.has(r.keyword));
    return state.map((r) =>
      keys.has(r.keyword) ? { ...r, saved: patch.saved ?? r.saved, tracked: patch.tracked ?? r.tracked } : r,
    );
  });

  const sorted = useMemo(() => sortRows(applyFilters(optimisticRows, filters), sortField, sortDir), [optimisticRows, filters, sortField, sortDir]);
  const visible = view === "ideas" ? sorted.slice(0, shown) : sorted;
  const chips = filterChips(filters);

  const openSheet = useCallback(() => {
    setDraft(filters);
    setSheetOpen(true);
  }, [filters]);
  const closeSheet = useCallback(() => setSheetOpen(false), []);

  // `f` opens the filters (ignored while typing or when another dialog is open).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "f" || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      if (Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]')).some((el) => el.checkVisibility())) return;
      e.preventDefault();
      openSheet();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openSheet]);

  const toggleSort = (field: SortField) => {
    if (field === sortField) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortField(field);
      setSortDir(field === "keyword" || field === "position" ? "asc" : "desc");
    }
  };

  const toggleRow = (key: string, next: boolean, shift: boolean) => {
    const from = anchor.current;
    anchor.current = key;
    setChecked((prev) => {
      const s = new Set(prev);
      if (shift && from) {
        const keys = visible.map((r) => r.keyword);
        const a = keys.indexOf(from);
        const b = keys.indexOf(key);
        if (a >= 0 && b >= 0) {
          for (const k of keys.slice(Math.min(a, b), Math.max(a, b) + 1)) {
            if (next) s.add(k);
            else s.delete(k);
          }
          return s;
        }
      }
      if (next) s.add(key);
      else s.delete(key);
      return s;
    });
  };

  const allChecked = visible.length > 0 && visible.every((r) => checked.has(r.keyword));
  const someChecked = !allChecked && visible.some((r) => checked.has(r.keyword));
  const clearChecked = useCallback(() => setChecked(new Set()), []);
  const checkedRows = optimisticRows.filter((r) => checked.has(r.keyword));

  const focusRow = (index: number) => {
    const row = visible[index];
    if (!row) return;
    onCurrent(row);
    bodyRef.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(row.keyword)}"]`)?.focus();
  };
  const currentIndex = visible.findIndex((r) => r.keyword === currentKey);

  /* ------------------------------ mutations ------------------------------ */

  const run = (patch: Patch | null, action: () => Promise<{ error: string } | { ok: true }>, done: string, after?: () => void) => {
    startTransition(async () => {
      if (patch) applyPatch(patch);
      const res = await action();
      if ("error" in res) toast(res.error);
      else {
        toast(done);
        after?.();
      }
    });
  };

  const nKw = (n: number) => `${n} ${n === 1 ? "keyword" : "keywords"}`;
  const label = (list: KwRow[]) => (list.length === 1 ? `“${list[0].keyword}”` : nKw(list.length));
  const dropFromSelection = (list: KwRow[]) =>
    setChecked((prev) => {
      const s = new Set(prev);
      for (const r of list) s.delete(r.keyword);
      return s;
    });

  const save = (list: KwRow[]) => {
    const todo = list.filter((r) => !r.saved || !r.dbId);
    if (!todo.length) return toast(list.length === 1 ? "Already saved" : "Those keywords are already saved");
    run({ keys: todo.map((r) => r.keyword), saved: true }, () => saveKeywords({ rows: todo.map(metricsOf) }), `Saved ${label(todo)} to Saved keywords`);
  };
  const unsave = (list: KwRow[]) => {
    const ids = list.filter((r) => r.dbId && r.saved).map((r) => r.dbId!);
    if (!ids.length) return;
    run(
      { keys: list.map((r) => r.keyword), ...(view === "saved" ? { remove: true } : { saved: false }) },
      () => unsaveKeywords({ ids }),
      `Removed ${label(list)} from Saved keywords`,
      () => dropFromSelection(list),
    );
  };
  const track = (list: KwRow[]) => {
    const todo = list.filter((r) => !r.tracked);
    if (!todo.length) return toast(list.length === 1 ? "Already tracked" : "Those keywords are already tracked");
    const ids = todo.filter((r) => r.dbId).map((r) => r.dbId!);
    const newRows = todo.filter((r) => !r.dbId).map(metricsOf);
    run(
      { keys: todo.map((r) => r.keyword), tracked: true, saved: true },
      () => trackKeywords({ ids, rows: newRows, country, language }),
      providerConfigured ? `Tracking ${label(todo)} · checking positions now` : `Tracking ${label(todo)} · connect a data provider to check positions`,
    );
  };
  const untrack = (list: KwRow[]) => {
    const ids = list.filter((r) => r.dbId && r.tracked).map((r) => r.dbId!);
    if (!ids.length) return;
    run(
      { keys: list.map((r) => r.keyword), ...(view === "tracked" ? { remove: true } : { tracked: false }) },
      () => untrackKeywords({ ids }),
      `Stopped tracking ${label(list)}`,
      () => dropFromSelection(list),
    );
  };
  const remove = (list: KwRow[]) => {
    const ids = list.filter((r) => r.dbId).map((r) => r.dbId!);
    if (!ids.length) return;
    if (!window.confirm(`Delete ${label(list)}? Saved data and rank history are removed.`)) return;
    run({ keys: list.map((r) => r.keyword), remove: true }, () => deleteKeywords({ ids }), `Deleted ${label(list)}`, () => dropFromSelection(list));
  };
  const refreshData = (list: KwRow[]) => {
    const ids = list.filter((r) => r.dbId).map((r) => r.dbId!);
    if (!ids.length) return;
    startTransition(async () => {
      const res = await refreshKeywordData({ ids, country, language });
      if ("error" in res) toast(res.error);
      else toast(`Updated ${nKw(res.updated)}${res.missing ? ` · no data for ${res.missing}` : ""}`);
    });
  };
  const draftBrief = (list: KwRow[]) => {
    const kws = list.slice(0, 50);
    setBrief({ keywords: kws.map((r) => r.keyword), text: null });
    startTransition(async () => {
      const res = await draftPostBrief({ keywords: kws.map((r) => ({ keyword: r.keyword, volume: r.volume, kd: r.kd, intent: r.intent })) });
      if ("error" in res) {
        setBrief(null);
        toast(res.error);
      } else setBrief((b) => (b ? { ...b, text: res.text } : b));
    });
  };
  const checkNow = () =>
    startCheck(async () => {
      const res = await checkRanksNow();
      toast("error" in res ? res.error : "Checking positions for tracked keywords");
    });

  const exportCsv = (list: KwRow[]) => {
    const head = ["keyword", "volume", "difficulty", "cpc", "competition", "intent", "saved", "tracked", "position", "previous_position", "ranking_url"];
    const lines = list.map((r) =>
      [r.keyword, r.volume, r.kd, r.cpc, r.competition, r.intent, r.saved, r.tracked, r.position, r.previousPosition, r.rankingUrl].map(csvCell).join(","),
    );
    void copyText([head.join(","), ...lines].join("\n"));
    toast(`Copied ${nKw(list.length)} as CSV`);
  };

  /* -------------------------------- render ------------------------------- */

  const segOptions = [
    ...(counts.ideas !== null ? [{ value: "ideas" as const, label: <>Ideas <span className="font-normal text-[var(--o-ink-3)] tabular-nums">{formatNumber(counts.ideas)}</span></> }] : []),
    { value: "saved" as const, label: <>Saved <span className="font-normal text-[var(--o-ink-3)] tabular-nums">{counts.saved}</span></> },
    { value: "tracked" as const, label: <>Tracked <span className="font-normal text-[var(--o-ink-3)] tabular-nums">{counts.tracked}</span></> },
  ];
  const loc = countryDef(rankLocation.country);
  const grid = GRID[view];

  return (
    <>
      <Panel className="mt-4 overflow-clip">
        <div className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3">
          <Seg ariaLabel="Keyword lists" value={view} onChange={onView} options={segOptions} />
          {view === "ideas" && ideasLabel && <span className="hidden truncate text-[13px] text-[var(--o-ink-3)] md:inline">{ideasLabel}</span>}
          <button type="button" onClick={openSheet} className={quietSm} data-filter-trigger>
            <FunnelSimple />
            {chips.length ? "Edit filters" : "Filter"}
            {!chips.length && <Kbd>F</Kbd>}
          </button>
          {chips.map((c) => (
            <span
              key={c.key}
              className="inline-flex h-7 max-w-64 items-center rounded-[6px] bg-[var(--o-fill)] text-xs shadow-[inset_0_0_0_1px_var(--o-line)]"
            >
              <button type="button" onClick={openSheet} title="Edit filters" className="flex min-w-0 items-center gap-1.5 pl-2 font-medium">
                <span className="text-[var(--o-ink-2)]">{c.name}</span>
                <span className="truncate text-[var(--o-ink)]">{c.value}</span>
              </button>
              <button
                type="button"
                aria-label={`Remove ${c.name.toLowerCase()} filter`}
                onClick={() => setFilters((f) => clearChip(f, c.key))}
                className="mx-0.5 grid size-[22px] shrink-0 place-items-center rounded-[5px] text-[var(--o-ink-3)] hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]"
              >
                <X size={12} />
              </button>
            </span>
          ))}
          <div className="ml-auto flex items-center gap-2">
            <button type="button" onClick={() => setAddOpen(true)} className={raised}>
              <Plus />
              Add keywords
            </button>
            <MenuButton
              align="end"
              width={208}
              triggerClassName={raised}
              trigger={
                <>
                  <DownloadSimple />
                  Export
                  <CaretDown size={12} className="!size-3" />
                </>
              }
              options={[
                { value: "csv", label: "Copy as CSV", hint: `${sorted.length} rows` },
                { value: "list", label: "Copy keyword list" },
              ]}
              onSelect={(v) => {
                if (!sorted.length) return toast("Nothing to export");
                if (v === "csv") exportCsv(sorted);
                else {
                  void copyText(sorted.map((r) => r.keyword).join("\n"));
                  toast(`Copied ${nKw(sorted.length)}`);
                }
              }}
            />
          </div>
        </div>

        {view === "tracked" && (
          <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 px-5 py-2 text-[13px] text-[var(--o-ink-2)] shadow-[inset_0_1px_0_var(--o-line)]">
            {providerConfigured ? (
              <>
                <span>
                  Positions for <b className="font-medium text-[var(--o-ink)]">{workspace.domain}</b> in {loc.flag} {loc.label} · {languageDef(rankLocation.language).label}
                </span>
                <span className="text-[var(--o-ink-4)]">·</span>
                <span className="text-[var(--o-ink-3)]">
                  {rankCheck.running || checking ? (
                    "Checking now…"
                  ) : rankCheck.lastCheckedAt ? (
                    <>
                      Last checked <TimeAgo date={rankCheck.lastCheckedAt} />
                    </>
                  ) : (
                    "Not checked yet"
                  )}
                  {rankCheck.nextAt && !rankCheck.running ? ` · next check ${dateTimeLabel(rankCheck.nextAt, workspace.timezone)}` : ""}
                </span>
                <button type="button" onClick={checkNow} disabled={checking || rankCheck.running || counts.tracked === 0} className={cn(quietSm, "ml-auto disabled:pointer-events-none disabled:opacity-50")}>
                  <ArrowClockwise className={cn((checking || rankCheck.running) && "animate-spin")} />
                  Check now
                </button>
              </>
            ) : (
              <span>
                Rank tracking needs a keyword data provider, so positions are not checked.{" "}
                <Link href="/app/settings" className="font-medium text-[var(--o-accent)] hover:underline">
                  Connect one in Settings
                </Link>
                {counts.tracked > 0 ? " · positions below are from the last check." : "."}
              </span>
            )}
          </div>
        )}

        {optimisticRows.length === 0 ? (
          <div className="shadow-[inset_0_1px_0_var(--o-line)]">
            {view === "ideas" ? (
              <EmptyState icon={<MagnifyingGlass />} title="No keyword ideas for this search">
                The data provider has no related keywords for this seed in this location. Try a broader topic or a different match type.
              </EmptyState>
            ) : view === "saved" ? (
              <EmptyState
                icon={<BookmarkSimple />}
                title="No saved keywords yet"
                action={
                  <button type="button" onClick={() => setAddOpen(true)} className={raised}>
                    <Plus />
                    Add keywords
                  </button>
                }
              >
                Save keyword ideas from a search, or add the keywords you already care about.
              </EmptyState>
            ) : (
              <EmptyState
                icon={<Crosshair />}
                title="No tracked keywords"
                action={
                  <button type="button" onClick={() => setAddOpen(true)} className={raised}>
                    <Plus />
                    Add keywords to track
                  </button>
                }
              >
                Track a keyword to see where {workspace.domain} ranks for it, checked every day.
              </EmptyState>
            )}
          </div>
        ) : (
          <div className="@container">
            <div role="grid" aria-label={view === "ideas" ? "Keyword ideas" : view === "saved" ? "Saved keywords" : "Tracked keywords"} aria-rowcount={visible.length + 1} className={cn(grid, "text-[13px]")}>
              <div role="row" className={cn(ROW, "h-9 shadow-[inset_0_1px_0_var(--o-line),inset_0_-1px_0_var(--o-line)]")}>
                <span role="columnheader" className="flex items-center pr-2 pl-3">
                  <Checkbox
                    label="Select all keywords"
                    checked={allChecked}
                    indeterminate={someChecked}
                    onChange={() => setChecked(allChecked ? new Set() : new Set(visible.map((r) => r.keyword)))}
                  />
                </span>
                <span role="columnheader" aria-sort={ariaSort(sortField === "keyword", sortDir)}>
                  <SortHeader label="Keyword" sorted={sortField === "keyword"} dir={sortDir} onClick={() => toggleSort("keyword")} />
                </span>
                {view === "tracked" ? (
                  <>
                    <span role="columnheader" aria-sort={ariaSort(sortField === "position", sortDir)}>
                      <SortHeader label="Position" numeric sorted={sortField === "position"} dir={sortDir} onClick={() => toggleSort("position")} />
                    </span>
                    <span role="columnheader" aria-sort={ariaSort(sortField === "change", sortDir)}>
                      <SortHeader label="Change" numeric sorted={sortField === "change"} dir={sortDir} onClick={() => toggleSort("change")} />
                    </span>
                    <span role="columnheader" className={cn("px-3 text-xs font-medium text-[var(--o-ink-3)]", DROP_MD)}>
                      Ranking URL
                    </span>
                    <span role="columnheader" className={DROP_SM} aria-sort={ariaSort(sortField === "volume", sortDir)}>
                      <SortHeader label="Volume" numeric sorted={sortField === "volume"} dir={sortDir} onClick={() => toggleSort("volume")} />
                    </span>
                    <span role="columnheader" className={DROP_MD} aria-sort={ariaSort(sortField === "kd", sortDir)}>
                      <SortHeader label="Difficulty" numeric sorted={sortField === "kd"} dir={sortDir} onClick={() => toggleSort("kd")} />
                    </span>
                  </>
                ) : (
                  <>
                    <span role="columnheader" aria-sort={ariaSort(sortField === "volume", sortDir)}>
                      <SortHeader label="Volume" numeric sorted={sortField === "volume"} dir={sortDir} onClick={() => toggleSort("volume")} />
                    </span>
                    <span role="columnheader" aria-sort={ariaSort(sortField === "kd", sortDir)}>
                      <SortHeader label="Difficulty" numeric sorted={sortField === "kd"} dir={sortDir} onClick={() => toggleSort("kd")} />
                    </span>
                    <span role="columnheader" className={DROP_MD} aria-sort={ariaSort(sortField === "cpc", sortDir)}>
                      <SortHeader label="CPC" numeric sorted={sortField === "cpc"} dir={sortDir} onClick={() => toggleSort("cpc")} />
                    </span>
                    <span role="columnheader" className={DROP_MD} aria-sort={ariaSort(sortField === "competition", sortDir)}>
                      <SortHeader label="Competition" numeric sorted={sortField === "competition"} dir={sortDir} onClick={() => toggleSort("competition")} />
                    </span>
                    <span role="columnheader" className={cn("px-3 text-xs font-medium text-[var(--o-ink-3)]", DROP_SM)}>
                      Intent
                    </span>
                  </>
                )}
                <span role="columnheader" aria-label="Actions" className={DROP_SM} />
              </div>

              <div ref={bodyRef} role="rowgroup">
                {visible.map((r, i) => {
                  const isCurrent = r.keyword === currentKey;
                  const isChecked = checked.has(r.keyword);
                  const afterCurrent = i > 0 && visible[i - 1].keyword === currentKey;
                  const delta = change(r);
                  return (
                    <div
                      key={r.keyword}
                      role="row"
                      data-row={r.keyword}
                      aria-current={isCurrent || undefined}
                      aria-selected={isChecked}
                      tabIndex={isCurrent || (currentIndex < 0 && i === 0) ? 0 : -1}
                      onClick={() => onCurrent(r)}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                          e.preventDefault();
                          focusRow(Math.max(0, Math.min(visible.length - 1, i + (e.key === "ArrowDown" ? 1 : -1))));
                        } else if (e.key === " ") {
                          e.preventDefault();
                          toggleRow(r.keyword, !isChecked, e.shiftKey);
                        } else if (e.key === "Enter") {
                          onResearch(r.keyword);
                        }
                      }}
                      className={cn(
                        ROW,
                        "group/row relative h-10 cursor-pointer outline-none transition-colors duration-100 focus-visible:rounded-[4px] focus-visible:shadow-[inset_0_0_0_2px_var(--o-accent)]",
                        i > 0 && !afterCurrent && "shadow-[inset_0_1px_0_var(--o-line)]",
                        isChecked ? "bg-[var(--o-checked)]" : !isCurrent && "hover:bg-[var(--o-hover)]",
                      )}
                    >
                      {isCurrent && (
                        <span
                          aria-hidden
                          className="pointer-events-none absolute inset-0 bg-[var(--o-sel)] shadow-[inset_2px_0_0_var(--o-accent),inset_0_-1px_0_rgba(26,95,216,.16)] before:absolute before:inset-x-0.5 before:top-0 before:h-px before:bg-[linear-gradient(90deg,transparent,rgba(255,255,255,.9)_30%,rgba(255,255,255,.9)_75%,transparent)] group-hover/row:bg-[rgba(26,95,216,.12)]"
                        />
                      )}
                      <span role="gridcell" className="relative flex items-center pr-2 pl-3">
                        <Checkbox label={`Select ${r.keyword}`} checked={isChecked} onChange={(next, e) => toggleRow(r.keyword, next, e.shiftKey)} />
                      </span>
                      <span role="gridcell" className="relative flex min-w-0 items-center gap-1.5 px-3">
                        <span className="truncate font-medium text-[var(--o-ink)]">{r.keyword}</span>
                        {view !== "tracked" && r.tracked && (
                          <Crosshair size={13} weight="bold" className="shrink-0 text-[var(--o-accent)]" aria-label="Tracked" />
                        )}
                      </span>
                      {view === "tracked" ? (
                        <>
                          <span
                            role="gridcell"
                            className="relative px-3 text-right font-medium tabular-nums"
                            title={r.lastCheckedAt ? (r.position ? `Position ${r.position}` : "Not in the top 100") : "Not checked yet"}
                          >
                            {r.position ?? (r.lastCheckedAt ? <span className="font-normal text-[var(--o-ink-3)]">100+</span> : <Dash />)}
                          </span>
                          <span role="gridcell" className="relative flex justify-end px-3 tabular-nums">
                            {delta !== null && delta !== 0 ? (
                              <span className={cn("inline-flex items-center gap-0.5 text-xs font-medium", delta > 0 ? "text-[#23794a]" : "text-[#c0362c]")}>
                                {delta > 0 ? <ArrowUp size={11} weight="bold" /> : <ArrowDown size={11} weight="bold" />}
                                {Math.abs(delta)}
                              </span>
                            ) : delta === 0 ? (
                              <span className="text-xs text-[var(--o-ink-3)]">0</span>
                            ) : r.position !== null && r.previousPosition === null && r.lastCheckedAt ? (
                              <span className="text-xs font-medium text-[#23794a]">New</span>
                            ) : r.position === null && r.previousPosition !== null ? (
                              <span className="text-xs font-medium text-[#c0362c]">Lost</span>
                            ) : (
                              <Dash />
                            )}
                          </span>
                          <span role="gridcell" className={cn("relative flex min-w-0 items-center gap-1 px-3 text-[var(--o-ink-2)]", DROP_MD)}>
                            {r.rankingUrl ? (
                              <>
                                <span className="truncate" title={r.rankingUrl}>
                                  {urlPath(r.rankingUrl)}
                                </span>
                                <a
                                  href={r.rankingUrl}
                                  target="_blank"
                                  rel="noreferrer noopener"
                                  aria-label={`Open ${r.rankingUrl}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="grid size-5 shrink-0 place-items-center rounded-[5px] text-[var(--o-ink-4)] opacity-0 transition-opacity group-hover/row:opacity-100 hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]"
                                >
                                  <ArrowSquareOut size={13} />
                                </a>
                              </>
                            ) : (
                              <Dash />
                            )}
                          </span>
                          <span role="gridcell" className={cn("relative px-3 text-right tabular-nums", DROP_SM)}>
                            {r.volume !== null ? formatNumber(r.volume) : <Dash />}
                          </span>
                          <span role="gridcell" className={cn("relative px-3", DROP_MD)}>
                            {r.kd !== null ? <Difficulty kd={r.kd} /> : <span className="block text-right"><Dash /></span>}
                          </span>
                        </>
                      ) : (
                        <>
                          <span role="gridcell" className="relative px-3 text-right tabular-nums">
                            {r.volume !== null ? formatNumber(r.volume) : <Dash />}
                          </span>
                          <span role="gridcell" className="relative px-3">
                            {r.kd !== null ? <Difficulty kd={r.kd} /> : <span className="block text-right"><Dash /></span>}
                          </span>
                          <span role="gridcell" className={cn("relative px-3 text-right tabular-nums", DROP_MD)}>
                            {r.cpc !== null ? `$${r.cpc.toFixed(2)}` : <Dash />}
                          </span>
                          <span role="gridcell" className={cn("relative px-3 text-right tabular-nums", DROP_MD)} title={r.competition !== null ? competitionBand(r.competition) : undefined}>
                            {r.competition !== null ? r.competition.toFixed(2) : <Dash />}
                          </span>
                          <span role="gridcell" className={cn("relative min-w-0 px-3", DROP_SM)}>
                            {r.intent !== "unknown" ? <IntentLabel intent={r.intent} /> : <Dash />}
                          </span>
                        </>
                      )}
                      <span role="gridcell" className={cn("relative flex justify-end gap-0.5 pr-1", DROP_SM)}>
                        <span
                          className={cn(
                            "flex gap-0.5 opacity-0 transition-opacity duration-100 group-hover/row:opacity-100 group-focus-within/row:opacity-100",
                            isCurrent && "opacity-100",
                          )}
                        >
                          <IconAction label={`Research ${r.keyword}`} onClick={() => onResearch(r.keyword)}>
                            <MagnifyingGlass size={15} />
                          </IconAction>
                          <IconAction label={r.tracked ? `Stop tracking ${r.keyword}` : `Track ${r.keyword}`} on={r.tracked} onClick={() => (r.tracked ? untrack([r]) : track([r]))}>
                            <Crosshair size={15} weight={r.tracked ? "bold" : "regular"} />
                          </IconAction>
                          {view !== "ideas" && (
                            <IconAction label={`Delete ${r.keyword}`} onClick={() => remove([r])} className="hover:text-[#c0362c]">
                              <Trash size={15} />
                            </IconAction>
                          )}
                        </span>
                        {/* The bookmark stays visible on saved rows so saved ideas are easy to spot. */}
                        <IconAction
                          label={r.saved ? `Remove ${r.keyword} from saved` : `Save ${r.keyword}`}
                          on={r.saved}
                          onClick={() => (r.saved ? unsave([r]) : save([r]))}
                          className={cn(
                            !r.saved && "opacity-0 transition-opacity duration-100 group-hover/row:opacity-100 group-focus-within/row:opacity-100",
                            !r.saved && isCurrent && "opacity-100",
                          )}
                        >
                          <BookmarkSimple size={15} weight={r.saved ? "fill" : "regular"} />
                        </IconAction>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {optimisticRows.length > 0 &&
          (visible.length === 0 ? (
            <div className="shadow-[inset_0_1px_0_var(--o-line)]">
              <EmptyState
                icon={<FunnelSimple />}
                title="No keywords match these filters"
                action={
                  <button type="button" onClick={() => setFilters(EMPTY_FILTERS)} className={raised}>
                    Clear filters
                  </button>
                }
              >
                Widen the volume or difficulty range, or remove a term.
              </EmptyState>
            </div>
          ) : (
            <div className="flex min-h-12 items-center justify-between gap-4 px-5 text-[13px] text-[var(--o-ink-3)] shadow-[inset_0_1px_0_var(--o-line)]">
              <span className="tabular-nums">
                {chips.length
                  ? `${sorted.length} of ${optimisticRows.length} ${view === "ideas" ? "loaded ideas" : "keywords"} match`
                  : view === "ideas"
                    ? `1–${visible.length} of ${formatNumber(Math.max(ideasTotal, optimisticRows.length))}`
                    : nKw(optimisticRows.length)}
              </span>
              {view === "ideas" && (visible.length < sorted.length || (hasMore && !chips.length)) && (
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => {
                    if (visible.length < sorted.length) setShown((n) => n + PAGE);
                    else onLoadMore();
                  }}
                  className={cn(quietSm, "disabled:opacity-50")}
                >
                  {loadingMore ? "Loading…" : "Load more"}
                </button>
              )}
            </div>
          ))}
      </Panel>

      <SelectionDock count={checked.size} onClear={clearChecked}>
        {view === "ideas" && (
          <DockAction onClick={() => save(checkedRows)}>
            <ListPlus />
            Save to list
          </DockAction>
        )}
        {view === "tracked" ? (
          <DockAction onClick={() => untrack(checkedRows)}>
            <Crosshair />
            Stop tracking
          </DockAction>
        ) : (
          <DockAction onClick={() => track(checkedRows)}>
            <Crosshair />
            Track
          </DockAction>
        )}
        {view === "saved" && (
          <DockAction onClick={() => unsave(checkedRows)}>
            <BookmarkSimple />
            Unsave
          </DockAction>
        )}
        {view !== "ideas" && providerConfigured && (
          <DockAction onClick={() => refreshData(checkedRows)}>
            <ArrowClockwise />
            Refresh data
          </DockAction>
        )}
        <DockAction onClick={() => draftBrief(checkedRows)}>
          <FileText />
          Create post brief
        </DockAction>
        <DockAction onClick={() => exportCsv(checkedRows)}>
          <DownloadSimple />
          Export
        </DockAction>
        {view !== "ideas" && (
          <DockAction danger onClick={() => remove(checkedRows)}>
            <Trash />
            Delete
          </DockAction>
        )}
      </SelectionDock>

      <FilterSheet
        open={sheetOpen}
        title={view === "ideas" ? "Filter keyword ideas" : view === "saved" ? "Filter saved keywords" : "Filter tracked keywords"}
        rows={optimisticRows}
        draft={draft}
        onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
        onClose={closeSheet}
        onApply={() => {
          setFilters(draft);
          setSheetOpen(false);
        }}
      />

      {addOpen && (
        <AddKeywordsDialog
          onClose={() => setAddOpen(false)}
          providerConfigured={providerConfigured}
          country={country}
          language={language}
          defaultTrack={view === "tracked"}
        />
      )}
      {brief && <BriefDialog keywords={brief.keywords} text={brief.text} onClose={() => setBrief(null)} />}
    </>
  );
}
