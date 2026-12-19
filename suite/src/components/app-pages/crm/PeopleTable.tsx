"use client";

import {
  ArrowDown,
  ArrowUp,
  ArrowsOutSimple,
  At,
  Briefcase,
  Buildings,
  Calendar,
  CaretDown,
  CurrencyDollar,
  Plus,
  Star,
  Tag as TagIcon,
  TextAa,
  UserCircle,
  type Icon,
} from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Avatar, Favicon } from "@/components/ui/parts";
import { cn } from "@/lib/cn";
import { formatDate, formatMoney, formatRelative } from "@/lib/format";
import { COMPANIES, OWNERS, companyById, fullName, type Person } from "@/lib/mock/crm";
import { CompanyChip, LinkPill, ModuleTag, StageTag, Stars } from "./fields";
import { Checkbox, Menu, MenuItem, MenuLabel } from "./Menu";
import { COLUMNS, STAGE_ORDER, usePeople, type ColKey, type Column } from "./people-store";

const ICONS: Record<ColKey, Icon> = {
  name: TextAa,
  email: At,
  company: Buildings,
  jobTitle: Briefcase,
  stage: TagIcon,
  value: CurrencyDollar,
  lastTouch: Calendar,
  score: Star,
  owner: UserCircle,
  addedAt: Calendar,
};

type Agg = "count" | "empty" | "notEmpty" | "percentEmpty" | "sum" | "avg" | "min" | "max";
const AGG_LABEL: Record<Agg, string> = {
  count: "Count all",
  empty: "Count empty",
  notEmpty: "Count not empty",
  percentEmpty: "Percent empty",
  sum: "Sum",
  avg: "Average",
  min: "Min",
  max: "Max",
};

function isEmpty(p: Person, key: ColKey): boolean {
  if (key === "value") return !p.value;
  if (key === "name") return !fullName(p).trim();
  if (key === "lastTouch") return !p.lastTouch.at;
  const v = p[key as keyof Person];
  return v === "" || v === null || v === undefined;
}

function textValue(p: Person, key: ColKey): string {
  if (key === "name") return fullName(p).trim();
  if (key === "value") return p.value ? String(p.value) : "";
  return String(p[key as keyof Person] ?? "");
}

function patchFor(key: ColKey, draft: string): Partial<Person> {
  const v = draft.trim();
  if (key === "name") {
    const [first = "", ...rest] = v.split(/\s+/);
    return { firstName: first, lastName: rest.join(" ") };
  }
  if (key === "value") return { value: Math.max(0, Math.round(Number(v.replace(/[^0-9.]/g, "")) || 0)) };
  return { [key]: v } as Partial<Person>;
}

const CELL = "relative h-8 border-r border-b border-[#f1f1f1] px-2 whitespace-nowrap";
const STICKY_SHADOW = "shadow-[4px_0_6px_-4px_rgba(0,0,0,0.12)]";

/**
 * Twenty record table (SITE_SPEC 7.2): 32px rows, sticky header/identifier/footer, cell focus
 * with arrow keys, in-place editing, select menus, sorting, row selection and per-column
 * "Calculate" aggregates.
 */
