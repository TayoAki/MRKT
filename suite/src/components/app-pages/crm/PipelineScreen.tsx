"use client";

import { Buildings, CalendarBlank, CurrencyDollar, DotsThree, Kanban, Plus, Prohibit, Star, Tag as TagIcon, TextAa, Trash, Trophy, User, type Icon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useOptimistic, useRef, useState, useTransition, type DragEvent, type ReactNode } from "react";
import { useWorkspace } from "@/components/app/AppShell";
import { EmptyState, PageHead } from "@/components/app/Panel";
import { DockAction, SelectionDock } from "@/components/app/SelectionDock";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { Favicon, Tag } from "@/components/ui/parts";
import { Seg } from "@/components/ui/Seg";
import { cn } from "@/lib/cn";
import { dateLabel } from "@/lib/datetime";
import { formatMoney } from "@/lib/format";
import { createDealAction, deleteDealsAction, moveDealAction, reorderDealsAction, setDealsStageAction, updateDealAction } from "@/app/app/crm/pipeline/actions";
import { DealDialog, type DealInput } from "./DealDialog";
import { useConfirm } from "./Dialog";
import { CompanyChip, PersonChip, Stars } from "./fields";
import { Checkbox, Menu, MenuItem, MenuLabel } from "./Menu";
import { DEAL_STAGES, dealStageLabel, isOpenDeal, type CompanyRef, type DealRow, type DealStage } from "./model";

type Mode = "board" | "table";
type Over = { stage: DealStage; index: number } | null;
type SortBy = "amount" | "close" | "probability";

type Opt =
  | { type: "move"; id: string; stage: DealStage; position: number }
  | { type: "patch"; id: string; patch: Partial<DealRow> }
  | { type: "remove"; ids: string[] }
  | { type: "add"; deal: DealRow }
  | { type: "order"; positions: Record<string, number> };

function reduce(list: DealRow[], a: Opt): DealRow[] {
  switch (a.type) {
    case "move":
      return list.map((d) => (d.id === a.id ? { ...d, stage: a.stage, position: a.position, probability: a.stage === "won" ? 5 : d.probability } : d));
    case "patch":
      return list.map((d) => (d.id === a.id ? { ...d, ...a.patch } : d));
    case "remove":
      return list.filter((d) => !a.ids.includes(d.id));
    case "add":
      return [a.deal, ...list];
    case "order":
      return list.map((d) => (a.positions[d.id] !== undefined ? { ...d, position: a.positions[d.id] } : d));
  }
}

const byPosition = (a: DealRow, b: DealRow) => a.position - b.position;

export type PipelineData = { deals: DealRow[]; companies: CompanyRef[]; owners: string[]; dealId: string | null; isNew: boolean };

