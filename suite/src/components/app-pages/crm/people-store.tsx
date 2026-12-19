"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { COMPANIES, PEOPLE, PEOPLE_TOTAL, STAGES, companyById, fullName, type Person, type Stage } from "@/lib/mock/crm";
import { NOW_ISO, at } from "@/lib/mock/now";
import { formatMoney } from "@/lib/format";

/* ------------------------------------------------------------------ */
/* Columns                                                             */
/* ------------------------------------------------------------------ */

export type ColKey = "name" | "email" | "company" | "jobTitle" | "stage" | "value" | "lastTouch" | "score" | "owner" | "addedAt";
export type ColKind = "text" | "select" | "score" | "readonly";

export type Column = { key: ColKey; label: string; width: number; kind: ColKind; align?: "right" };

/** Twenty record table columns (SITE_SPEC 7.2), widths in px. */
export const COLUMNS: Column[] = [
  { key: "name", label: "Name", width: 220, kind: "text" },
  { key: "email", label: "Email", width: 220, kind: "text" },
  { key: "company", label: "Company", width: 180, kind: "select" },
  { key: "jobTitle", label: "Job title", width: 180, kind: "text" },
  { key: "stage", label: "Stage", width: 130, kind: "select" },
  { key: "value", label: "Lifetime value", width: 130, kind: "text", align: "right" },
  { key: "lastTouch", label: "Last touch", width: 160, kind: "readonly" },
  { key: "score", label: "Score", width: 110, kind: "score" },
  { key: "owner", label: "Owner", width: 150, kind: "select" },
  { key: "addedAt", label: "Added", width: 130, kind: "readonly" },
];

export const STAGE_ORDER: Stage[] = ["lead", "subscriber", "mql", "opportunity", "customer", "churned"];

/* ------------------------------------------------------------------ */
/* Views, sorting, filters                                             */
/* ------------------------------------------------------------------ */

export type ViewId = "all" | "customers" | "leads" | "newsletter";
export const VIEWS: Array<{ value: ViewId; label: string; picker: string }> = [
  { value: "all", label: "All", picker: "All people" },
  { value: "customers", label: "Customers", picker: "Customers" },
  { value: "leads", label: "Leads", picker: "Leads" },
  { value: "newsletter", label: "Newsletter", picker: "Newsletter" },
];

const VIEW_TEST: Record<ViewId, (p: Person) => boolean> = {
  all: () => true,
  customers: (p) => p.stage === "customer",
  leads: (p) => p.stage === "lead" || p.stage === "mql" || p.stage === "opportunity",
  newsletter: (p) => p.stage === "subscriber" || p.tags.includes("Newsletter"),
};

export type Sort = { key: ColKey; dir: "asc" | "desc" } | null;
export type Filters = { stages: Stage[]; owners: string[] };

function sortValue(p: Person, key: ColKey): string | number {
  switch (key) {
    case "name":
      return fullName(p).toLowerCase();
    case "company":
      return companyById(p.companyId).name.toLowerCase();
    case "stage":
      return STAGE_ORDER.indexOf(p.stage);
    case "value":
    case "score":
      return p[key];
    case "lastTouch":
      return p.lastTouch.at;
    default:
      return String(p[key]).toLowerCase();
  }
}

/** Display string of a field, for the timeline diff of edits. */
export function displayValue(p: Person, key: ColKey): string {
  switch (key) {
    case "name":
      return fullName(p).trim() || "Untitled";
    case "company":
      return companyById(p.companyId).name;
    case "stage":
      return STAGES[p.stage].label;
    case "value":
      return p.value ? formatMoney(p.value) : "—";
    case "score":
      return `${p.score} of 5`;
    case "lastTouch":
      return p.lastTouch.label;
    default:
      return String(p[key]) || "—";
  }
}

/* ------------------------------------------------------------------ */
/* Store                                                               */
/* ------------------------------------------------------------------ */

export type Edit = { id: string; field: string; from: string; to: string; at: string };
export type Note = { id: string; body: string; author: string; at: string };

type Store = {
  people: Person[];
  total: number;
  visible: Person[];
  view: ViewId;
  setView: (v: ViewId) => void;
  query: string;
  setQuery: (q: string) => void;
  sort: Sort;
  setSort: (s: Sort) => void;
  filters: Filters;
  setFilters: (f: Filters) => void;
  hidden: ColKey[];
  toggleColumn: (k: ColKey) => void;
  selected: Set<string>;
  setSelected: (s: Set<string>) => void;
  update: (id: string, key: ColKey, patch: Partial<Person>) => void;
  remove: (ids: string[]) => void;
  add: (p: Omit<Person, "id" | "lastTouch" | "addedAt" | "score" | "value" | "tags" | "city" | "country">) => Person;
  edits: Record<string, Edit[]>;
  notes: Record<string, Note[]>;
  addNote: (personId: string, body: string) => void;
  /** Record currently open in the side panel (mirrors `?person=`). */
  activeId: string | null;
  setActiveId: (id: string | null) => void;
  /** Row the table should scroll to and focus once (after create). */
  flashId: string | null;
  setFlashId: (id: string | null) => void;
};

