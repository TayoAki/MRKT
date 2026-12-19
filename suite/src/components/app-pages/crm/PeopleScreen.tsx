"use client";

import {
  ArrowDown,
  ArrowUp,
  ArrowsDownUp,
  CaretDown,
  DownloadSimple,
  Funnel,
  ListBullets,
  ListPlus,
  MagnifyingGlass,
  PaperPlaneTilt,
  Plus,
  SlidersHorizontal,
  Trash,
  UploadSimple,
  X,
} from "@phosphor-icons/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { PageHead, Panel } from "@/components/app/Panel";
import { DockAction, SelectionDock } from "@/components/app/SelectionDock";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { Avatar, Kbd } from "@/components/ui/parts";
import { Seg } from "@/components/ui/Seg";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { OWNERS, STAGES, companyById, fullName } from "@/lib/mock/crm";
import { StageTag } from "./fields";
import { Menu, MenuItem, MenuLabel, MenuSep } from "./Menu";
import { NewPersonDialog } from "./NewPersonDialog";
import { COLUMNS, PeopleProvider, STAGE_ORDER, VIEWS, usePeople, type ViewId } from "./people-store";
import { PeopleTable } from "./PeopleTable";
import { RecordPanel } from "./RecordPanel";

/** Replaces the query string without a navigation (Next.js syncs useSearchParams). */
function setQueryString(qs: string) {
  window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
}

function isTyping(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
}

/** CRM people (SITE_SPEC 7.2): Twenty record table, selection dock and record side panel. */
export function PeopleScreen() {
  return (
    <PeopleProvider>
      <PeopleBody />
      <Suspense fallback={null}>
        <UrlOverlays />
      </Suspense>
    </PeopleProvider>
  );
}

function PeopleBody() {
  const store = usePeople();
  const { total, selected, setSelected, visible, remove } = store;
  const router = useRouter();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const clear = useCallback(() => setSelected(new Set()), [setSelected]);
  const n = selected.size;
  const noun = (k: number) => `${k} ${k === 1 ? "person" : "people"}`;

  const exportCsv = () => {
    const rows = store.people.filter((p) => selected.has(p.id));
    const head = ["Name", "Email", "Company", "Job title", "Stage", "Lifetime value", "Owner"];
    const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    const csv = [head, ...rows.map((p) => [fullName(p), p.email, companyById(p.companyId).name, p.jobTitle, STAGES[p.stage].label, String(p.value), p.owner])]
      .map((r) => r.map(esc).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "people.csv" });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(`Exported ${noun(rows.length)}`);
  };

  return (
    <div className="px-6 pb-8">
      <PageHead
        module="crm"
        title="People"
        count={formatNumber(total)}
        actions={
          <>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) toast(`Importing ${f.name}`);
                e.target.value = "";
              }}
            />
            <Button variant="raised" size="app" onClick={() => fileRef.current?.click()}>
              <UploadSimple />
              Import
            </Button>
            <Button variant="ink" size="app" onClick={() => setQueryString("new=1")}>
              <Plus weight="bold" />
              New person
            </Button>
          </>
        }
      />

      <Panel className="overflow-hidden">
        <ViewBar />
        <FilterChips />
        <PeopleTable onOpen={(id) => setQueryString(`person=${id}`)} />
      </Panel>

      <SelectionDock count={n} onClear={clear}>
        <DockAction onClick={() => toast(`Added ${noun(n)} to Spring launch list`)}>
          <ListPlus />
          <span className="max-sm:hidden">Add to list</span>
        </DockAction>
        <DockAction onClick={() => router.push("/app/email/compose")}>
          <PaperPlaneTilt />
          <span className="max-sm:hidden">Send campaign</span>
        </DockAction>
        <DockAction onClick={exportCsv}>
          <DownloadSimple />
          <span className="max-sm:hidden">Export</span>
        </DockAction>
        <DockAction
          danger
          onClick={() => {
            const ids = [...selected].filter((id) => visible.some((p) => p.id === id) || store.people.some((p) => p.id === id));
            remove(ids);
            toast(`Deleted ${noun(ids.length)}`);
          }}
        >
          <Trash />
          <span className="max-sm:hidden">Delete</span>
        </DockAction>
      </SelectionDock>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* View bar                                                            */
/* ------------------------------------------------------------------ */

function BarButton({
  children,
  onClick,
  active,
  btnRef,
  className,
}: {
  children: ReactNode;
  onClick: (el: HTMLButtonElement) => void;
  active?: boolean;
  btnRef?: React.Ref<HTMLButtonElement>;
  className?: string;
}) {
  return (
    <button
      ref={btnRef}
      type="button"
      onClick={(e) => onClick(e.currentTarget)}
      aria-expanded={active}
      className={cn(
        "flex h-7 shrink-0 items-center gap-1.5 rounded-[8px] px-2 text-[13px] font-medium text-[var(--o-ink-2)] transition-colors hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)] [&_svg]:size-4",
        active && "bg-[var(--o-hover)] text-[var(--o-ink)]",
        className,
      )}
    >
      {children}
    </button>
  );
}

