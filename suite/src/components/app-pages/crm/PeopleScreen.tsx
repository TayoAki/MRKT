"use client";

import {
  ArrowDown,
  ArrowUp,
  ArrowsDownUp,
  CaretDown,
  CaretLeft,
  CaretRight,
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
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { PageHead, Panel } from "@/components/app/Panel";
import { DockAction, SelectionDock } from "@/components/app/SelectionDock";
import { useToast } from "@/components/app/Toast";
import { useWorkspace } from "@/components/app/AppShell";
import { Button } from "@/components/ui/Button";
import { Avatar, Kbd } from "@/components/ui/parts";
import { Seg } from "@/components/ui/Seg";
import { cn } from "@/lib/cn";
import { dayLabel } from "@/lib/datetime";
import { formatNumber } from "@/lib/format";
import { sendCampaignToPeopleAction, tagPeopleAction } from "@/app/app/crm/actions";
import { StageTag } from "./fields";
import { useConfirm } from "./Dialog";
import { ImportDialog } from "./ImportDialog";
import { Menu, MenuItem, MenuLabel, MenuSep } from "./Menu";
import { PAGE_SIZE, STAGES, listQuery } from "./model";
import { NewPersonDialog } from "./NewPersonDialog";
import { COLUMNS, PeopleProvider, STAGE_ORDER, VIEWS, usePeople, type PeopleData, type ViewId } from "./people-store";
import { PeopleTable } from "./PeopleTable";
import { RecordPanel } from "./RecordPanel";
import { TagDialog } from "./TagDialog";

function isTyping(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
}

/** CRM people (SITE_SPEC 7.2): Twenty record table, selection dock and record side panel. */
export function PeopleScreen({ data }: { data: PeopleData }) {
  return (
    <PeopleProvider data={data}>
      <PeopleBody />
      <Overlays />
    </PeopleProvider>
  );
}

function PeopleBody() {
  const store = usePeople();
  const { workspaceTotal, selected, setSelected, remove, rows, params, total } = store;
  const router = useRouter();
  const { toast } = useToast();
  const { workspace } = useWorkspace();
  const fileRef = useRef<HTMLInputElement>(null);
  const [importFile, setImportFile] = useState<{ name: string; text: string } | null>(null);
  const [listDialog, setListDialog] = useState<"list" | "campaign" | null>(null);
  const [confirmEl, confirm] = useConfirm();
  const [, startAction] = useTransition();
  const clear = useCallback(() => setSelected(new Set()), [setSelected]);
  const n = selected.size;
  const noun = (k: number) => `${k} ${k === 1 ? "person" : "people"}`;
  const ids = [...selected];
  const selectedRows = rows.filter((r) => selected.has(r.id));
  const commonTag = selectedRows.length === n && n > 0 ? selectedRows[0].tags.find((t) => selectedRows.every((r) => r.tags.includes(t)) && !t.startsWith("Direct-")) : undefined;

  const exportView = () => {
    const qs = listQuery({ ...params, page: 1 });
    // A download link: the route answers with Content-Disposition: attachment, so the page stays.
    Object.assign(document.createElement("a"), { href: `/app/crm/export${qs ? `?${qs}` : ""}`, download: "" }).click();
    toast(`Exporting ${noun(total)}`);
  };

  const exportSelected = async () => {
    const body = new FormData();
    body.set("ids", ids.join(","));
    const qs = listQuery({ ...params, page: 1 });
    try {
      const res = await fetch(`/app/crm/export${qs ? `?${qs}` : ""}`, { method: "POST", body });
      if (!res.ok) throw new Error(await res.text());
      const blob = await res.blob();
      const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "people.csv";
      const href = URL.createObjectURL(blob);
      Object.assign(document.createElement("a"), { href, download: name }).click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
      toast(`Exported ${noun(n)}`);
    } catch {
      toast("Export failed. Try again.");
    }
  };

  const onFile = async (file: File) => {
    if (file.size > 10 * 1024 * 1024) return toast("That file is over 10 MB. Split it and import the parts.");
    try {
      setImportFile({ name: file.name, text: await file.text() });
    } catch {
      toast("MRKT couldn't read that file.");
    }
  };

  return (
    <div className="px-6 pb-8">
      <PageHead
        module="crm"
        title="People"
        count={formatNumber(workspaceTotal)}
        actions={
          <>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv,text/plain"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onFile(f);
                e.target.value = "";
              }}
            />
            <Button variant="raised" size="app" onClick={exportView} disabled={!total} title="Download the current view as CSV">
              <DownloadSimple />
              Export
            </Button>
            <Button variant="raised" size="app" onClick={() => fileRef.current?.click()}>
              <UploadSimple />
              Import
            </Button>
            <Button variant="ink" size="app" onClick={() => store.setNew(true)}>
              <Plus weight="bold" />
              New person
            </Button>
          </>
        }
      />

      <Panel className="overflow-hidden">
        <ViewBar />
        <FilterChips />
        <PeopleTable onOpen={(id) => store.openPerson(id)} onImport={() => fileRef.current?.click()} />
        <Pager />
      </Panel>

      <SelectionDock count={n} onClear={clear}>
        <DockAction onClick={() => setListDialog("list")}>
          <ListPlus />
          <span className="max-sm:hidden">Add to list</span>
        </DockAction>
        <DockAction onClick={() => setListDialog("campaign")}>
          <PaperPlaneTilt />
          <span className="max-sm:hidden">Send campaign</span>
        </DockAction>
        <DockAction onClick={() => void exportSelected()}>
          <DownloadSimple />
          <span className="max-sm:hidden">Export</span>
        </DockAction>
        <DockAction
          danger
          onClick={async () => {
            const ok = await confirm({
              title: `Delete ${noun(n)}?`,
              body: "Their timeline, notes and email history in MRKT are deleted too. Deals stay, without a point of contact. This can't be undone.",
              confirmLabel: "Delete",
              danger: true,
            });
            if (ok) await remove(ids);
          }}
        >
          <Trash />
          <span className="max-sm:hidden">Delete</span>
        </DockAction>
      </SelectionDock>

      {listDialog && (
        <TagDialog
          mode={listDialog}
          count={n}
          tags={store.tags}
          initial={commonTag ?? (listDialog === "campaign" ? `Selected ${dayLabel(new Date(), workspace.timezone)}` : "")}
          onClose={() => setListDialog(null)}
          onSubmit={(tag) =>
            new Promise<string | null>((resolve) => {
              startAction(async () => {
                if (listDialog === "list") {
                  const res = await tagPeopleAction(ids, tag);
                  if ("error" in res) return resolve(res.error);
                  toast(res.added === n ? `Added ${noun(n)} to ${res.tag}` : `Added ${noun(res.added)} to ${res.tag} (${n - res.added} already there)`);
                  setListDialog(null);
                  clear();
                  return resolve(null);
                }
                const res = await sendCampaignToPeopleAction(ids, tag);
                if ("error" in res) return resolve(res.error);
                toast("Campaign draft created");
                resolve(null);
                router.push(`/app/email/compose?id=${res.campaignId}`);
              });
            })
          }
        />
      )}
      {importFile && <ImportDialog file={importFile} onClose={() => setImportFile(null)} />}
      {confirmEl}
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
  const { params, setView, setQuery, setFilters, setSort, hidden, toggleColumn, total, owners, loading } = usePeople();
  const { view, filters, sort } = params;
  // The open menu and the button it hangs from (kept in state, never read from a ref in render).
  const [menu, setMenu] = useState<{ which: Which; el: HTMLElement } | null>(null);
  const open = menu?.which ?? null;
  const toggle = (which: Which) => (el: HTMLElement) => setMenu((m) => (m?.which === which ? null : { which, el }));
  const filterRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const close = useCallback(() => setMenu(null), []);
  const picker = VIEWS.find((v) => v.value === view)!;
  const filterCount = filters.stages.length + filters.owners.length;

  // Search box: local draft, sent to the server after a short pause.
  const [draft, setDraft] = useState(params.q);
  const [seenQ, setSeenQ] = useState(params.q);
  if (params.q !== seenQ) {
    setSeenQ(params.q);
    setDraft(params.q);
  }
  useEffect(() => {
    if (draft.trim() === params.q.trim()) return;
    const t = setTimeout(() => setQuery(draft), 300);
    return () => clearTimeout(t);
  }, [draft, params.q, setQuery]);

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
    <div className="no-scrollbar relative flex h-10 items-center gap-2 overflow-x-auto px-3 shadow-[inset_0_-1px_0_var(--o-line)]">
      {loading && <span aria-hidden className="absolute inset-x-0 bottom-0 h-px origin-left animate-[grow-x_1.2s_var(--ease-snappy)_both] bg-[var(--o-accent)]/60" />}
      <BarButton active={open === "views"} onClick={toggle("views")} className="text-[var(--o-ink)]">
        <ListBullets />
        {picker.picker}
        <span className="font-normal text-[var(--o-ink-3)] tabular-nums">· {formatNumber(total)}</span>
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
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                if (draft) {
                  setDraft("");
                  setQuery("");
                } else e.currentTarget.blur();
              } else if (e.key === "Enter") setQuery(draft);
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
          <div className="max-h-[200px] overflow-y-auto">
            {owners.map((o) => (
              <MenuItem key={o} check="box" checked={filters.owners.includes(o)} onSelect={() => setFilters({ ...filters, owners: toggleIn(filters.owners, o) })}>
                <span className="flex items-center gap-2">
                  <Avatar name={o} size={16} />
                  {o}
                </span>
              </MenuItem>
            ))}
          </div>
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