export function PeopleTable({ onOpen }: { onOpen: (id: string) => void }) {
  const { visible, hidden, selected, setSelected, sort, setSort, update, activeId, flashId, setFilters, setQuery, setView } = usePeople();
  const cols = useMemo(() => COLUMNS.filter((c) => !hidden.includes(c.key)), [hidden]);
  const [rawFocus, setFocus] = useState<{ id: string; col: ColKey } | null>(null);
  const [rawDraft, setDraftState] = useState<string | null>(null);
  // Mirror of the draft so a commit fired twice (Enter, then the input's blur) is a no-op.
  const draftRef = useRef<string | null>(null);
  const setDraft = useCallback((v: string | null) => {
    draftRef.current = v;
    setDraftState(v);
  }, []);
  const [menu, setMenu] = useState<{ id: string; col: ColKey; anchor: HTMLElement } | null>(null);
  const [aggMenu, setAggMenu] = useState<{ col: ColKey; anchor: HTMLElement } | null>(null);
  const [aggs, setAggs] = useState<Partial<Record<ColKey, Agg>>>({ value: "sum" });
  const [scrolled, setScrolled] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  const cellEl = useCallback((id: string, col: ColKey) => boxRef.current?.querySelector<HTMLElement>(`[data-cell="${id}:${col}"]`) ?? null, []);
  const refocus = useCallback(() => boxRef.current?.focus({ preventScroll: true }), []);

  // A freshly created person: focus its name cell (state adjusted during render, React's
  // pattern for reacting to a changed value without an effect).
  const [seenFlash, setSeenFlash] = useState<string | null>(null);
  if (flashId && flashId !== seenFlash && visible.some((p) => p.id === flashId)) {
    setSeenFlash(flashId);
    setFocus({ id: flashId, col: "name" });
  }

  // Focus only counts while its row and column are on screen (filtered, deleted or hidden otherwise).
  const focus = rawFocus && visible.some((p) => p.id === rawFocus.id) && cols.some((c) => c.key === rawFocus.col) ? rawFocus : null;
  const draft = focus ? rawDraft : null;

  // Keep the focused cell in view (scroll margins clear the sticky header, footer and name column).
  useEffect(() => {
    if (focus) cellEl(focus.id, focus.col)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [focus?.id, focus?.col, cellEl]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (seenFlash) refocus();
  }, [seenFlash, refocus]);

  const person = (id: string) => visible.find((p) => p.id === id);

  const commit = () => {
    const d = draftRef.current;
    if (!focus || d === null) return;
    setDraft(null);
    const p = person(focus.id);
    if (p) update(p.id, focus.col, patchFor(focus.col, d));
  };

  const activate = (id: string, col: Column) => {
    const p = person(id);
    if (!p) return;
    if (col.kind === "text") setDraft(textValue(p, col.key));
    else if (col.kind === "select") {
      const anchor = cellEl(id, col.key);
      if (anchor) setMenu({ id, col: col.key, anchor });
    }
  };

  const move = (dr: number, dc: number) => {
    if (!focus) return;
    const r = visible.findIndex((p) => p.id === focus.id);
    const c = cols.findIndex((x) => x.key === focus.col);
    const nr = Math.max(0, Math.min(visible.length - 1, r + dr));
    const nc = Math.max(0, Math.min(cols.length - 1, c + dc));
    setFocus({ id: visible[nr].id, col: cols[nc].key });
  };

  const toggleRow = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!focus || draft !== null || menu || e.target !== boxRef.current) return;
    const col = cols.find((c) => c.key === focus.col);
    const p = person(focus.id);
    if (!col || !p) return;
    let handled = true;
    switch (e.key) {
      case "ArrowUp":
        move(-1, 0);
        break;
      case "ArrowDown":
        move(1, 0);
        break;
      case "ArrowLeft":
        move(0, -1);
        break;
      case "ArrowRight":
        move(0, 1);
        break;
      case "Tab":
        move(0, e.shiftKey ? -1 : 1);
        break;
      case "Enter":
        activate(p.id, col);
        break;
      case " ":
        toggleRow(p.id);
        break;
      case "Backspace":
      case "Delete":
        if (col.kind === "text") update(p.id, col.key, patchFor(col.key, ""));
        break;
      case "Escape":
        setFocus(null);
        handled = false; // let Esc also reach the selection dock
        break;
      default:
        if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
          if (col.kind === "text") setDraft(e.key);
          else if (col.kind === "score" && /[1-5]/.test(e.key)) update(p.id, "score", { score: Number(e.key) });
        } else handled = false;
    }
    if (handled) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const allChecked = visible.length > 0 && visible.every((p) => selected.has(p.id));
  const someChecked = !allChecked && visible.some((p) => selected.has(p.id));

  const aggregate = (key: ColKey, agg: Agg): string => {
    const n = visible.length;
    const nums = visible.map((p) => (key === "score" ? p.score : p.value));
    switch (agg) {
      case "count":
        return String(n);
      case "empty":
        return String(visible.filter((p) => isEmpty(p, key)).length);
      case "notEmpty":
        return String(visible.filter((p) => !isEmpty(p, key)).length);
      case "percentEmpty":
        return n ? `${Math.round((visible.filter((p) => isEmpty(p, key)).length / n) * 100)}%` : "0%";
      case "sum": {
        const s = nums.reduce((a, b) => a + b, 0);
        return key === "value" ? formatMoney(s) : String(s);
      }
      case "avg": {
        const a = n ? nums.reduce((x, y) => x + y, 0) / n : 0;
        return key === "value" ? formatMoney(a) : a.toFixed(1);
      }
      case "min":
      case "max": {
        const v = n ? Math[agg](...nums) : 0;
        return key === "value" ? formatMoney(v) : String(v);
      }
    }
  };

  const tableWidth = 28 + cols.reduce((s, c) => s + c.width, 0) + 32;

  return (
    <>
      <div
        ref={boxRef}
        tabIndex={0}
        role="grid"
        aria-label="People"
        aria-rowcount={visible.length}
        onKeyDown={onKeyDown}
        onScroll={(e) => {
          const s = e.currentTarget.scrollLeft > 0;
          if (s !== scrolled) setScrolled(s);
        }}
        className="relative max-h-[calc(100dvh-244px)] min-h-[200px] overflow-auto overscroll-x-contain outline-none"
      >
        <table className="w-full table-fixed border-separate border-spacing-0 text-[13px] text-[#333]" style={{ minWidth: tableWidth }}>
          <colgroup>
            <col style={{ width: 28 }} />
            {cols.map((c) => (
              <col key={c.key} style={{ width: c.width }} />
            ))}
            <col style={{ width: 32 }} />
            <col />
          </colgroup>
          <thead>
            <tr className="h-8">
              <th className="sticky top-0 left-0 z-[3] border-b border-[#f1f1f1] bg-white p-0">
                <button
                  type="button"
                  aria-label={allChecked ? "Deselect all" : "Select all"}
                  onClick={() => setSelected(allChecked ? new Set() : new Set(visible.map((p) => p.id)))}
                  className="grid h-8 w-full place-items-center"
                >
                  <Checkbox checked={allChecked} indeterminate={someChecked} />
                </button>
              </th>
              {cols.map((c) => {
                const I = ICONS[c.key];
                const sorted = sort?.key === c.key ? sort.dir : null;
                return (
                  <th
                    key={c.key}
                    aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}
                    className={cn(
                      "sticky top-0 z-[2] h-8 border-r border-b border-[#f1f1f1] bg-white p-0 text-left font-medium whitespace-nowrap text-[#999] hover:bg-[#fcfcfc]",
                      c.key === "name" && cn("left-[28px] z-[3]", scrolled && STICKY_SHADOW),
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setSort(sorted === null ? { key: c.key, dir: "asc" } : sorted === "asc" ? { key: c.key, dir: "desc" } : null)}
                      className={cn("flex h-8 w-full items-center gap-1 px-2", c.align === "right" && "justify-end")}
                      title={`Sort by ${c.label.toLowerCase()}`}
                    >
                      <I size={16} className="shrink-0" />
                      <span className={cn("truncate", sorted && "text-[#666]")}>{c.label}</span>
                      {sorted && (sorted === "asc" ? <ArrowUp size={12} weight="bold" className="shrink-0 text-[#666]" /> : <ArrowDown size={12} weight="bold" className="shrink-0 text-[#666]" />)}
                    </button>
                  </th>
                );
              })}
              <th className="sticky top-0 z-[2] border-r border-b border-[#f1f1f1] bg-white p-0">
                <span className="grid h-8 place-items-center text-[#999]" title="Add a field">
                  <Plus size={16} />
                </span>
              </th>
              <th className="sticky top-0 z-[2] border-b border-[#f1f1f1] bg-white" />
            </tr>
          </thead>

          <tbody>
            {visible.map((p, ri) => {
              const isSel = selected.has(p.id);
              const isActive = activeId === p.id;
              const rowBg = isSel || isActive ? "bg-[#f7f9ff]" : "bg-white group-hover/row:bg-[#fcfcfc]";
              const company = companyById(p.companyId);
              return (
                <tr key={p.id} className="group/row h-8" aria-rowindex={ri + 1} aria-selected={isSel}>
                  <td className={cn("sticky left-0 z-[1] border-b border-[#f1f1f1] p-0", rowBg)}>
                    <button type="button" aria-label={`Select ${fullName(p)}`} onClick={() => toggleRow(p.id)} className="grid h-8 w-full place-items-center">
                      <Checkbox checked={isSel} />
                    </button>
                  </td>
                  {cols.map((c) => {
                    const focused = focus?.id === p.id && focus.col === c.key;
                    const editingHere = focused && draft !== null;
                    return (
                      <td
                        key={c.key}
                        data-cell={`${p.id}:${c.key}`}
                        onClick={() => {
                          if (focused && c.kind === "select") activate(p.id, c);
                          setFocus({ id: p.id, col: c.key });
                          refocus();
                        }}
                        onDoubleClick={() => activate(p.id, c)}
                        className={cn(
                          CELL,
                          rowBg,
                          "cursor-default scroll-mt-8 scroll-mb-8",
                          c.key === "name" ? cn("sticky left-[28px] z-[1]", scrolled && STICKY_SHADOW) : "scroll-ml-[248px]",
                          c.align === "right" && "text-right",
                        )}
                      >
                        <div className="flex h-8 min-w-0 items-center">
                          <CellView person={p} col={c.key} companyName={company.name} onOpen={onOpen} onScore={(n) => update(p.id, "score", { score: n })} />
                        </div>
                        {focused && !editingHere && <span aria-hidden className="pointer-events-none absolute inset-0 z-[1] rounded outline outline-1 -outline-offset-1 outline-[#8da4ef]" />}
                        {editingHere && (
                          <input
                            autoFocus
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            onBlur={commit}
                            onKeyDown={(e) => {
                              e.stopPropagation();
                              if (e.key === "Enter") {
                                e.preventDefault();
                                commit();
                                refocus();
                              } else if (e.key === "Escape") {
                                e.preventDefault();
                                setDraft(null);
                                refocus();
                              } else if (e.key === "Tab") {
                                e.preventDefault();
                                commit();
                                move(0, e.shiftKey ? -1 : 1);
                                refocus();
                              }
                            }}
                            inputMode={c.key === "value" ? "numeric" : undefined}
                            aria-label={c.label}
                            className={cn(
                              "absolute inset-0 z-[2] w-[calc(100%+2px)] rounded bg-white px-2 text-[13px] text-[#333] shadow-[0_2px_4px_rgba(0,0,0,.08)] outline outline-1 outline-[#8da4ef]",
                              c.align === "right" && "text-right",
                            )}
                          />
                        )}
                      </td>
                    );
                  })}
                  <td className={cn(CELL, rowBg)} />
                  <td className={cn("border-b border-[#f1f1f1]", rowBg)} />
                </tr>
              );
            })}
            {visible.length === 0 && (
              <tr>
                <td colSpan={cols.length + 3} className="h-40 border-b border-[#f1f1f1] bg-white">
                  <div className="sticky left-0 w-[min(100%,480px)] px-5">
                    <p className="text-[13px] font-semibold text-[var(--o-ink)]">No people in this view</p>
                    <p className="mt-1 text-[13px] text-[var(--o-ink-2)]">Try another view, or clear the search and filters.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setFilters({ stages: [], owners: [] });
                        setQuery("");
                        setView("all");
                      }}
                      className="mt-3 h-7 rounded-[8px] bg-[var(--o-raised)] px-2.5 text-[0.8rem] font-medium shadow-[var(--sh-o-raised)] hover:bg-white"
                    >
                      Show all people
                    </button>
                  </div>
                </td>
              </tr>
            )}
          </tbody>

          <tfoot>
            <tr className="h-8 text-[12px] text-[#999]">
              <td className="sticky bottom-0 left-0 z-[3] border-t border-[#f1f1f1] bg-white" />
              {cols.map((c) => {
                const agg = aggs[c.key];
                return (
                  <td
                    key={c.key}
                    className={cn(
                      "group/calc sticky bottom-0 z-[2] h-8 border-t border-r border-[#f1f1f1] bg-white p-0 whitespace-nowrap",
                      c.key === "name" && cn("left-[28px] z-[3]", scrolled && STICKY_SHADOW),
                    )}
                  >
                    {c.key === "name" ? (
                      <span className="flex h-8 items-center px-2 tabular-nums">
                        {visible.length} {visible.length === 1 ? "person" : "people"}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => setAggMenu({ col: c.key, anchor: e.currentTarget })}
                        className={cn("flex h-8 w-full items-center gap-1 px-2 hover:bg-[#fcfcfc]", c.align === "right" && "justify-end")}
                      >
                        {agg ? (
                          <>
                            <span>{AGG_LABEL[agg]}</span>
                            <span className="text-[#333] tabular-nums">{aggregate(c.key, agg)}</span>
                          </>
                        ) : (
                          <span className="flex items-center gap-1 opacity-0 transition-opacity group-hover/calc:opacity-100">
                            Calculate <CaretDown size={12} />
                          </span>
                        )}
                      </button>
                    )}
                  </td>
                );
              })}
              <td className="sticky bottom-0 z-[2] border-t border-r border-[#f1f1f1] bg-white" />
              <td className="sticky bottom-0 z-[2] border-t border-[#f1f1f1] bg-white" />
            </tr>
          </tfoot>
        </table>
      </div>

      {menu && (
        <SelectMenu
          menu={menu}
          person={person(menu.id)}
          onClose={() => {
            setMenu(null);
            refocus();
          }}
          onPick={(patch) => {
            update(menu.id, menu.col, patch);
            setMenu(null);
            refocus();
          }}
        />
      )}

      {aggMenu && (
        <Menu anchor={aggMenu.anchor} onClose={() => setAggMenu(null)} width={180} label="Calculate">
          <MenuLabel>Calculate</MenuLabel>
          {(["count", "empty", "notEmpty", "percentEmpty", ...(aggMenu.col === "value" || aggMenu.col === "score" ? ["sum", "avg", "min", "max"] : [])] as Agg[]).map((a) => (
            <MenuItem
              key={a}
              checked={aggs[aggMenu.col] === a}
              onSelect={() => {
                setAggs((x) => ({ ...x, [aggMenu.col]: x[aggMenu.col] === a ? undefined : a }));
                setAggMenu(null);
              }}
            >
              {AGG_LABEL[a]}
            </MenuItem>
          ))}
        </Menu>
      )}
    </>
  );
}

