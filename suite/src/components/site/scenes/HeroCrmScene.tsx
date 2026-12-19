import type { CSSProperties, ReactNode } from "react";
import {
  ArrowsDownUp,
  Buildings,
  CaretDown,
  CurrencyDollar,
  EnvelopeSimple,
  Funnel,
  Kanban,
  Plus,
  User,
} from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";
import { Avatar, Favicon, Tag } from "@/components/ui/parts";
import { ModuleIcon } from "@/components/ui/ModuleIcon";
import { COMPANIES, DEALS, PEOPLE, PEOPLE_TOTAL, STAGES, fullName } from "@/lib/mock/crm";
import { formatMoney, formatNumber } from "@/lib/format";

const ROWS = PEOPLE.slice(0, 7).map((p) => {
  const company = COMPANIES.find((c) => c.id === p.companyId)!;
  const dealValue = DEALS.filter((d) => d.contactId === p.id).reduce((s, d) => s + d.amount, 0);
  return { person: p, company, value: p.value || dealValue };
});

const COLS =
  "grid-cols-[24px_minmax(0,1.2fr)_minmax(0,0.9fr)_92px] sm:grid-cols-[28px_minmax(0,1.2fr)_minmax(0,1fr)_104px_minmax(0,0.7fr)] lg:grid-cols-[28px_minmax(0,1.2fr)_minmax(0,1.4fr)_minmax(0,1.1fr)_104px_minmax(0,0.7fr)]";
const CELL = "flex h-8 min-w-0 items-center gap-1.5 border-r border-[#f1f1f1] px-2 last:border-r-0";

function Head({ icon, label, className }: { icon: ReactNode; label: string; className?: string }) {
  return (
    <div className={cn(CELL, "text-[12px] font-medium text-[#999999] [&_svg]:size-3.5 [&_svg]:shrink-0", className)}>
      {icon}
      <span className="truncate">{label}</span>
    </div>
  );
}

/** Hero demo, CRM tab: a Twenty-style record table with one focused cell. */
export function HeroCrmScene() {
  return (
    <div className="flex h-full flex-col text-[13px] text-[#333333]">
      <div className="flex items-center gap-2">
        <ModuleIcon module="crm" size={20} variant="soft" />
        <span className="text-[15px] font-semibold text-foreground">People</span>
        <span className="text-muted-foreground tabular-nums">{formatNumber(PEOPLE_TOTAL)}</span>
        <div className="ml-auto flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
          <span className="hidden h-7 items-center gap-1 rounded-md px-2 hover:bg-muted md:inline-flex">
            <Funnel size={13} /> Filter
          </span>
          <span className="hidden h-7 items-center gap-1 rounded-md px-2 md:inline-flex">
            <ArrowsDownUp size={13} /> Sort
          </span>
          <span className="inline-flex h-7 items-center gap-1 rounded-md border border-border/70 px-2 text-foreground">
            <Kanban size={13} /> All people <CaretDown size={10} weight="bold" />
          </span>
          <span className="inline-flex h-7 items-center gap-1 rounded-md bg-foreground px-2.5 text-white">
            <Plus size={12} weight="bold" /> New
          </span>
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-lg border border-[#f1f1f1]">
        <div className={cn("grid border-b border-[#f1f1f1]", COLS)}>
          <div className={cn(CELL, "justify-center")}>
            <span className="size-3.5 rounded-[3px] border border-[#d6d6d6]" />
          </div>
          <Head icon={<User />} label="Name" />
          <Head icon={<EnvelopeSimple />} label="Email" className="max-lg:hidden" />
          <Head icon={<Buildings />} label="Company" />
          <Head icon={<Kanban />} label="Stage" />
          <Head icon={<CurrencyDollar />} label="Value" className="max-sm:hidden" />
        </div>
        {ROWS.map(({ person, company, value }, i) => {
          const selected = i === 0;
          const stage = STAGES[person.stage];
          return (
            <div
              key={person.id}
              className={cn("grid animate-enter border-b border-[#f1f1f1] last:border-b-0", COLS, selected && "bg-[#f7f9ff]")}
              style={{ "--stagger": i * 0.6 } as CSSProperties}
            >
              <div className={cn(CELL, "justify-center")}>
                <span
                  className={cn(
                    "grid size-3.5 place-items-center rounded-[3px] border",
                    selected ? "border-[#3e63dd] bg-[#3e63dd]" : "border-[#d6d6d6] bg-white",
                  )}
                >
                  {selected && (
                    <svg viewBox="0 0 10 10" className="size-2.5 text-white" aria-hidden>
                      <path d="M2 5.2 4.1 7.2 8 3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </span>
              </div>
              <div className={CELL}>
                <Avatar name={fullName(person)} size={16} />
                <span className="truncate font-medium">{fullName(person)}</span>
              </div>
              <div className={cn(CELL, "max-lg:hidden")}>
                <span className="truncate text-[#666]">{person.email}</span>
              </div>
              <div className={CELL}>
                <span className="inline-flex h-5 min-w-0 items-center gap-1 rounded-[4px] border border-[#ebebeb] bg-white pr-1.5 pl-0.5">
                  <Favicon domain={company.domain} size={14} />
                  <span className="truncate">{company.name}</span>
                </span>
              </div>
              <div className={cn(CELL, "relative")}>
                <Tag color={stage.color}>{stage.label}</Tag>
                {selected && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-0.5 animate-pop rounded outline outline-1 outline-[#8da4ef]"
                    style={{ "--i": 1, "--gap": "700ms" } as CSSProperties}
                  />
                )}
              </div>
              <div className={cn(CELL, "justify-end max-sm:hidden")}>
                <span className="tabular-nums">{value ? formatMoney(value) : ""}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex items-center gap-1.5 px-2 text-[12px] text-[#999999]">
        <Plus size={12} /> Add a person
      </div>
    </div>
  );
}
