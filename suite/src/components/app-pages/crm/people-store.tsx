"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useOptimistic, useRef, useState, useTransition, type ReactNode } from "react";
import { useToast } from "@/components/app/Toast";
import { deletePeopleAction, updatePersonAction } from "@/app/app/crm/actions";
import {
  COLUMNS,
  listQuery,
  type ColKey,
  type CompanyRef,
  type Filters,
  type ListParams,
  type PeopleList,
  type PersonDetail,
  type PersonPatch,
  type PersonRow,
  type Sort,
  type ViewId,
} from "./model";

export { COLUMNS, STAGE_ORDER, VIEWS } from "./model";
export type { ColKey, Column, ViewId } from "./model";

/** Server data for the people screen (props of the page). */
export type PeopleData = {
  params: ListParams;
  personId: string | null;
  isNew: boolean;
  list: PeopleList;
  detail: PersonDetail | null;
  companies: CompanyRef[];
  owners: string[];
  tags: string[];
  /** Everyone in the workspace (page title count). */
  workspaceTotal: number;
};

type UrlState = { params: ListParams; personId: string | null; isNew: boolean };

type Store = {
  /** Table state, updated optimistically while the server renders the new view. */
  params: ListParams;
  setView: (v: ViewId) => void;
  setQuery: (q: string) => void;
  setSort: (s: Sort) => void;
  setFilters: (f: Filters) => void;
  setPage: (n: number) => void;
  resetView: () => void;
  /** True while a new view/page is loading. */
  loading: boolean;

  rows: PersonRow[];
  total: number;
  stats: PeopleList["stats"];
  workspaceTotal: number;
  companies: CompanyRef[];
  owners: string[];
  tags: string[];

  hidden: ColKey[];
  toggleColumn: (k: ColKey) => void;
  selected: Set<string>;
  setSelected: (s: Set<string>) => void;

  /** Inline edit: optimistic, persisted by a Server Action, reverted with a toast on error. */
  update: (id: string, patch: PersonPatch) => void;
  /** Deletes people (optimistic). Resolves false on error. */
  remove: (ids: string[]) => Promise<boolean>;

  /** Record open in the side panel (`?person=`) and its server detail. */
  activeId: string | null;
  openPerson: (id: string | null) => void;
  detail: PersonDetail | null;
  activePerson: PersonRow | null;
  /** New person dialog (`?new=1`). */
  isNew: boolean;
  setNew: (open: boolean) => void;
  /** Row the table should scroll to and focus once (after create). */
  flashId: string | null;
  setFlashId: (id: string | null) => void;
  /** Shows a created person: resets the view to "All", page 1, and focuses the row. */
  showCreated: (id: string) => void;
};

const Ctx = createContext<Store | null>(null);

export function usePeople(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("usePeople must be used inside <PeopleProvider>");
  return s;
}

type Opt = { patches: Record<string, Partial<PersonRow>>; removed: string[] };
type OptAction = { type: "patch"; id: string; patch: Partial<PersonRow> } | { type: "remove"; ids: string[] };
const EMPTY_OPT: Opt = { patches: {}, removed: [] };

function optReducer(state: Opt, a: OptAction): Opt {
  if (a.type === "remove") return { ...state, removed: [...state.removed, ...a.ids] };
  return { ...state, patches: { ...state.patches, [a.id]: { ...state.patches[a.id], ...a.patch } } };
}

const HIDDEN_KEY = "mrkt.crm.hiddenColumns";

