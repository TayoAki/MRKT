"use client";

import { BookmarkSimple, CaretDown, DownloadSimple, FileText, FunnelSimple, ListPlus, MagnifyingGlass, X } from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { competitionBand, KEYWORD_IDEAS_TOTAL, type KeywordRow } from "@/lib/mock/keywords";
import { EmptyState, Panel } from "@/components/app/Panel";
import { DockAction, SelectionDock } from "@/components/app/SelectionDock";
import { useToast } from "@/components/app/Toast";
import { Kbd } from "@/components/ui/parts";
import { applyFilters, clearChip, EMPTY_FILTERS, filterChips, FilterSheet, type KeywordFilters } from "./FilterSheet";
import { ariaSort, Checkbox, copyText, Difficulty, IntentLabel, MenuButton, quietSm, raised, SortHeader } from "./optic";

/* SITE_SPEC 7.10 results panel: Optic DataGrid (research/openseo.md §6.8) + selection dock + filter sheet. */

type SortField = "keyword" | "volume" | "kd" | "cpc" | "competition";

/**
 * Column template, dropped by container width like OpenSEO's `@container` rules:
 * ≥760px all columns; 520–760 drops CPC + Competition; <520 also drops Intent + actions.
 */
const GRID =
  "[--cols:36px_minmax(200px,1fr)_96px_124px_84px_108px_140px_72px] @max-[760px]:[--cols:36px_minmax(160px,1fr)_88px_108px_128px_64px] @max-[520px]:[--cols:36px_minmax(0,1fr)_72px_84px]";
const ROW = "grid grid-cols-[var(--cols)] items-center px-2";
const DROP_MD = "@max-[760px]:hidden";
const DROP_SM = "@max-[520px]:hidden";

function sortRows(rows: KeywordRow[], field: SortField, dir: "asc" | "desc"): KeywordRow[] {
  const sign = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (field === "keyword") return sign * a.keyword.localeCompare(b.keyword);
    return sign * (a[field] - b[field]) || a.keyword.localeCompare(b.keyword);
  });
}

function isTyping(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
}

