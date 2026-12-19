"use client";

import { Browser, CalendarBlank, CaretDown, EnvelopeSimple, Lightning, Prohibit, Sparkle, SquareSplitHorizontal, type Icon } from "@phosphor-icons/react";
import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { zonedParts, zonedTime } from "@/lib/datetime";
import { formatNumber } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import type { AudienceOption, BestTime as BestTimeData } from "./types";

export type Where = "both" | "email" | "web";
export type When = "now" | "schedule";

export type SendSettings = {
  where: Where;
  audience: string;
  when: When;
  /** "YYYY-MM-DD" in the workspace time zone. */
  day: string;
  /** "H:MM" 24-hour. */
  time: string;
};

export const SCHEDULE_TIMES = ["8:00", "9:00", "12:00"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const BEST_TIME_SLOTS = ["6 AM", "9 AM", "12 PM", "3 PM", "6 PM", "9 PM"];
const BEST_TIME_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export type ScheduleDay = { id: string; weekday: string; weekdayIndex: number; date: number; month: number; year: number };

/** Today and the next six days in the workspace time zone. */
export function scheduleDays(tz: string, now = new Date()): ScheduleDay[] {
  const t = zonedParts(now, tz);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.UTC(t.year, t.month - 1, t.day + i));
    const id = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
    return { id, weekday: WEEKDAYS[d.getUTCDay()], weekdayIndex: d.getUTCDay(), date: d.getUTCDate(), month: d.getUTCMonth() + 1, year: d.getUTCFullYear() };
  });
}

/** The current time, refreshed every 30 seconds (so past slots grey out while the page is open). */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export function slotTime(slot: number): string {
  return `${6 + slot * 3}:00`;
}

/** The UTC instant of a picked day + time in `tz`. */
export function scheduleInstant(day: string, time: string, tz: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  return zonedTime(y, m, d, hh, mm, tz);
}

