"use client";

import {
  Buildings,
  CalendarBlank,
  CurrencyDollar,
  DotsThree,
  Plus,
  Star,
  Tag as TagIcon,
  TextAa,
  Trash,
  Trophy,
  User,
  type Icon,
} from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";
import { PageHead } from "@/components/app/Panel";
import { DockAction, SelectionDock } from "@/components/app/SelectionDock";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { Favicon, Tag } from "@/components/ui/parts";
import { Seg } from "@/components/ui/Seg";
import { cn } from "@/lib/cn";
import { formatDate, formatMoney } from "@/lib/format";
import { COMPANIES, DEALS, DEAL_STAGES, companyById, fullName, personById, type Deal, type DealStage } from "@/lib/mock/crm";
import { at } from "@/lib/mock/now";
import { CompanyChip, PersonChip, Stars } from "./fields";
import { Checkbox, Menu, MenuItem, MenuLabel } from "./Menu";

type Mode = "board" | "table";
type Over = { stage: DealStage; index: number } | null;
type SortBy = "amount" | "close" | "probability";

const openTotal = (deals: Deal[]) => deals.filter((d) => d.stage !== "won").reduce((s, d) => s + d.amount, 0);
const stageLabel = (id: DealStage) => DEAL_STAGES.find((s) => s.id === id)!.label;

