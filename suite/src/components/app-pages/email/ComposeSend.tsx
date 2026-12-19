"use client";

import { Browser, CalendarBlank, EnvelopeSimple, Lightning, Sparkle, SquareSplitHorizontal, X, type Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import {
  AUDIENCES,
  BEST_TIME,
  BEST_TIME_DAYS,
  BEST_TIME_SLOTS,
  SCHEDULE_DAYS,
  SCHEDULE_TIMES,
  type AudienceId,
} from "@/lib/mock/email";
import { Button } from "@/components/ui/Button";

export type Where = "both" | "email" | "web";
export type When = "now" | "schedule";

export type SendSettings = {
  where: Where;
  audience: AudienceId;
  leaveOut: boolean;
  when: When;
  day: string;
  time: (typeof SCHEDULE_TIMES)[number];
};

const WHERE: { id: Where; label: string; detail: string; icon: Icon }[] = [
  { id: "both", label: "Email and website", detail: "Send it and publish it on northwind.studio", icon: SquareSplitHorizontal },
  { id: "email", label: "Email only", detail: "Send it, keep it off the website", icon: EnvelopeSimple },
  { id: "web", label: "Website only", detail: "Publish it as a post, send nothing", icon: Browser },
];

/** Send step (SITE_SPEC 7.5): radio cards for where, who and when, with the best-time picker. */
export function ComposeSend({
  value,
  onChange,
  onSend,
  sendLabel,
}: {
  value: SendSettings;
  onChange: (patch: Partial<SendSettings>) => void;
  onSend: () => void;
  sendLabel: string;
}) {
  const emailing = value.where !== "web";
  return (
    <div className="space-y-8">
      <Section title="Where it goes">
        <div role="radiogroup" aria-label="Where it goes" className="grid gap-3 sm:grid-cols-3">
          {WHERE.map((w) => (
            <RadioCard key={w.id} checked={value.where === w.id} onSelect={() => onChange({ where: w.id })}>
              <w.icon size={20} className="text-[var(--o-ink-2)]" />
              <span className="mt-3 block font-medium">{w.label}</span>
              <span className="mt-0.5 block text-xs text-[var(--o-ink-3)]">{w.detail}</span>
            </RadioCard>
          ))}
        </div>
      </Section>

      <Section title="Audience" muted={!emailing}>
        <div role="radiogroup" aria-label="Audience" className="grid gap-3 sm:grid-cols-3">
          {AUDIENCES.map((a) => (
            <RadioCard key={a.id} checked={value.audience === a.id} onSelect={() => onChange({ audience: a.id })} disabled={!emailing}>
              <span className="block font-medium">{a.label}</span>
              <span className="mt-1 block text-[20px] leading-7 font-semibold tracking-tight tabular-nums">{formatNumber(a.count)}</span>
              <span className="mt-0.5 block text-xs text-[var(--o-ink-3)]">{a.description}</span>
            </RadioCard>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px]">
          <span className="text-[var(--o-ink-3)]">Leave out</span>
          {value.leaveOut ? (
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-white pr-1 pl-2.5 text-[12px] shadow-[inset_0_0_0_1px_var(--o-line-2)]">
              Unsubscribed in the last 90 days
              <button
                type="button"
                aria-label="Stop leaving them out"
                onClick={() => onChange({ leaveOut: false })}
                className="grid size-5 place-items-center rounded-full text-[var(--o-ink-3)] hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]"
              >
                <X size={11} weight="bold" />
              </button>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => onChange({ leaveOut: true })}
              className="inline-flex h-7 items-center rounded-full px-2.5 text-[12px] text-[var(--o-ink-3)] shadow-[inset_0_0_0_1px_var(--o-line-2)] [border-style:dashed] hover:text-[var(--o-ink)]"
            >
              + Unsubscribed in the last 90 days
            </button>
          )}
        </div>
      </Section>

      <Section title="When">
        <div role="radiogroup" aria-label="When" className="grid gap-3 sm:grid-cols-2">
          <RadioCard checked={value.when === "now"} onSelect={() => onChange({ when: "now" })}>
            <Lightning size={20} className="text-[var(--o-ink-2)]" />
            <span className="mt-3 block font-medium">Now</span>
            <span className="mt-0.5 block text-xs text-[var(--o-ink-3)]">It starts sending right after you confirm</span>
          </RadioCard>
          <RadioCard checked={value.when === "schedule"} onSelect={() => onChange({ when: "schedule" })}>
            <CalendarBlank size={20} className="text-[var(--o-ink-2)]" />
            <span className="mt-3 block font-medium">Schedule</span>
            <span className="mt-0.5 block text-xs text-[var(--o-ink-3)]">Pick a day and a time, in Eastern Time</span>
          </RadioCard>
        </div>

        {value.when === "schedule" && (
          <div className="mt-4 animate-pop space-y-3 [--gap:0ms]">
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Day">
              {SCHEDULE_DAYS.map((d) => (
                <Pill key={d.id} checked={value.day === d.id} onSelect={() => onChange({ day: d.id })}>
                  {d.weekday} <span className="tabular-nums opacity-60">{d.date}</span>
                </Pill>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Time">
              {SCHEDULE_TIMES.map((t) => (
                <Pill key={t} checked={value.time === t} onSelect={() => onChange({ time: t })}>
                  <span className="tabular-nums">{t}</span>
                </Pill>
              ))}
            </div>
            <BestTime onUse={() => onChange({ day: "tue", time: "9:00" })} active={value.day === "tue" && value.time === "9:00"} />
          </div>
        )}
      </Section>

      <div className="flex justify-end pt-2">
        <Button variant="ink" size="lg" className="rounded-[10px]" onClick={onSend}>
          {sendLabel}
        </Button>
      </div>
    </div>
  );
}

function Section({ title, muted, children }: { title: string; muted?: boolean; children: ReactNode }) {
  return (
    <section className={cn("transition-opacity", muted && "opacity-50")}>
      <h2 className="mb-3 text-[13px] font-semibold text-[var(--o-ink)]">{title}</h2>
      {children}
    </section>
  );
}

function RadioCard({ checked, onSelect, disabled, children }: { checked: boolean; onSelect: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        "relative flex flex-col items-start rounded-xl bg-white p-4 text-left shadow-[var(--sh-o-panel)] transition-[box-shadow,scale] duration-150 outline-none active:scale-[0.99] focus-visible:ring-3 focus-visible:ring-[var(--o-accent)]/30 disabled:pointer-events-none",
        checked ? "ring-2 ring-[#171717]" : "hover:shadow-[inset_0_0_0_1px_var(--o-line-2),0_1px_2px_rgba(22,40,58,.06)]",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute top-4 right-4 size-4 rounded-full transition-shadow",
          checked ? "shadow-[inset_0_0_0_5px_#171717]" : "shadow-[inset_0_0_0_1px_var(--o-box-edge)]",
        )}
      />
      {children}
    </button>
  );
}

function Pill({ checked, onSelect, children }: { checked: boolean; onSelect: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className={cn(
        "inline-flex h-8 items-center gap-1 rounded-full px-3.5 text-[13px] font-medium transition-[background-color,color,scale] duration-150 active:scale-[0.97]",
        checked ? "bg-[#171717] text-white" : "bg-white text-[var(--o-ink-2)] shadow-[inset_0_0_0_1px_var(--o-line-2)] hover:text-[var(--o-ink)]",
      )}
    >
      {children}
    </button>
  );
}

/** "Best time" hint: a 7×6 dot heatmap of when readers open, with a one-click pick. */
function BestTime({ onUse, active }: { onUse: () => void; active: boolean }) {
  return (
    <div className="flex flex-col gap-5 rounded-xl bg-white p-4 shadow-[var(--sh-o-panel)] sm:flex-row sm:items-center">
      <div aria-hidden className="grid shrink-0 grid-cols-[14px_repeat(6,16px)] gap-x-1 gap-y-1 text-[9px] text-[var(--o-ink-4)]">
        {BEST_TIME.map((row, r) => (
          <div key={r} className="contents">
            <span className="leading-4">{BEST_TIME_DAYS[r][0]}</span>
            {row.map((v, c) => (
              <span key={c} className="grid size-4 place-items-center">
                <span
                  className={cn("rounded-full", r === 1 && c === 1 ? "bg-[#00824d]" : "bg-[#30a46c]")}
                  style={{ width: 4 + v * 9, height: 4 + v * 9, opacity: 0.18 + v * 0.82 }}
                />
              </span>
            ))}
          </div>
        ))}
        <span />
        {BEST_TIME_SLOTS.map((s, i) => (
          <span key={s} className="text-center leading-3">
            {i % 2 === 0 ? s.replace(" ", "").toLowerCase() : ""}
          </span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-xs font-medium text-[#00824d]">
          <Sparkle size={13} weight="fill" />
          Best time
        </p>
        <p className="mt-1 text-[13px] text-[var(--o-ink)]">Your readers open most on Tuesday around 9 AM</p>
        <p className="mt-0.5 text-xs text-[var(--o-ink-3)]">From 18,204 opens over the last 90 days</p>
      </div>
      <Button variant={active ? "quiet" : "raised"} size="xs" onClick={onUse} disabled={active} className="self-start sm:self-center">
        {active ? "Picked" : "Use Tue 9:00"}
      </Button>
    </div>
  );
}