export function timeLabel12(time: string): string {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

export function longDayLabel(day: ScheduleDay | undefined): string {
  if (!day) return "";
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return `${WEEKDAYS_LONG[day.weekdayIndex]}, ${months[day.month - 1]} ${day.date}`;
}

const WHERE: { id: Where; label: string; detail: (domain: string) => string; icon: Icon }[] = [
  { id: "both", label: "Email and website", detail: (d) => `Send it and publish it on ${d}`, icon: SquareSplitHorizontal },
  { id: "email", label: "Email only", detail: () => "Send it, keep it off the website", icon: EnvelopeSimple },
  { id: "web", label: "Website only", detail: () => "Publish it as a post, send nothing", icon: Browser },
];

const MAIN_AUDIENCES = ["all", "customers", "engaged"];

/** Send step (SITE_SPEC 7.5): radio cards for where, who and when, with the best-time picker. */
export function ComposeSend({
  value,
  onChange,
  onSend,
  sendLabel,
  audiences,
  unsubscribed,
  timezone,
  siteDomain,
  bestTime,
  disabled,
}: {
  value: SendSettings;
  onChange: (patch: Partial<SendSettings>) => void;
  onSend: () => void;
  sendLabel: string;
  audiences: AudienceOption[];
  unsubscribed: number;
  timezone: string;
  siteDomain: string;
  bestTime: BestTimeData;
  disabled?: boolean;
}) {
  const emailing = value.where !== "web";
  const days = scheduleDays(timezone);
  const cards = audiences.filter((a) => MAIN_AUDIENCES.includes(a.id));
  const selected = audiences.find((a) => a.id === value.audience);
  if (selected && !MAIN_AUDIENCES.includes(selected.id)) cards.push(selected);
  const others = audiences.filter((a) => !MAIN_AUDIENCES.includes(a.id));
  const bestSlot = bestTime ? slotTime(bestTime.peak.slot) : null;
  const times = bestSlot && !SCHEDULE_TIMES.includes(bestSlot) ? [...SCHEDULE_TIMES, bestSlot].sort((a, b) => parseInt(a) - parseInt(b)) : SCHEDULE_TIMES;
  const now = useNow();
  const past = (day: string, time: string) => scheduleInstant(day, time, timezone).getTime() < now + 60_000;
  // Best time → the next matching weekday (Mon = 0 in the grid).
  const bestDay = bestTime ? days.find((d) => (d.weekdayIndex + 6) % 7 === bestTime.peak.day && !past(d.id, slotTime(bestTime.peak.slot))) : undefined;

  return (
    <div className={cn("space-y-8", disabled && "pointer-events-none opacity-60")}>
      <Section title="Where it goes">
        <div role="radiogroup" aria-label="Where it goes" className="grid gap-3 sm:grid-cols-3">
          {WHERE.map((w) => (
            <RadioCard key={w.id} checked={value.where === w.id} onSelect={() => onChange({ where: w.id })}>
              <w.icon size={20} className="text-[var(--o-ink-2)]" />
              <span className="mt-3 block font-medium">{w.label}</span>
              <span className="mt-0.5 block text-xs text-[var(--o-ink-3)]">{w.detail(siteDomain)}</span>
            </RadioCard>
          ))}
        </div>
      </Section>

      <Section title="Audience" muted={!emailing}>
        <div role="radiogroup" aria-label="Audience" className={cn("grid gap-3", cards.length > 3 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3")}>
          {cards.map((a) => (
            <RadioCard key={a.id} checked={value.audience === a.id} onSelect={() => onChange({ audience: a.id })} disabled={!emailing}>
              <span className="block truncate pr-6 font-medium">{a.label}</span>
              <span className="mt-1 block text-[20px] leading-7 font-semibold tracking-tight tabular-nums">{formatNumber(a.count)}</span>
              <span className="mt-0.5 block text-xs text-[var(--o-ink-3)]">{a.description}</span>
            </RadioCard>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px]">
          {others.length > 0 && (
            <label className="relative inline-flex">
              <span className="sr-only">Other audiences</span>
              <select
                value=""
                disabled={!emailing}
                onChange={(e) => e.target.value && onChange({ audience: e.target.value })}
                className="h-7 cursor-pointer appearance-none rounded-full bg-white pr-7 pl-2.5 text-[12px] text-[var(--o-ink-2)] shadow-[inset_0_0_0_1px_var(--o-line-2)] outline-none hover:text-[var(--o-ink)]"
              >
                <option value="">More audiences…</option>
                {(["lists", "stages", "tags"] as const).map((g) => {
                  const list = others.filter((a) => a.group === g);
                  return list.length ? (
                    <optgroup key={g} label={g === "lists" ? "Lists" : g === "stages" ? "Stages" : "Tags"}>
                      {list.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label} · {formatNumber(a.count)}
                        </option>
                      ))}
                    </optgroup>
                  ) : null;
                })}
              </select>
              <CaretDown size={11} className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[var(--o-ink-3)]" />
            </label>
          )}
          <span className="text-[var(--o-ink-3)]">Leave out</span>
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-white px-2.5 text-[12px] shadow-[inset_0_0_0_1px_var(--o-line-2)]" title="Unsubscribed contacts never get campaigns">
            <Prohibit size={12} className="text-[var(--o-ink-3)]" />
            Unsubscribed
            <span className="text-[var(--o-ink-3)] tabular-nums">{formatNumber(unsubscribed)}</span>
          </span>
        </div>
      </Section>

      <Section title="When">
        <div role="radiogroup" aria-label="When" className="grid gap-3 sm:grid-cols-2">
          <RadioCard checked={value.when === "now"} onSelect={() => onChange({ when: "now" })}>
            <Lightning size={20} className="text-[var(--o-ink-2)]" />
            <span className="mt-3 block font-medium">Now</span>
            <span className="mt-0.5 block text-xs text-[var(--o-ink-3)]">It starts {emailing ? "sending" : "publishing"} right after you confirm</span>
          </RadioCard>
          <RadioCard checked={value.when === "schedule"} onSelect={() => onChange({ when: "schedule" })}>
            <CalendarBlank size={20} className="text-[var(--o-ink-2)]" />
            <span className="mt-3 block font-medium">Schedule</span>
            <span className="mt-0.5 block text-xs text-[var(--o-ink-3)]">Pick a day and a time, in {timezone.replace(/_/g, " ")} time</span>
          </RadioCard>
        </div>

        {value.when === "schedule" && (
          <div className="mt-4 animate-pop space-y-3 [--gap:0ms]">
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Day">
              {days.map((d, i) => (
                <Pill key={d.id} checked={value.day === d.id} onSelect={() => onChange({ day: d.id })} disabled={times.every((t) => past(d.id, t))}>
                  {i === 0 ? "Today" : d.weekday} <span className="tabular-nums opacity-60">{d.date}</span>
                </Pill>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Time">
              {times.map((t) => (
                <Pill key={t} checked={value.time === t} onSelect={() => onChange({ time: t })} disabled={past(value.day, t)}>
                  <span className="tabular-nums">{t}</span>
                </Pill>
              ))}
            </div>
            <BestTime
              data={bestTime}
              label={bestDay && bestTime ? `${bestDay.weekday} ${slotTime(bestTime.peak.slot)}` : null}
              active={!!bestDay && !!bestTime && value.day === bestDay.id && value.time === slotTime(bestTime.peak.slot)}
              onUse={() => bestDay && bestTime && onChange({ day: bestDay.id, time: slotTime(bestTime.peak.slot) })}
            />
          </div>
        )}
      </Section>

      <div className="flex justify-end pt-2">
        <Button variant="ink" size="lg" className="rounded-[10px]" onClick={onSend} disabled={disabled}>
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
        "relative flex min-w-0 flex-col items-start rounded-xl bg-white p-4 text-left shadow-[var(--sh-o-panel)] transition-[box-shadow,scale] duration-150 outline-none active:scale-[0.99] focus-visible:ring-3 focus-visible:ring-[var(--o-accent)]/30 disabled:pointer-events-none",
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

function Pill({ checked, onSelect, disabled, children }: { checked: boolean; onSelect: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        "inline-flex h-8 items-center gap-1 rounded-full px-3.5 text-[13px] font-medium transition-[background-color,color,scale] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40",
        checked ? "bg-[#171717] text-white" : "bg-white text-[var(--o-ink-2)] shadow-[inset_0_0_0_1px_var(--o-line-2)] hover:text-[var(--o-ink)]",
      )}
    >
      {children}
    </button>
  );
}

/** "Best time" hint: a 7×6 dot heatmap of when readers opened in the last 90 days, with a one-click pick. */
function BestTime({ data, label, active, onUse }: { data: BestTimeData; label: string | null; active: boolean; onUse: () => void }) {
  if (!data) {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-white p-4 text-[13px] text-[var(--o-ink-3)] shadow-[var(--sh-o-panel)]">
        <Sparkle size={14} className="shrink-0" />
        Not enough opens yet to suggest a time. After a few campaigns this shows when your readers open.
      </div>
    );
  }
  const { grid, peak, opens } = data;
  return (
    <div className="flex flex-col gap-5 rounded-xl bg-white p-4 shadow-[var(--sh-o-panel)] sm:flex-row sm:items-center">
      <div aria-hidden className="grid shrink-0 grid-cols-[14px_repeat(6,16px)] gap-x-1 gap-y-1 text-[9px] text-[var(--o-ink-4)]">
        {grid.map((row, r) => (
          <div key={r} className="contents">
            <span className="leading-4">{BEST_TIME_DAYS[r][0]}</span>
            {row.map((v, c) => (
              <span key={c} className="grid size-4 place-items-center">
                <span
                  className={cn("rounded-full", r === peak.day && c === peak.slot ? "bg-[#00824d]" : "bg-[#30a46c]")}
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
        <p className="mt-1 text-[13px] text-[var(--o-ink)]">
          Your readers open most on {WEEKDAYS_LONG[(peak.day + 1) % 7]} around {BEST_TIME_SLOTS[peak.slot]}
        </p>
        <p className="mt-0.5 text-xs text-[var(--o-ink-3)]">From {formatNumber(opens)} opens over the last 90 days</p>
      </div>
      {label && (
        <Button variant={active ? "quiet" : "raised"} size="xs" onClick={onUse} disabled={active} className="self-start sm:self-center">
          {active ? "Picked" : `Use ${label}`}
        </Button>
      )}
    </div>
  );
}