/** Twenty filter chips row, shown while filters, a sort or a search are active. */
function FilterChips() {
  const { params, setFilters, setSort, setQuery, resetView } = usePeople();
  const { filters, sort, q } = params;
  if (!filters.stages.length && !filters.owners.length && !sort && !q) return null;
  const chip = "inline-flex h-6 shrink-0 items-center gap-1 rounded-[4px] bg-[#edf2fe] pr-1 pl-2 text-[12px] text-[#3a5bc7]";
  const x = (onClick: () => void, label: string) => (
    <button type="button" onClick={onClick} aria-label={`Remove ${label}`} className="grid size-4 place-items-center rounded-[3px] hover:bg-[#3a5bc7]/10">
      <X size={10} weight="bold" />
    </button>
  );
  return (
    <div className="no-scrollbar flex h-8 items-center gap-1.5 overflow-x-auto px-3 shadow-[inset_0_-1px_0_var(--o-line)]">
      {q && (
        <span className={chip}>
          <MagnifyingGlass size={12} />
          <b className="font-medium">“{q}”</b>
          {x(() => setQuery(""), "search")}
        </span>
      )}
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
        onClick={() => resetView()}
        className="ml-auto shrink-0 rounded-[6px] px-1.5 text-[12px] text-[var(--o-ink-3)] hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]"
      >
        Reset
      </button>
    </div>
  );
}