type Which = "views" | "filter" | "sort" | "fields";

function ViewBar() {
  const { view, setView, visible, query, setQuery, filters, setFilters, sort, setSort, hidden, toggleColumn } = usePeople();
  // The open menu and the button it hangs from (kept in state, never read from a ref in render).
  const [menu, setMenu] = useState<{ which: Which; el: HTMLElement } | null>(null);
  const open = menu?.which ?? null;
  const toggle = (which: Which) => (el: HTMLElement) => setMenu((m) => (m?.which === which ? null : { which, el }));
  const filterRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const close = useCallback(() => setMenu(null), []);
  const picker = VIEWS.find((v) => v.value === view)!;
  const filterCount = filters.stages.length + filters.owners.length;

  // F opens the filter menu, / focuses the search (ignored while typing or with a cell focused).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey || document.querySelector("[role=dialog],[role=menu]")) return;
      if ((e.key === "f" || e.key === "F") && filterRef.current) {
        e.preventDefault();
        setMenu({ which: "filter", el: filterRef.current });
      } else if (e.key === "/") {
        e.preventDefault();
        e.stopImmediatePropagation();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const toggleIn = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  return (
    <div className="no-scrollbar flex h-10 items-center gap-2 overflow-x-auto px-3 shadow-[inset_0_-1px_0_var(--o-line)]">
      <BarButton active={open === "views"} onClick={toggle("views")} className="text-[var(--o-ink)]">
        <ListBullets />
        {picker.picker}
        <span className="font-normal text-[var(--o-ink-3)] tabular-nums">· {visible.length}</span>
        <CaretDown size={12} className="!size-3 text-[var(--o-ink-3)]" />
      </BarButton>
      <span aria-hidden className="h-5 w-px shrink-0 bg-[var(--o-line-2)]" />
      <Seg<ViewId> options={VIEWS.map((v) => ({ value: v.value, label: v.label }))} value={view} onChange={setView} ariaLabel="Saved views" className="shrink-0" />

      <div className="ml-auto flex shrink-0 items-center gap-1">
        <BarButton btnRef={filterRef} active={open === "filter" || filterCount > 0} onClick={toggle("filter")}>
          <Funnel />
          Filter
          {filterCount > 0 ? <span className="text-[var(--o-accent)] tabular-nums">{filterCount}</span> : <Kbd>F</Kbd>}
        </BarButton>
        <BarButton active={open === "sort" || !!sort} onClick={toggle("sort")}>
          <ArrowsDownUp />
          Sort
        </BarButton>
        <BarButton active={open === "fields"} onClick={toggle("fields")}>
          <SlidersHorizontal />
          Fields
        </BarButton>
        <label className="relative ml-1 block">
          <MagnifyingGlass size={14} className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-[var(--o-ink-3)]" />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                if (query) setQuery("");
                else e.currentTarget.blur();
              }
            }}
            placeholder="Search people"
            aria-label="Search people"
            className="h-7 w-[200px] rounded-[9px] bg-[var(--o-field)] pr-2 pl-7 text-[13px] text-[var(--o-ink)] shadow-[inset_0_0_0_1px_var(--o-line-2)] outline-none placeholder:text-[var(--o-ink-4)] focus:shadow-[inset_0_0_0_1px_var(--o-accent),0_0_0_3px_var(--o-accent-tint)]"
          />
        </label>
      </div>

      {open === "views" && (
        <Menu anchor={menu!.el} onClose={close} width={220} label="Views">
          <MenuLabel>Views</MenuLabel>
          {VIEWS.map((v) => (
            <MenuItem
              key={v.value}
              checked={view === v.value}
              icon={<ListBullets />}
              onSelect={() => {
                setView(v.value);
                close();
              }}
            >
              {v.picker}
            </MenuItem>
          ))}
        </Menu>
      )}

      {open === "filter" && (
        <Menu anchor={menu!.el} onClose={close} width={240} align="end" label="Filter">
          <MenuLabel>Stage is any of</MenuLabel>
          {STAGE_ORDER.map((s) => (
            <MenuItem key={s} check="box" checked={filters.stages.includes(s)} onSelect={() => setFilters({ ...filters, stages: toggleIn(filters.stages, s) })}>
              <StageTag stage={s} />
            </MenuItem>
          ))}
          <MenuSep />
          <MenuLabel>Owner is any of</MenuLabel>
          {OWNERS.map((o) => (
            <MenuItem key={o} check="box" checked={filters.owners.includes(o)} onSelect={() => setFilters({ ...filters, owners: toggleIn(filters.owners, o) })}>
              <span className="flex items-center gap-2">
                <Avatar name={o} size={16} />
                {o}
              </span>
            </MenuItem>
          ))}
          {filterCount > 0 && (
            <>
              <MenuSep />
              <MenuItem
                icon={<X />}
                onSelect={() => {
                  setFilters({ stages: [], owners: [] });
                  close();
                }}
              >
                Clear filters
              </MenuItem>
            </>
          )}
        </Menu>
      )}

      {open === "sort" && (
        <Menu anchor={menu!.el} onClose={close} width={220} align="end" label="Sort">
          <MenuLabel>Sort by</MenuLabel>
          {COLUMNS.map((c) => {
            const dir = sort?.key === c.key ? sort.dir : null;
            return (
              <MenuItem
                key={c.key}
                checked={!!dir}
                hint={dir ? (dir === "asc" ? <ArrowUp size={12} weight="bold" /> : <ArrowDown size={12} weight="bold" />) : undefined}
                onSelect={() => setSort(dir === "asc" ? { key: c.key, dir: "desc" } : { key: c.key, dir: "asc" })}
              >
                {c.label}
              </MenuItem>
            );
          })}
          {sort && (
            <>
              <MenuSep />
              <MenuItem
                icon={<X />}
                onSelect={() => {
                  setSort(null);
                  close();
                }}
              >
                Remove sort
              </MenuItem>
            </>
          )}
        </Menu>
      )}

      {open === "fields" && (
        <Menu anchor={menu!.el} onClose={close} width={220} align="end" label="Fields">
          <MenuLabel>Visible fields</MenuLabel>
          {COLUMNS.filter((c) => c.key !== "name").map((c) => (
            <MenuItem key={c.key} check="box" checked={!hidden.includes(c.key)} onSelect={() => toggleColumn(c.key)}>
              {c.label}
            </MenuItem>
          ))}
        </Menu>
      )}
    </div>
  );
}

