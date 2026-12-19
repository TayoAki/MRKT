import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { Favicon, Tag } from "@/components/ui/parts";
import { formatMoney } from "@/lib/format";
import type { TagColor } from "@/lib/modules";

type Card = { company: string; domain: string; amount: number; moving?: boolean };
type Column = { label: string; color: TagColor; before: number; after: number; cards: Card[] };

const COLUMNS: Column[] = [
  {
    label: "Meeting",
    color: "sky",
    before: 3,
    after: 2,
    cards: [
      { company: "Orbit Freight", domain: "orbitfreight.com", amount: 12500 },
      { company: "Harbor & Pine", domain: "harborandpine.com", amount: 9000 },
    ],
  },
  {
    label: "Proposal",
    color: "turquoise",
    before: 2,
    after: 3,
    cards: [
      { company: "Quantra Systems", domain: "quantra.dev", amount: 42000 },
      { company: "Fieldnote", domain: "fieldnote.app", amount: 14200 },
      { company: "Lumen Labs", domain: "lumenlabs.io", amount: 18000, moving: true },
    ],
  },
  {
    label: "Won",
    color: "green",
    before: 2,
    after: 2,
    cards: [
      { company: "Brightline Health", domain: "brightline.health", amount: 12400 },
      { company: "Saltwater Studio", domain: "saltwater.studio", amount: 9600 },
    ],
  },
];

/** Count that ticks from `before` to `after` while the demo plays (end state = `after`). */
function TickCount({ before, after }: { before: number; after: number }) {
  if (before === after) return <span className="text-[12px] text-[#999999] tabular-nums">{after}</span>;
  return (
    <span className="relative inline-grid text-[12px] text-[#999999] tabular-nums">
      <span className="col-start-1 row-start-1 opacity-0 tile-hover:animate-[site-hold_620ms_linear]">{before}</span>
      <span
        className="col-start-1 row-start-1 tile-hover:animate-pop"
        style={{ "--i": 1, "--gap": "620ms" } as CSSProperties}
      >
        {after}
      </span>
    </span>
  );
}

/** Bento CRM visual: a Twenty kanban where "Lumen Labs · $18,000" moves from Meeting to Proposal. */
export function CrmTile() {
  return (
    <div className="w-full rounded-xl bg-card p-3 shadow-border sm:p-4">
      <div className="flex items-center gap-2 text-[12px]">
        <span className="font-semibold">Deals</span>
        <span className="text-muted-foreground">By stage</span>
        <span className="ml-auto text-muted-foreground tabular-nums">$412,300 open</span>
      </div>
      <div className="mt-3 grid grid-cols-3">
        {COLUMNS.map((col, ci) => (
          <div key={col.label} className={cn("min-w-0 px-2", ci > 0 && "border-l border-[#f1f1f1]")}>
            <div className="flex h-6 items-center justify-between gap-1">
              <Tag color={col.color}>{col.label}</Tag>
              <TickCount before={col.before} after={col.after} />
            </div>
            <div className="mt-2 flex flex-col gap-1.5">
              {col.cards.map((card) => (
                <div
                  key={card.company}
                  className={cn(
                    "rounded border border-[#ebebeb] bg-[#fcfcfc] p-2 text-[12px]",
                    card.moving &&
                      "relative z-10 border-[#abbdf9] tile-hover:animate-[site-deal-move_700ms_cubic-bezier(.23,1,.32,1)_both]",
                  )}
                  style={card.moving ? ({ "--move": "16px" } as CSSProperties) : undefined}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <Favicon domain={card.domain} size={14} />
                    <span className="truncate font-medium">{card.company}</span>
                  </span>
                  <span className="mt-1 block text-[#666] tabular-nums">{formatMoney(card.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