/** "1–50 of 2,184" + previous/next page. */
function Pager() {
  const { params, total, setPage, loading } = usePeople();
  if (!total) return null;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(params.page, pages);
  const from = (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(total, page * PAGE_SIZE);
  const btn =
    "grid size-7 place-items-center rounded-[8px] text-[var(--o-ink-2)] transition-colors hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)] disabled:pointer-events-none disabled:opacity-35";
  return (
    <div className="flex h-10 items-center gap-2 px-3 text-[12px] text-[var(--o-ink-3)] shadow-[inset_0_1px_0_var(--o-line)]">
      <span className="tabular-nums">
        <b className="font-medium text-[var(--o-ink-2)]">
          {formatNumber(from)}–{formatNumber(to)}
        </b>{" "}
        of {formatNumber(total)}
      </span>
      {loading && <span className="text-[var(--o-ink-4)]">Loading…</span>}
      <div className="ml-auto flex items-center gap-1">
        <span className="mr-1 tabular-nums">
          Page {formatNumber(page)} of {formatNumber(pages)}
        </span>
        <button type="button" className={btn} disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page">
          <CaretLeft size={14} />
        </button>
        <button type="button" className={btn} disabled={page >= pages} onClick={() => setPage(page + 1)} aria-label="Next page">
          <CaretRight size={14} />
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* URL-driven overlays: ?person=<id> and ?new=1                         */
/* ------------------------------------------------------------------ */

function Overlays() {
  const { activeId, activePerson, openPerson, isNew, setNew } = usePeople();
  const closePanel = useCallback(() => openPerson(null), [openPerson]);
  const closeNew = useCallback(() => setNew(false), [setNew]);
  return (
    <>
      {activeId && activePerson && <RecordPanel key={activeId} onClose={closePanel} />}
      {isNew && <NewPersonDialog onClose={closeNew} />}
    </>
  );
}