export function KeywordIdeas({
  rows,
  currentId,
  onCurrent,
  onResearch,
}: {
  rows: KeywordRow[];
  currentId: string;
  onCurrent: (row: KeywordRow) => void;
  onResearch: (keyword: string) => void;
}) {
  const { toast } = useToast();
  const [sortField, setSortField] = useState<SortField>("volume");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [checked, setChecked] = useState<Set<string>>(() => new Set());
  const [filters, setFilters] = useState<KeywordFilters>(EMPTY_FILTERS);
  const [draft, setDraft] = useState<KeywordFilters>(EMPTY_FILTERS);
  const [sheetOpen, setSheetOpen] = useState(false);
  const anchor = useRef<string | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  const visible = useMemo(() => sortRows(applyFilters(rows, filters), sortField, sortDir), [rows, filters, sortField, sortDir]);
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
      setSortDir(field === "keyword" ? "asc" : "desc");
    }
  };

  const toggleRow = (id: string, next: boolean, shift: boolean) => {
    const from = anchor.current;
    anchor.current = id;
    setChecked((prev) => {
      const s = new Set(prev);
      if (shift && from) {
        const ids = visible.map((r) => r.id);
        const a = ids.indexOf(from);
        const b = ids.indexOf(id);
        if (a >= 0 && b >= 0) {
          for (const rid of ids.slice(Math.min(a, b), Math.max(a, b) + 1)) {
            if (next) s.add(rid);
            else s.delete(rid);
          }
          return s;
        }
      }
      if (next) s.add(id);
      else s.delete(id);
      return s;
    });
  };

  const allChecked = visible.length > 0 && visible.every((r) => checked.has(r.id));
  const someChecked = !allChecked && visible.some((r) => checked.has(r.id));
  const clearChecked = useCallback(() => setChecked(new Set()), []);
  const checkedRows = rows.filter((r) => checked.has(r.id));

  const focusRow = (index: number) => {
    const row = visible[index];
    if (!row) return;
    onCurrent(row);
    bodyRef.current?.querySelector<HTMLElement>(`[data-row="${row.id}"]`)?.focus();
  };

  const currentIndex = visible.findIndex((r) => r.id === currentId);

  const exportCsv = (list: KeywordRow[]) => {
    const csv = ["keyword,volume,difficulty,cpc,competition,intent", ...list.map((r) => `${r.keyword},${r.volume},${r.kd},${r.cpc},${r.competition},${r.intent}`)].join("\n");
    void copyText(csv);
    toast(`Copied ${list.length} keywords as CSV`);
  };

  return (
    <>
      <Panel className="mt-4 overflow-clip">
        <div className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3">
          <h2 className="text-[15px] font-semibold text-[var(--o-ink)]">
            Keyword ideas <span className="ml-1.5 font-normal text-[var(--o-ink-3)] tabular-nums">{KEYWORD_IDEAS_TOTAL}</span>
          </h2>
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
          <div className="ml-auto">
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
                { value: "csv", label: "Copy as CSV", hint: `${visible.length} rows` },
                { value: "list", label: "Copy keyword list" },
              ]}
              onSelect={(v) => {
                if (v === "csv") exportCsv(visible);
                else {
                  void copyText(visible.map((r) => r.keyword).join("\n"));
                  toast(`Copied ${visible.length} keywords`);
                }
              }}
            />
          </div>
        </div>

        <div className="@container">
          <div role="grid" aria-label="Keyword ideas" aria-rowcount={visible.length + 1} className={cn(GRID, "text-[13px]")}>
            <div role="row" className={cn(ROW, "h-9 shadow-[inset_0_1px_0_var(--o-line),inset_0_-1px_0_var(--o-line)]")}>
              <span role="columnheader" className="flex items-center pr-2 pl-3">
                <Checkbox
                  label="Select all keywords"
                  checked={allChecked}
                  indeterminate={someChecked}
                  onChange={() => setChecked(allChecked ? new Set() : new Set(visible.map((r) => r.id)))}
                />
              </span>
              <span role="columnheader" aria-sort={ariaSort(sortField === "keyword", sortDir)}>
                <SortHeader label="Keyword" sorted={sortField === "keyword"} dir={sortDir} onClick={() => toggleSort("keyword")} />
              </span>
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
              <span role="columnheader" aria-label="Actions" className={DROP_SM} />
            </div>

            <div ref={bodyRef} role="rowgroup">
              {visible.map((r, i) => {
                const isCurrent = r.id === currentId;
                const isChecked = checked.has(r.id);
                const afterCurrent = i > 0 && visible[i - 1].id === currentId;
                return (
                  <div
                    key={r.id}
                    role="row"
                    data-row={r.id}
                    aria-current={isCurrent || undefined}
                    aria-selected={isChecked}
                    tabIndex={isCurrent || (currentIndex < 0 && i === 0) ? 0 : -1}
                    onClick={() => onCurrent(r)}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                        e.preventDefault();
                        focusRow(Math.max(0, Math.min(visible.length - 1, i + (e.key === "ArrowDown" ? 1 : -1))));
                      } else if (e.key === " ") {
                        e.preventDefault();
                        toggleRow(r.id, !isChecked, e.shiftKey);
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
                      <Checkbox
                        label={`Select ${r.keyword}`}
                        checked={isChecked}
                        onChange={(next, e) => toggleRow(r.id, next, e.shiftKey)}
                      />
                    </span>
                    <span role="gridcell" className="relative min-w-0 truncate px-3 font-medium text-[var(--o-ink)]">
                      {r.keyword}
                    </span>
                    <span role="gridcell" className="relative px-3 text-right tabular-nums">
                      {formatNumber(r.volume)}
                    </span>
                    <span role="gridcell" className="relative px-3">
                      <Difficulty kd={r.kd} />
                    </span>
                    <span role="gridcell" className={cn("relative px-3 text-right tabular-nums", DROP_MD)}>
                      ${r.cpc.toFixed(2)}
                    </span>
                    <span role="gridcell" className={cn("relative px-3 text-right tabular-nums", DROP_MD)} title={competitionBand(r.competition)}>
                      {r.competition.toFixed(2)}
                    </span>
                    <span role="gridcell" className={cn("relative min-w-0 px-3", DROP_SM)}>
                      <IntentLabel intent={r.intent} />
                    </span>
                    <span
                      role="gridcell"
                      className={cn(
                        "relative flex justify-end gap-0.5 pr-1 opacity-0 transition-opacity duration-100 group-hover/row:opacity-100 group-focus-within/row:opacity-100",
                        isCurrent && "opacity-100",
                        DROP_SM,
                      )}
                    >
                      <button
                        type="button"
                        title="Research this keyword"
                        aria-label={`Research ${r.keyword}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onResearch(r.keyword);
                        }}
                        className="grid size-7 place-items-center rounded-[8px] text-[var(--o-ink-3)] hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]"
                      >
                        <MagnifyingGlass size={15} />
                      </button>
                      <button
                        type="button"
                        title="Save keyword"
                        aria-label={`Save ${r.keyword}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toast(`Saved “${r.keyword}” to Saved keywords`);
                        }}
                        className="grid size-7 place-items-center rounded-[8px] text-[var(--o-ink-3)] hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]"
                      >
                        <BookmarkSimple size={15} />
                      </button>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="shadow-[inset_0_1px_0_var(--o-line)]">
            <EmptyState
              icon={<FunnelSimple />}
              title="No keyword ideas match these filters"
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
              {chips.length ? `${visible.length} of ${rows.length} loaded ideas match` : `1–${visible.length} of ${formatNumber(KEYWORD_IDEAS_TOTAL)}`}
            </span>
            <button type="button" onClick={() => toast("Loading the next 20 keyword ideas")} className={quietSm}>
              Load more
            </button>
          </div>
        )}
      </Panel>

      <SelectionDock count={checked.size} onClear={clearChecked}>
        <DockAction onClick={() => toast(`Saved ${checked.size} keywords to Saved keywords`)}>
          <ListPlus />
          Save to list
        </DockAction>
        <DockAction onClick={() => toast(`Post brief drafted from ${checked.size} keywords`)}>
          <FileText />
          Create post brief
        </DockAction>
        <DockAction onClick={() => exportCsv(checkedRows)}>
          <DownloadSimple />
          Export
        </DockAction>
      </SelectionDock>

      <FilterSheet
        open={sheetOpen}
        rows={rows}
        draft={draft}
        onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
        onClose={closeSheet}
        onApply={() => {
          setFilters(draft);
          setSheetOpen(false);
        }}
      />
    </>
  );
}