const Ctx = createContext<Store | null>(null);

export function usePeople(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("usePeople must be used inside <PeopleProvider>");
  return s;
}

const SEED_NOTES: Record<string, Note[]> = {
  p1: [
    {
      id: "n1",
      body: "Wants the analytics add-on folded into the annual plan. Security review with Theo next week, then a decision before the holidays.",
      author: "Ana Ruiz",
      at: at(-6, 16, 10),
    },
  ],
};

export function PeopleProvider({ children }: { children: ReactNode }) {
  const [people, setPeople] = useState<Person[]>(PEOPLE);
  const [view, setView] = useState<ViewId>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>(null);
  const [filters, setFilters] = useState<Filters>({ stages: [], owners: [] });
  const [hidden, setHidden] = useState<ColKey[]>([]);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [edits, setEdits] = useState<Record<string, Edit[]>>({});
  const [notes, setNotes] = useState<Record<string, Note[]>>(SEED_NOTES);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);
  const seq = useRef(0);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let rows = people.filter(VIEW_TEST[view]);
    if (filters.stages.length) rows = rows.filter((p) => filters.stages.includes(p.stage));
    if (filters.owners.length) rows = rows.filter((p) => filters.owners.includes(p.owner));
    if (q)
      rows = rows.filter((p) =>
        [fullName(p), p.email, p.jobTitle, companyById(p.companyId).name].some((s) => s.toLowerCase().includes(q)),
      );
    if (sort) {
      const dir = sort.dir === "asc" ? 1 : -1;
      rows = [...rows].sort((a, b) => {
        const x = sortValue(a, sort.key);
        const y = sortValue(b, sort.key);
        return (x < y ? -1 : x > y ? 1 : 0) * dir;
      });
    }
    return rows;
  }, [people, view, query, filters, sort]);

  const peopleRef = useRef(people);
  useEffect(() => {
    peopleRef.current = people;
  }, [people]);

  const update = useCallback((id: string, key: ColKey, patch: Partial<Person>) => {
    const current = peopleRef.current.find((p) => p.id === id);
    if (!current) return;
    const next = { ...current, ...patch };
    const from = displayValue(current, key);
    const to = displayValue(next, key);
    if (from === to) return;
    setPeople((list) => list.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    seq.current += 1;
    const label = COLUMNS.find((c) => c.key === key)?.label ?? key;
    const edit: Edit = { id: `e${seq.current}`, field: label, from, to, at: NOW_ISO };
    setEdits((all) => ({ ...all, [id]: [edit, ...(all[id] ?? [])] }));
  }, []);

  const remove = useCallback((ids: string[]) => {
    const drop = new Set(ids);
    setPeople((list) => list.filter((p) => !drop.has(p.id)));
    setSelected((s) => new Set([...s].filter((id) => !drop.has(id))));
  }, []);

  const add = useCallback<Store["add"]>((input) => {
    seq.current += 1;
    const company = COMPANIES.find((c) => c.id === input.companyId) ?? COMPANIES[0];
    const person: Person = {
      ...input,
      id: `new${seq.current}`,
      value: 0,
      score: 2,
      tags: [],
      city: company.city,
      country: "",
      addedAt: NOW_ISO,
      lastTouch: { module: "crm", label: "Created by Ana Ruiz", at: NOW_ISO },
    };
    setPeople((list) => [person, ...list]);
    return person;
  }, []);

  const addNote = useCallback((personId: string, body: string) => {
    seq.current += 1;
    const note: Note = { id: `n-new${seq.current}`, body, author: "Ana Ruiz", at: NOW_ISO };
    setNotes((all) => ({ ...all, [personId]: [note, ...(all[personId] ?? [])] }));
  }, []);

  const toggleColumn = useCallback((k: ColKey) => {
    setHidden((h) => (h.includes(k) ? h.filter((x) => x !== k) : [...h, k]));
  }, []);

  const value: Store = {
    people,
    total: PEOPLE_TOTAL + (people.length - PEOPLE.length),
    visible,
    view,
    setView,
    query,
    setQuery,
    sort,
    setSort,
    filters,
    setFilters,
    hidden,
    toggleColumn,
    selected,
    setSelected,
    update,
    remove,
    add,
    edits,
    notes,
    addNote,
    activeId,
    setActiveId,
    flashId,
    setFlashId,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