/** CRM pipeline (SITE_SPEC 7.3): Twenty kanban with native HTML5 drag and drop, backed by `deals`. */
export function PipelineScreen({ data }: { data: PipelineData }) {
  const router = useRouter();
  const { toast } = useToast();
  const [deals, apply] = useOptimistic(data.deals, reduce);
  const [, start] = useTransition();
  const [mode, setMode] = useState<Mode>("board");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [creating, setCreating] = useState<DealStage | null>(null);
  const [dialog, setDialog] = useState<{ deal: DealRow | null; stage?: DealStage } | null>(() =>
    data.isNew ? { deal: null } : null,
  );
  const [confirmEl, confirm] = useConfirm();
  const seq = useRef(0);

  // `?deal=<id>` (from a person's Deals tab) opens that deal once it's known.
  const [seenDeal, setSeenDeal] = useState<string | null>(null);
  if (data.dealId && data.dealId !== seenDeal) {
    setSeenDeal(data.dealId);
    const d = data.deals.find((x) => x.id === data.dealId);
    if (d) setDialog({ deal: d });
  }

  const open = deals.filter((d) => isOpenDeal(d.stage));
  const openTotal = open.reduce((s, d) => s + d.amount, 0);
  const clear = useCallback(() => setSelected(new Set()), []);

  const closeDialog = () => {
    setDialog(null);
    if (data.dealId || data.isNew) router.replace("/app/crm/pipeline", { scroll: false });
  };

  const run = (optimistic: Opt | null, action: () => Promise<{ error: string } | object>, ok?: string) =>
    start(async () => {
      if (optimistic) apply(optimistic);
      const res = await action();
      if ("error" in res) toast((res as { error: string }).error);
      else if (ok) toast(ok);
    });

  const quickCreate = (stage: DealStage, name: string) => {
    const lower = name.toLowerCase();
    const company = data.companies.find((c) => lower.startsWith(c.name.toLowerCase()) || lower.startsWith(c.name.toLowerCase().split(" ")[0] + " "));
    const top = Math.min(0, ...deals.filter((d) => d.stage === stage).map((d) => d.position)) - 1;
    seq.current += 1;
    const temp: DealRow = {
      id: `tmp-${seq.current}`,
      name,
      companyId: company?.id ?? null,
      company: company ?? null,
      contactId: null,
      contact: null,
      amount: 0,
      stage,
      closeDate: null,
      probability: 2,
      position: top,
      owner: "",
    };
    run({ type: "add", deal: temp }, () => createDealAction({ name, stage, companyId: company?.id ?? null }), `Created ${name}`);
  };

  const saveDialog = (input: DealInput, contact: { id: string; name: string } | null): Promise<string | null> =>
    new Promise((resolve) => {
      const current = dialog?.deal;
      start(async () => {
        const company = data.companies.find((c) => c.id === input.companyId) ?? null;
        if (current) {
          apply({
            type: "patch",
            id: current.id,
            patch: {
              ...input,
              company,
              contact: contact ? { id: contact.id, name: contact.name } : null,
              closeDate: input.closeDate ? new Date(`${input.closeDate}T12:00:00Z`) : null,
            },
          });
          const res = await updateDealAction(current.id, input);
          if ("error" in res) return resolve(res.error);
          toast(`Saved ${input.name}`);
        } else {
          const res = await createDealAction(input);
          if ("error" in res) return resolve(res.error);
          toast(`Created ${input.name}`);
        }
        resolve(null);
        closeDialog();
      });
    });

  const deleteDeals = async (ids: string[]) => {
    const one = deals.find((d) => d.id === ids[0]);
    const ok = await confirm({
      title: ids.length === 1 ? `Delete ${one?.name ?? "this deal"}?` : `Delete ${ids.length} deals?`,
      body: "This can't be undone.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return false;
    run({ type: "remove", ids }, () => deleteDealsAction(ids), ids.length === 1 ? `Deleted ${one?.name ?? "deal"}` : `Deleted ${ids.length} deals`);
    setSelected((s) => new Set([...s].filter((x) => !ids.includes(x))));
    return true;
  };

  const setStage = (ids: string[], stage: DealStage) => {
    const top = Math.min(0, ...deals.filter((d) => d.stage === stage).map((d) => d.position)) - 1;
    start(async () => {
      ids.forEach((id, k) => apply({ type: "move", id, stage, position: top - k }));
      const res = await setDealsStageAction(ids, stage);
      toast("error" in res ? res.error : `Moved ${ids.length} ${ids.length === 1 ? "deal" : "deals"} to ${dealStageLabel(stage)}`);
    });
    clear();
  };

  return (
    <div className="px-6 pb-8">
      <PageHead
        module="crm"
        title="Pipeline"
        description={`${formatMoney(openTotal)} open across ${open.length} ${open.length === 1 ? "deal" : "deals"}.`}
        actions={
          <>
            <Seg<Mode>
              options={[
                { value: "board", label: "Board" },
                { value: "table", label: "Table" },
              ]}
              value={mode}
              onChange={setMode}
              ariaLabel="Layout"
            />
            <Button variant="ink" size="app" onClick={() => setDialog({ deal: null })}>
              <Plus weight="bold" />
              New deal
            </Button>
          </>
        }
      />

      {deals.length === 0 && !creating ? (
        <div className="rounded-[14px] bg-white shadow-[var(--sh-o-panel)]">
          <EmptyState icon={<Kanban />} title="No deals yet" action={<Button variant="ink" size="sm" onClick={() => setDialog({ deal: null })}>New deal</Button>}>
            Track opportunities from first contact to closed. Create a deal, then drag it across stages as it moves.
          </EmptyState>
        </div>
      ) : mode === "board" ? (
        <Board
          deals={deals}
          selected={selected}
          setSelected={setSelected}
          creating={creating}
          setCreating={setCreating}
          onCreate={quickCreate}
          onOpen={(d) => !d.id.startsWith("tmp-") && setDialog({ deal: d })}
          onMove={(d, stage, position) =>
            run({ type: "move", id: d.id, stage, position }, () => moveDealAction(d.id, stage, position), d.stage !== stage ? `Moved ${d.company?.name ?? d.name} to ${dealStageLabel(stage)}` : undefined)
          }
          onReorder={(stage, ids) => {
            const positions = Object.fromEntries(ids.map((id, k) => [id, k]));
            run({ type: "order", positions }, () => reorderDealsAction(stage, ids));
          }}
        />
      ) : (
        <DealTable deals={deals} onOpen={(d) => setDialog({ deal: d })} />
      )}

      <SelectionDock count={selected.size} onClear={clear} noun={selected.size === 1 ? "deal selected" : "deals selected"}>
        <DockAction onClick={() => setStage([...selected], "won")}>
          <Trophy />
          Mark won
        </DockAction>
        <DockAction onClick={() => setStage([...selected], "lost")}>
          <Prohibit />
          Mark lost
        </DockAction>
        <DockAction danger onClick={() => void deleteDeals([...selected])}>
          <Trash />
          Delete
        </DockAction>
      </SelectionDock>

      {dialog && (
        <DealDialog
          key={dialog.deal?.id ?? "new"}
          deal={dialog.deal}
          defaultStage={dialog.stage}
          companies={data.companies}
          owners={data.owners}
          onClose={closeDialog}
          onSave={saveDialog}
          onDelete={
            dialog.deal
              ? async () => {
                  const id = dialog.deal!.id;
                  setDialog(null);
                  const done = await deleteDeals([id]);
                  if (!done) setDialog({ deal: dialog.deal });
                  else if (data.dealId) router.replace("/app/crm/pipeline", { scroll: false });
                }
              : undefined
          }
        />
      )}
      {confirmEl}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Board                                                               */
/* ------------------------------------------------------------------ */

function Board({
  deals,
  selected,
  setSelected,
  creating,
  setCreating,
  onCreate,
  onOpen,
  onMove,
  onReorder,
}: {
  deals: DealRow[];
  selected: Set<string>;
  setSelected: (s: Set<string>) => void;
  creating: DealStage | null;
  setCreating: (s: DealStage | null) => void;
  onCreate: (stage: DealStage, name: string) => void;
  onOpen: (d: DealRow) => void;
  onMove: (d: DealRow, stage: DealStage, position: number) => void;
  onReorder: (stage: DealStage, ids: string[]) => void;
}) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<Over>(null);
  const [menu, setMenu] = useState<{ stage: DealStage; anchor: HTMLElement } | null>(null);

  const columns = useMemo(() => DEAL_STAGES.map((s) => ({ ...s, deals: deals.filter((d) => d.stage === s.id).sort(byPosition) })), [deals]);

  const indexAt = (col: HTMLElement, y: number) => {
    const cards = [...col.querySelectorAll<HTMLElement>("[data-card]")].filter((el) => el.dataset.card !== dragId);
    return cards.filter((el) => {
      const r = el.getBoundingClientRect();
      return r.top + r.height / 2 < y;
    }).length;
  };

  const onDragStart = (e: DragEvent<HTMLElement>, d: DealRow) => {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", d.id);
    // Drag preview: a copy of the card lifted with Twenty's strong shadow.
    const node = e.currentTarget;
    const rect = node.getBoundingClientRect();
    const wrap = document.createElement("div");
    wrap.style.cssText = "position:fixed;top:-1000px;left:-1000px;padding:24px;pointer-events:none";
    const ghost = node.cloneNode(true) as HTMLElement;
    ghost.style.cssText = `width:${rect.width}px;transform:rotate(2deg);background:#fff;border-color:#abbdf9;box-shadow:2px 4px 16px 0 rgba(0,0,0,.161),0 2px 4px 0 rgba(0,0,0,.078);margin:0`;
    wrap.appendChild(ghost);
    document.body.appendChild(wrap);
    e.dataTransfer.setDragImage(wrap, e.clientX - rect.left + 24, e.clientY - rect.top + 24);
    setTimeout(() => wrap.remove(), 0);
    requestAnimationFrame(() => setDragId(d.id));
  };

  const onDrop = (e: DragEvent<HTMLElement>, stage: DealStage) => {
    e.preventDefault();
    const id = dragId ?? e.dataTransfer.getData("text/plain");
    const target = over?.stage === stage ? over.index : indexAt(e.currentTarget, e.clientY);
    setDragId(null);
    setOver(null);
    const deal = deals.find((d) => d.id === id);
    if (!deal || deal.id.startsWith("tmp-")) return;
    const peers = deals.filter((d) => d.stage === stage && d.id !== id).sort(byPosition);
    const before = peers[target - 1];
    const after = peers[target];
    // Same slot as before: nothing to do.
    if (deal.stage === stage) {
      const col = deals.filter((d) => d.stage === stage).sort(byPosition);
      const i = col.findIndex((d) => d.id === id);
      if (col[i - 1]?.id === before?.id && col[i + 1]?.id === after?.id) return;
    }
    const position = before && after ? (before.position + after.position) / 2 : before ? before.position + 1 : after ? after.position - 1 : 0;
    onMove(deal, stage, position);
  };

  const sortColumn = (stage: DealStage, by: SortBy) => {
    const peers = deals.filter((d) => d.stage === stage && !d.id.startsWith("tmp-"));
    const key = (d: DealRow) => (by === "amount" ? -d.amount : by === "probability" ? -d.probability : d.closeDate ? new Date(d.closeDate).getTime() : Infinity);
    onReorder(
      stage,
      [...peers].sort((a, b) => key(a) - key(b)).map((d) => d.id),
    );
    setMenu(null);
  };

  return (
    <>
      <div className="flex min-h-[560px] gap-0 overflow-x-auto rounded-[14px] bg-white shadow-[var(--sh-o-panel)]">
        {columns.map((col) => {
          const total = col.deals.reduce((s, d) => s + d.amount, 0);
          const isOver = over?.stage === col.id;
          return (
            <section
              key={col.id}
              aria-label={col.label}
              onDragOver={(e) => {
                if (!dragId) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                const index = indexAt(e.currentTarget, e.clientY);
                if (!isOver || over?.index !== index) setOver({ stage: col.id, index });
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver((o) => (o?.stage === col.id ? null : o));
              }}
              onDrop={(e) => onDrop(e, col.id)}
              className={cn(
                "group/col flex w-[240px] shrink-0 flex-col border-[#f1f1f1] px-2 pb-2 transition-colors [&:not(:first-child)]:border-l",
                isOver && "bg-[#fcfcfc]",
              )}
            >
              <header className="flex h-10 shrink-0 items-center gap-2 px-1">
                <Tag color={col.color}>{col.label}</Tag>
                <span className="text-[13px] text-[#999] tabular-nums">{col.deals.length}</span>
                <span className="ml-auto text-[12px] text-[#999] tabular-nums">{formatMoney(total, { compact: true })}</span>
                <span className="flex w-0 items-center gap-0.5 overflow-hidden opacity-0 transition-[width,opacity] duration-150 group-hover/col:w-[52px] group-hover/col:opacity-100 focus-within:w-[52px] focus-within:opacity-100">
                  <button type="button" aria-label={`New deal in ${col.label}`} onClick={() => setCreating(col.id)} className="grid size-6 place-items-center rounded-[4px] text-[#999] hover:bg-black/[0.04] hover:text-[#666]">
                    <Plus size={14} />
                  </button>
                  <button
                    type="button"
                    aria-label={`${col.label} options`}
                    onClick={(e) => setMenu({ stage: col.id, anchor: e.currentTarget })}
                    className="grid size-6 place-items-center rounded-[4px] text-[#999] hover:bg-black/[0.04] hover:text-[#666]"
                  >
                    <DotsThree size={16} weight="bold" />
                  </button>
                </span>
              </header>

              <div className="relative flex-1">
                {creating === col.id && (
                  <NewCard
                    onDone={(name) => {
                      if (name) onCreate(col.id, name);
                      setCreating(null);
                    }}
                  />
                )}
                {col.deals.map((d, i) => (
                  <div key={d.id}>
                    {isOver && over?.index === i && dragId && dragId !== d.id && <InsertLine />}
                    <DealCard
                      deal={d}
                      dragging={dragId === d.id}
                      checked={selected.has(d.id)}
                      onOpen={() => onOpen(d)}
                      onCheck={() => {
                        const next = new Set(selected);
                        if (next.has(d.id)) next.delete(d.id);
                        else next.add(d.id);
                        setSelected(next);
                      }}
                      onDragStart={(e) => onDragStart(e, d)}
                      onDragEnd={() => {
                        setDragId(null);
                        setOver(null);
                      }}
                    />
                  </div>
                ))}
                {isOver && dragId && over!.index >= col.deals.filter((d) => d.id !== dragId).length && <InsertLine />}
              </div>

              <button
                type="button"
                onClick={() => setCreating(col.id)}
                className="flex h-8 w-full shrink-0 items-center justify-start gap-1.5 rounded-[4px] px-1 text-[13px] text-[#999] hover:bg-black/[0.03] hover:text-[#666]"
              >
                <Plus size={14} />
                New
              </button>
            </section>
          );
        })}
      </div>

      {menu && (
        <Menu anchor={menu.anchor} onClose={() => setMenu(null)} width={200} label="Column options">
          <MenuLabel>Sort {dealStageLabel(menu.stage)} by</MenuLabel>
          <MenuItem icon={<CurrencyDollar />} onSelect={() => sortColumn(menu.stage, "amount")}>
            Amount
          </MenuItem>
          <MenuItem icon={<CalendarBlank />} onSelect={() => sortColumn(menu.stage, "close")}>
            Close date
          </MenuItem>
          <MenuItem icon={<Star />} onSelect={() => sortColumn(menu.stage, "probability")}>
            Probability
          </MenuItem>
        </Menu>
      )}
    </>
  );
}

function InsertLine() {
  return (
    <div className="pointer-events-none relative h-0" aria-hidden>
      <div className="absolute inset-x-0 -top-[5px] h-0.5 rounded-full bg-[#8da4ef]" />
    </div>
  );
}

function Row({ icon: I, children }: { icon: Icon; children: ReactNode }) {
  return (
    <div className="flex h-5 min-w-0 items-center gap-1.5">
      <I size={14} className="shrink-0 text-[#999]" />
      <div className="flex min-w-0 items-center">{children}</div>
    </div>
  );
}

function DealCard({
  deal: d,
  dragging,
  checked,
  onOpen,
  onCheck,
  onDragStart,
  onDragEnd,
}: {
  deal: DealRow;
  dragging: boolean;
  checked: boolean;
  onOpen: () => void;
  onCheck: () => void;
  onDragStart: (e: DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
}) {
  const router = useRouter();
  const { workspace } = useWorkspace();
  const pending = d.id.startsWith("tmp-");
  return (
    <article
      data-card={d.id}
      draggable={!pending}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={cn(
        "group/card mb-2 cursor-grab rounded border transition-[border-color,background-color,opacity] duration-150 active:cursor-grabbing",
        checked ? "border-[#abbdf9] bg-[#f7f9ff]" : "border-[#ebebeb] bg-[#fcfcfc] hover:border-[#d6d6d6]",
        dragging && "opacity-30",
        pending && "opacity-60",
      )}
    >
      <header className="flex h-8 items-center gap-2 px-2">
        <Favicon domain={d.company?.domain || d.company?.name || d.name} size={14} />
        <button
          type="button"
          onClick={onOpen}
          title={`Edit ${d.name}`}
          className="min-w-0 flex-1 truncate text-left text-[13px] font-medium text-[#333] hover:underline hover:decoration-[#d6d6d6] hover:underline-offset-2"
        >
          {d.name}
        </button>
        <button
          type="button"
          onClick={onCheck}
          aria-label={checked ? `Deselect ${d.name}` : `Select ${d.name}`}
          className={cn(
            "grid h-4 shrink-0 place-items-center overflow-hidden transition-[width] duration-[160ms]",
            checked ? "w-4" : "w-0 group-hover/card:w-4 focus-visible:w-4",
          )}
        >
          <Checkbox checked={checked} />
        </button>
      </header>
      <div className="space-y-1.5 px-2 pb-2 text-[12px] text-[#666]">
        <Row icon={CurrencyDollar}>
          <button type="button" onClick={onOpen} className={cn("font-medium tabular-nums", d.amount ? "text-[#333]" : "text-[#b3b3b3]")}>
            {d.amount ? formatMoney(d.amount) : "Amount"}
          </button>
        </Row>
        {d.company && (
          <Row icon={Buildings}>
            <CompanyChip company={d.company} />
          </Row>
        )}
        {d.contact && (
          <Row icon={User}>
            <button type="button" onClick={() => router.push(`/app/crm?person=${d.contact!.id}`)} title={`Open ${d.contact.name}`} className="min-w-0 rounded-[4px] hover:opacity-80">
              <PersonChip name={d.contact.name} />
            </button>
          </Row>
        )}
        <Row icon={CalendarBlank}>
          <button type="button" onClick={onOpen} className={cn("tabular-nums", !d.closeDate && "text-[#b3b3b3]")}>
            {d.closeDate ? dateLabel(d.closeDate, workspace.timezone) : "Close date"}
          </button>
        </Row>
        <Row icon={Star}>
          <Stars value={d.probability} />
        </Row>
      </div>
    </article>
  );
}

function NewCard({ onDone }: { onDone: (name: string) => void }) {
  const [name, setName] = useState("");
  const done = useRef(false);
  const finish = (v: string) => {
    if (done.current) return;
    done.current = true;
    onDone(v.trim().slice(0, 160));
  };
  return (
    <div className="mb-2 rounded border border-[#abbdf9] bg-white p-1 shadow-[0_2px_4px_rgba(0,0,0,.06)]">
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => finish(name)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Enter") finish(name);
          if (e.key === "Escape") finish("");
        }}
        placeholder="Deal name"
        aria-label="Deal name"
        className="h-7 w-full rounded-[3px] px-1.5 text-[13px] font-medium text-[#333] outline-none placeholder:text-[#b3b3b3]"
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Table layout                                                        */
/* ------------------------------------------------------------------ */

const TABLE_COLS: Array<{ label: string; icon: Icon; width: number; right?: boolean }> = [
  { label: "Name", icon: TextAa, width: 240 },
  { label: "Stage", icon: TagIcon, width: 130 },
  { label: "Amount", icon: CurrencyDollar, width: 120, right: true },
  { label: "Company", icon: Buildings, width: 180 },
  { label: "Point of contact", icon: User, width: 180 },
  { label: "Close date", icon: CalendarBlank, width: 130 },
  { label: "Probability", icon: Star, width: 110 },
];

function DealTable({ deals, onOpen }: { deals: DealRow[]; onOpen: (d: DealRow) => void }) {
  const { workspace } = useWorkspace();
  const order = (s: DealStage) => DEAL_STAGES.findIndex((x) => x.id === s);
  const rows = [...deals].sort((a, b) => order(a.stage) - order(b.stage) || b.amount - a.amount);
  const cell = "h-8 border-r border-b border-[#f1f1f1] bg-white px-2 whitespace-nowrap group-hover/row:bg-[#fcfcfc]";
  const openSum = rows.filter((d) => isOpenDeal(d.stage)).reduce((s, d) => s + d.amount, 0);
  return (
    <div className="overflow-hidden rounded-[14px] bg-white shadow-[var(--sh-o-panel)]">
      <div className="overflow-x-auto">
        <table className="w-full table-fixed border-separate border-spacing-0 text-[13px] text-[#333]" style={{ minWidth: TABLE_COLS.reduce((s, c) => s + c.width, 0) }}>
          <colgroup>
            {TABLE_COLS.map((c) => (
              <col key={c.label} style={{ width: c.width }} />
            ))}
            <col />
          </colgroup>
          <thead>
            <tr>
              {TABLE_COLS.map((c) => (
                <th key={c.label} className="h-8 border-r border-b border-[#f1f1f1] px-2 text-left font-medium text-[#999]">
                  <span className={cn("flex items-center gap-1", c.right && "justify-end")}>
                    <c.icon size={16} />
                    {c.label}
                  </span>
                </th>
              ))}
              <th className="border-b border-[#f1f1f1]" />
            </tr>
          </thead>
          <tbody>
            {rows.map((d) => {
              const stage = DEAL_STAGES.find((s) => s.id === d.stage)!;
              return (
                <tr key={d.id} className="group/row cursor-pointer" onClick={() => !d.id.startsWith("tmp-") && onOpen(d)}>
                  <td className={cn(cell, "font-medium")}>
                    <span className="flex items-center gap-1.5 truncate">
                      <Favicon domain={d.company?.domain || d.company?.name || d.name} size={14} />
                      <span className="truncate">{d.name}</span>
                    </span>
                  </td>
                  <td className={cell}>
                    <Tag color={stage.color}>{stage.label}</Tag>
                  </td>
                  <td className={cn(cell, "text-right tabular-nums")}>{formatMoney(d.amount)}</td>
                  <td className={cell}>{d.company && <CompanyChip company={d.company} />}</td>
                  <td className={cell}>{d.contact && <PersonChip name={d.contact.name} />}</td>
                  <td className={cn(cell, "text-[#666] tabular-nums")}>{d.closeDate ? dateLabel(d.closeDate, workspace.timezone) : ""}</td>
                  <td className={cell}>
                    <Stars value={d.probability} />
                  </td>
                  <td className="border-b border-[#f1f1f1] bg-white group-hover/row:bg-[#fcfcfc]" />
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="h-8 text-[12px] text-[#999]">
              <td className="border-r border-[#f1f1f1] px-2">{rows.length} deals</td>
              <td className="border-r border-[#f1f1f1]" />
              <td className="border-r border-[#f1f1f1] px-2 text-right">
                Open <span className="text-[#333] tabular-nums">{formatMoney(openSum)}</span>
              </td>
              <td colSpan={5} />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