export function PeopleProvider({ data, children }: { data: PeopleData; children: ReactNode }) {
  const router = useRouter();
  const { toast } = useToast();
  const [loading, startNav] = useTransition();
  const [, startEdit] = useTransition();

  /* ------------------------------ URL state ------------------------------ */
  const serverUrl = useMemo<UrlState>(() => ({ params: data.params, personId: data.personId, isNew: data.isNew }), [data.params, data.personId, data.isNew]);
  const [url, setOptimisticUrl] = useOptimistic(serverUrl, (_cur: UrlState, next: UrlState) => next);
  const urlRef = useRef(url);
  useEffect(() => {
    urlRef.current = url;
  }, [url]);

  const navigate = useCallback(
    (patch: Partial<UrlState>) => {
      const next = { ...urlRef.current, ...patch };
      urlRef.current = next;
      const qs = listQuery(next.params, { person: next.personId, new: next.isNew ? "1" : null });
      startNav(() => {
        setOptimisticUrl(next);
        router.replace(qs ? `/app/crm?${qs}` : "/app/crm", { scroll: false });
      });
    },
    [router, setOptimisticUrl],
  );

  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const setParams = useCallback(
    (patch: Partial<ListParams>, opts: { keepSelection?: boolean } = {}) => {
      if (!opts.keepSelection) setSelected(new Set());
      navigate({ params: { ...urlRef.current.params, page: 1, ...patch } });
    },
    [navigate],
  );

  /* ------------------------------ rows ------------------------------ */
  const [opt, addOpt] = useOptimistic<Opt, OptAction>(EMPTY_OPT, optReducer);
  const rows = useMemo(
    () => data.list.rows.filter((r) => !opt.removed.includes(r.id)).map((r) => (opt.patches[r.id] ? { ...r, ...opt.patches[r.id] } : r)),
    [data.list.rows, opt],
  );
  const rowsRef = useRef(rows);
  useEffect(() => {
    rowsRef.current = rows;
  }, [rows]);

  const detail = useMemo<PersonDetail | null>(() => {
    const d = data.detail;
    if (!d) return null;
    if (opt.removed.includes(d.person.id)) return null;
    const patch = opt.patches[d.person.id];
    return patch ? { ...d, person: { ...d.person, ...patch } } : d;
  }, [data.detail, opt]);
  const detailRef = useRef(detail);
  useEffect(() => {
    detailRef.current = detail;
  }, [detail]);

  const companiesRef = useRef(data.companies);
  useEffect(() => {
    companiesRef.current = data.companies;
  }, [data.companies]);

  const update = useCallback(
    (id: string, patch: PersonPatch) => {
      const current = rowsRef.current.find((r) => r.id === id) ?? (detailRef.current?.person.id === id ? detailRef.current.person : undefined);
      if (current) {
        const changed = (Object.keys(patch) as Array<keyof PersonPatch>).some((k) => JSON.stringify(patch[k]) !== JSON.stringify(current[k as keyof PersonRow]));
        if (!changed) return;
      }
      const rowPatch: Partial<PersonRow> = { ...(patch as Partial<PersonRow>) };
      if (patch.companyId !== undefined) rowPatch.company = companiesRef.current.find((c) => c.id === patch.companyId) ?? null;
      startEdit(async () => {
        addOpt({ type: "patch", id, patch: rowPatch });
        const res = await updatePersonAction(id, patch);
        if ("error" in res) toast(res.error);
      });
    },
    [addOpt, toast],
  );

  const remove = useCallback(
    (ids: string[]) =>
      new Promise<boolean>((resolve) => {
        startEdit(async () => {
          addOpt({ type: "remove", ids });
          setSelected((s) => new Set([...s].filter((x) => !ids.includes(x))));
          const res = await deletePeopleAction(ids);
          if ("error" in res) {
            toast(res.error);
            resolve(false);
          } else {
            toast(`Deleted ${res.deleted} ${res.deleted === 1 ? "person" : "people"}`);
            resolve(true);
          }
        });
      }),
    [addOpt, toast],
  );

  /* ------------------------------ columns ------------------------------ */
  const [hidden, setHidden] = useState<ColKey[]>([]);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read a browser-only preference after hydration
      if (Array.isArray(saved)) setHidden(saved.filter((k) => COLUMNS.some((c) => c.key === k && k !== "name")));
    } catch {
      /* ignore */
    }
  }, []);
  const toggleColumn = useCallback((k: ColKey) => {
    setHidden((h) => {
      const next = h.includes(k) ? h.filter((x) => x !== k) : [...h, k];
      try {
        localStorage.setItem(HIDDEN_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const [flashId, setFlashId] = useState<string | null>(null);

  const activeId = url.personId;
  const activePerson = (detail && detail.person.id === activeId ? detail.person : rows.find((r) => r.id === activeId)) ?? null;

  const value: Store = {
    params: url.params,
    setView: (v) => setParams({ view: v }),
    setQuery: (q) => setParams({ q }),
    setSort: (s) => setParams({ sort: s }, { keepSelection: true }),
    setFilters: (f) => setParams({ filters: f }),
    setPage: (n) => setParams({ page: n }, { keepSelection: true }),
    resetView: () => setParams({ view: "all", q: "", sort: null, filters: { stages: [], owners: [] } }),
    loading,
    rows,
    total: data.list.total,
    stats: data.list.stats,
    workspaceTotal: data.workspaceTotal,
    companies: data.companies,
    owners: data.owners,
    tags: data.tags,
    hidden,
    toggleColumn,
    selected,
    setSelected,
    update,
    remove,
    activeId,
    openPerson: (id) => navigate({ personId: id, isNew: false }),
    detail: detail && detail.person.id === activeId ? detail : null,
    activePerson,
    isNew: url.isNew,
    setNew: (open) => navigate({ isNew: open }),
    flashId,
    setFlashId,
    showCreated: (id) => {
      setSelected(new Set());
      setFlashId(id);
      navigate({ params: { view: "all", q: "", sort: null, filters: { stages: [], owners: [] }, page: 1 }, isNew: false, personId: null });
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