/** Read-only rendering of one cell (SITE_SPEC 7.2 field displays). */
function CellView({
  person: p,
  col,
  companyName,
  onOpen,
  onScore,
}: {
  person: Person;
  col: ColKey;
  companyName: string;
  onOpen: (id: string) => void;
  onScore: (n: number) => void;
}) {
  switch (col) {
    case "name": {
      const name = fullName(p).trim();
      return (
        <>
          <Avatar name={name || "?"} size={14} />
          <span className={cn("ml-1.5 min-w-0 flex-1 truncate font-medium", !name && "font-normal text-[#b3b3b3]")}>{name || "Untitled"}</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpen(p.id);
            }}
            className="invisible ml-1 flex h-6 shrink-0 items-center gap-1 rounded-[4px] bg-white px-1.5 text-[12px] font-medium text-[#666] shadow-[0_0_0_1px_#ebebeb] group-hover/row:visible hover:bg-[#fcfcfc] hover:text-[#333]"
          >
            <ArrowsOutSimple size={14} />
            Open
          </button>
        </>
      );
    }
    case "email":
      return p.email ? <LinkPill>{p.email}</LinkPill> : null;
    case "company":
      return <CompanyChip company={companyById(p.companyId)} />;
    case "jobTitle":
      return <span className="truncate">{p.jobTitle}</span>;
    case "stage":
      return <StageTag stage={p.stage} />;
    case "value":
      return <span className="w-full truncate text-right tabular-nums">{p.value ? formatMoney(p.value) : ""}</span>;
    case "lastTouch":
      return (
        <span className="flex min-w-0 items-center gap-1.5" title={`${p.lastTouch.label} · ${companyName}`}>
          <ModuleTag module={p.lastTouch.module} className="shrink-0" />
          <span className="truncate text-[#666]">{formatRelative(p.lastTouch.at)}</span>
        </span>
      );
    case "score":
      return <Stars value={p.score} onPick={onScore} />;
    case "owner":
      return (
        <span className="flex min-w-0 items-center gap-1.5">
          <Avatar name={p.owner} size={16} />
          <span className="truncate">{p.owner.split(" ")[0]}</span>
        </span>
      );
    case "addedAt":
      return <span className="truncate text-[#666] tabular-nums">{formatDate(p.addedAt)}</span>;
  }
}