/** CRM pipeline (SITE_SPEC 7.3): Twenty kanban with native HTML5 drag and drop. */
export function PipelineScreen() {
  const [deals, setDeals] = useState<Deal[]>(DEALS);
  const [mode, setMode] = useState<Mode>("board");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [creating, setCreating] = useState<DealStage | null>(null);
  const { toast } = useToast();
  const seq = useRef(0);

  const open = deals.filter((d) => d.stage !== "won");
  const clear = useCallback(() => setSelected(new Set()), []);

  const createDeal = (stage: DealStage, name: string) => {
    seq.current += 1;
    const company = COMPANIES.find((c) => name.toLowerCase().startsWith(c.name.toLowerCase().split(" ")[0])) ?? COMPANIES[0];
    const deal: Deal = {
      id: `new${seq.current}`,
      name: name.includes("·") ? name : `${company.name} · ${name}`,
      companyId: company.id,
      contactId: "p1",
      amount: 0,
      stage,
      closeDate: at(30, 12),
      probability: 2,
    };
    setDeals((list) => [deal, ...list]);
    toast(`Created ${deal.name}`);
  };

  return (
    <div className="px-6 pb-8">
      <PageHead
        module="crm"
        title="Pipeline"
        description={`${formatMoney(openTotal(deals))} open across ${open.length} deals.`}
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
            <Button
              variant="ink"
              size="app"
              onClick={() => {
                setMode("board");
                setCreating("new");
              }}
            >
              <Plus weight="bold" />
              New deal
            </Button>
          </>
        }
      />

      {mode === "board" ? (
        <Board deals={deals} setDeals={setDeals} selected={selected} setSelected={setSelected} creating={creating} setCreating={setCreating} onCreate={createDeal} />
      ) : (
        <DealTable deals={deals} />
      )}

      <SelectionDock count={selected.size} onClear={clear} noun={selected.size === 1 ? "deal selected" : "deals selected"}>
        <DockAction
          onClick={() => {
            setDeals((list) => list.map((d) => (selected.has(d.id) ? { ...d, stage: "won", probability: 5 } : d)));
            toast(`Marked ${selected.size} as won`);
            clear();
          }}
        >
          <Trophy />
          Mark won
        </DockAction>
        <DockAction
          danger
          onClick={() => {
            setDeals((list) => list.filter((d) => !selected.has(d.id)));
            toast(`Deleted ${selected.size} ${selected.size === 1 ? "deal" : "deals"}`);
            clear();
          }}
        >
          <Trash />
          Delete
        </DockAction>
      </SelectionDock>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Board                                                               */
/* ------------------------------------------------------------------ */

function Board({
  deals,
  setDeals,
  selected,
  setSelected,
  creating,
  setCreating,
  onCreate,
}: {
  deals: Deal[];
  setDeals: React.Dispatch<React.SetStateAction<Deal[]>>;
  selected: Set<string>;
  setSelected: (s: Set<string>) => void;
  creating: DealStage | null;
  setCreating: (s: DealStage | null) => void;
  onCreate: (stage: DealStage, name: string) => void;
}) {
  const { toast } = useToast();
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<Over>(null);
  const [menu, setMenu] = useState<{ stage: DealStage; anchor: HTMLElement } | null>(null);

  const columns = useMemo(() => DEAL_STAGES.map((s) => ({ ...s, deals: deals.filter((d) => d.stage === s.id) })), [deals]);

  const indexAt = (col: HTMLElement, y: number) => {
    const cards = [...col.querySelectorAll<HTMLElement>("[data-card]")].filter((el) => el.dataset.card !== dragId);
    return cards.filter((el) => {
      const r = el.getBoundingClientRect();
      return r.top + r.height / 2 < y;
    }).length;
  };

  const onDragStart = (e: DragEvent<HTMLElement>, d: Deal) => {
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
    if (!deal) return;
    setDeals((list) => {
      const rest = list.filter((d) => d.id !== id);
      const moved = { ...deal, stage, probability: stage === "won" ? 5 : deal.probability };
      const peers = rest.filter((d) => d.stage === stage);
      const before = peers[target];
      const at = before ? rest.indexOf(before) : peers.length ? rest.indexOf(peers[peers.length - 1]) + 1 : rest.length;
      return [...rest.slice(0, at), moved, ...rest.slice(at)];
    });
    if (deal.stage !== stage) toast(`Moved ${companyById(deal.companyId).name} to ${stageLabel(stage)}`);
  };

  const sortColumn = (stage: DealStage, by: SortBy) => {
    setDeals((list) => {
      const peers = list.filter((d) => d.stage === stage);
      const key = (d: Deal) => (by === "amount" ? -d.amount : by === "probability" ? -d.probability : new Date(d.closeDate).getTime());
      const sorted = [...peers].sort((a, b) => key(a) - key(b));
      let k = 0;
      return list.map((d) => (d.stage === stage ? sorted[k++] : d));
    });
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
                    {isOver && over?.index === i && dragId && <InsertLine />}
                    <DealCard
                      deal={d}
                      dragging={dragId === d.id}
                      checked={selected.has(d.id)}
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
          <MenuLabel>Sort {stageLabel(menu.stage)} by</MenuLabel>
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
  onCheck,
  onDragStart,
  onDragEnd,
}: {
  deal: Deal;
  dragging: boolean;
  checked: boolean;
  onCheck: () => void;
  onDragStart: (e: DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
}) {
  const router = useRouter();
  const company = companyById(d.companyId);
  const contact = personById(d.contactId);
  return (
    <article
      data-card={d.id}
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={cn(
        "group/card mb-2 cursor-grab rounded border transition-[border-color,background-color,opacity] duration-150 active:cursor-grabbing",
        checked ? "border-[#abbdf9] bg-[#f7f9ff]" : "border-[#ebebeb] bg-[#fcfcfc] hover:border-[#d6d6d6]",
        dragging && "opacity-30",
      )}
    >
      <header className="flex h-8 items-center gap-2 px-2">
        <Favicon domain={company.domain} size={14} />
        <button
          type="button"
          onClick={() => contact && router.push(`/app/crm?person=${contact.id}`)}
          title={contact ? `Open ${fullName(contact)}` : undefined}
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
          <span className={cn("font-medium tabular-nums", d.amount ? "text-[#333]" : "text-[#b3b3b3]")}>{d.amount ? formatMoney(d.amount) : "Amount"}</span>
        </Row>
        <Row icon={Buildings}>
          <CompanyChip company={company} />
        </Row>
        {contact && (
          <Row icon={User}>
            <PersonChip name={fullName(contact)} />
          </Row>
        )}
        <Row icon={CalendarBlank}>
          <span className="tabular-nums">{formatDate(d.closeDate)}</span>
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
    onDone(v.trim());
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

function DealTable({ deals }: { deals: Deal[] }) {
  const rows = [...deals].sort((a, b) => DEAL_STAGES.findIndex((s) => s.id === a.stage) - DEAL_STAGES.findIndex((s) => s.id === b.stage) || b.amount - a.amount);
  const cell = "h-8 border-r border-b border-[#f1f1f1] bg-white px-2 whitespace-nowrap group-hover/row:bg-[#fcfcfc]";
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
              const contact = personById(d.contactId);
              return (
                <tr key={d.id} className="group/row">
                  <td className={cn(cell, "font-medium")}>
                    <span className="flex items-center gap-1.5 truncate">
                      <Favicon domain={companyById(d.companyId).domain} size={14} />
                      <span className="truncate">{d.name}</span>
                    </span>
                  </td>
                  <td className={cell}>
                    <Tag color={stage.color}>{stage.label}</Tag>
                  </td>
                  <td className={cn(cell, "text-right tabular-nums")}>{formatMoney(d.amount)}</td>
                  <td className={cell}>
                    <CompanyChip company={companyById(d.companyId)} />
                  </td>
                  <td className={cell}>{contact && <PersonChip name={fullName(contact)} />}</td>
                  <td className={cn(cell, "text-[#666] tabular-nums")}>{formatDate(d.closeDate)}</td>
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
                Sum <span className="text-[#333] tabular-nums">{formatMoney(rows.reduce((s, d) => s + d.amount, 0))}</span>
              </td>
              <td colSpan={5} />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