/** Twenty filter chips row, shown while filters are active. */
function FilterChips() {
  const { filters, setFilters, sort, setSort } = usePeople();
  if (!filters.stages.length && !filters.owners.length && !sort) return null;
  const chip = "inline-flex h-6 shrink-0 items-center gap-1 rounded-[4px] bg-[#edf2fe] pr-1 pl-2 text-[12px] text-[#3a5bc7]";
  const x = (onClick: () => void, label: string) => (
    <button type="button" onClick={onClick} aria-label={`Remove ${label}`} className="grid size-4 place-items-center rounded-[3px] hover:bg-[#3a5bc7]/10">
      <X size={10} weight="bold" />
    </button>
  );
  return (
    <div className="no-scrollbar flex h-8 items-center gap-1.5 overflow-x-auto px-3 shadow-[inset_0_-1px_0_var(--o-line)]">
      {sort && (
        <span className={chip}>
          {sort.dir === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />}
          <b className="font-medium">{COLUMNS.find((c) => c.key === sort.key)?.label}</b>
          {x(() => setSort(null), "sort")}
        </span>
      )}
      {filters.stages.length > 0 && (
        <span className={chip}>
          <b className="font-medium">Stage</b> is {filters.stages.map((s) => STAGES[s].label).join(", ")}
          {x(() => setFilters({ ...filters, stages: [] }), "stage filter")}
        </span>
      )}
      {filters.owners.length > 0 && (
        <span className={chip}>
          <b className="font-medium">Owner</b> is {filters.owners.join(", ")}
          {x(() => setFilters({ ...filters, owners: [] }), "owner filter")}
        </span>
      )}
      <button
        type="button"
        onClick={() => {
          setFilters({ stages: [], owners: [] });
          setSort(null);
        }}
        className="ml-auto shrink-0 rounded-[6px] px-1.5 text-[12px] text-[var(--o-ink-3)] hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]"
      >
        Reset
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* URL-driven overlays: ?person=<id> and ?new=1                         */
/* ------------------------------------------------------------------ */

function UrlOverlays() {
  const params = useSearchParams();
  const personId = params.get("person");
  const isNew = params.has("new");
  const { setActiveId, people } = usePeople();

  useEffect(() => {
    setActiveId(personId);
  }, [personId, setActiveId]);

  const closePanel = useCallback(() => setQueryString(""), []);
  const closeNew = useCallback(() => setQueryString(personId ? `person=${personId}` : ""), [personId]);

  return (
    <>
      {personId && people.some((p) => p.id === personId) && (
        <RecordPanel key={personId} id={personId} onClose={closePanel} onNavigate={(id) => setQueryString(`person=${id}`)} />
      )}
      {isNew && <NewPersonDialog onClose={closeNew} />}
    </>
  );
}