function SelectMenu({
  menu,
  person: p,
  onClose,
  onPick,
}: {
  menu: { col: ColKey; anchor: HTMLElement };
  person: Person | undefined;
  onClose: () => void;
  onPick: (patch: Partial<Person>) => void;
}) {
  if (!p) return null;
  const width = Math.max(menu.anchor.offsetWidth, 200);
  return (
    <Menu anchor={menu.anchor} onClose={onClose} width={width} label={menu.col}>
      {menu.col === "stage" &&
        STAGE_ORDER.map((s) => (
          <MenuItem key={s} checked={p.stage === s} onSelect={() => onPick({ stage: s })}>
            <StageTag stage={s} />
          </MenuItem>
        ))}
      {menu.col === "owner" &&
        OWNERS.map((o) => (
          <MenuItem key={o} checked={p.owner === o} icon={<Avatar name={o} size={16} />} onSelect={() => onPick({ owner: o })}>
            {o}
          </MenuItem>
        ))}
      {menu.col === "company" && (
        <div className="max-h-[280px] overflow-y-auto" style={{ scrollbarWidth: "thin" } as CSSProperties}>
          {COMPANIES.map((c) => (
            <MenuItem key={c.id} checked={p.companyId === c.id} icon={<Favicon domain={c.domain} size={14} />} onSelect={() => onPick({ companyId: c.id })}>
              {c.name}
            </MenuItem>
          ))}
        </div>
      )}
    </Menu>
  );
}

