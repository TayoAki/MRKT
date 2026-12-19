"use client";

import {
  ArrowLeft,
  ArrowRight,
  CaretDown,
  Check,
  Clock,
  LinkedinLogo,
  PaperPlaneTilt,
  ShareNetwork,
  ThreadsLogo,
  UsersThree,
  X,
  XLogo,
  type Icon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useId, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatNumber, MONTHS } from "@/lib/format";
import { POST_TOTAL } from "@/lib/mock/posts";
import { Button } from "@/components/ui/Button";
import { Favicon } from "@/components/ui/parts";

export type PublishResult = "published" | "scheduled";

type Send = "both" | "publish" | "email";
type Recipients = "all" | "paid" | "segment";
type Network = "linkedin" | "x" | "threads";
type Row = "send" | "recipients" | "social" | "when";

const SEND: { id: Send; label: string }[] = [
  { id: "both", label: "Publish and email" },
  { id: "publish", label: "Publish only" },
  { id: "email", label: "Email only" },
];
const RECIPIENTS: { id: Recipients; label: string; count: number }[] = [
  { id: "all", label: "All subscribers", count: 4312 },
  { id: "paid", label: "Paid members only", count: 912 },
  { id: "segment", label: "Specific segment…", count: 2604 },
];
const NETWORKS: { id: Network; label: string; icon: Icon; color: string }[] = [
  { id: "linkedin", label: "LinkedIn", icon: LinkedinLogo, color: "#0a66c2" },
  { id: "x", label: "X", icon: XLogo, color: "#000000" },
  { id: "threads", label: "Threads", icon: ThreadsLogo, color: "#000000" },
];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function listWords(words: string[]): string {
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/**
 * Ghost publish flow (SITE_SPEC 7.8): fullscreen, three steps — options (accordion rows, with MRKT's
 * Social row), a plain-English confirmation, then the "Boom" completion with a bookmark preview.
 */
export function PublishFlow({
  title,
  excerpt,
  onDone,
  onClose,
  onView,
}: {
  title: string;
  excerpt: string;
  onDone: (r: PublishResult) => void;
  onClose: () => void;
  onView: () => void;
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [open, setOpen] = useState<Row | null>(null);
  const [send, setSend] = useState<Send>("both");
  const [recipients, setRecipients] = useState<Recipients>("all");
  const [newsletter, setNewsletter] = useState("Northwind Weekly");
  const [social, setSocial] = useState<Set<Network>>(() => new Set(["linkedin", "x", "threads"]));
  const [when, setWhen] = useState<"now" | "later">("now");
  const [date, setDate] = useState("2026-12-22");
  const [time, setTime] = useState("09:00");
  const headingId = useId();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const emailing = send !== "publish";
  const publishing = send !== "email";
  const audience = RECIPIENTS.find((r) => r.id === recipients)!;
  const networks = NETWORKS.filter((n) => social.has(n.id));
  const [y, m, d] = date.split("-").map(Number);
  const scheduled = new Date(y, (m || 1) - 1, d || 1);
  const [hh, mm] = time.split(":").map(Number);
  const timeText = `${(hh % 12 || 12)}:${String(mm || 0).padStart(2, "0")} ${hh < 12 ? "AM" : "PM"}`;
  const shortWhen = `${MONTHS[scheduled.getMonth()]} ${scheduled.getDate()} at ${timeText}`;
  const longWhen = `${WEEKDAYS[scheduled.getDay()]}, ${MONTHS[scheduled.getMonth()]} ${scheduled.getDate()} at ${timeText}`;

  const action = send === "both" ? "Publish & send" : send === "publish" ? "Publish" : "Send";
  const cta = when === "now" ? `${action}, right now` : `${action}, on ${MONTHS[scheduled.getMonth()]} ${scheduled.getDate()}`;

  function toggleNetwork(id: Network) {
    setSocial((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function confirm() {
    setStep(3);
    onDone(when === "now" ? "published" : "scheduled");
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby={headingId} className="fixed inset-0 z-50 animate-fade-in overflow-y-auto bg-white">
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="fixed top-4 right-4 grid size-10 place-items-center rounded-full text-[var(--o-ink-3)] transition-colors hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]"
      >
        <X size={20} />
      </button>

      <div className="mx-auto max-w-[624px] px-6 pt-[max(96px,18vh)] pb-24">
        {step === 1 && (
          <div key="s1" className="animate-enter">
            <h1 id={headingId} className="text-[32px] leading-[1.1] font-bold tracking-tight sm:text-[40px]">
              <span className="text-[#009554]">Ready, set, publish.</span>
              <br />
              Share it with the world.
            </h1>

            <div className="mt-10 border-t border-[var(--o-line)]">
              <Accordion icon={PaperPlaneTilt} summary={SEND.find((s) => s.id === send)!.label} open={open === "send"} onToggle={() => setOpen(open === "send" ? null : "send")}>
                <RadioList value={send} onChange={setSend} options={SEND.map((s) => ({ value: s.id, label: s.label }))} />
              </Accordion>

              {emailing && (
                <Accordion
                  icon={UsersThree}
                  summary={`${audience.label.replace("…", "")} · ${formatNumber(audience.count)}`}
                  open={open === "recipients"}
                  onToggle={() => setOpen(open === "recipients" ? null : "recipients")}
                >
                  <RadioList
                    value={recipients}
                    onChange={setRecipients}
                    options={RECIPIENTS.map((r) => ({ value: r.id, label: `${r.label} · ${formatNumber(r.count)}` }))}
                  />
                  <label className="mt-4 flex items-center gap-3 text-[14px]">
                    <span className="text-[var(--o-ink-3)]">Newsletter</span>
                    <span className="relative">
                      <select
                        value={newsletter}
                        onChange={(e) => setNewsletter(e.target.value)}
                        className="h-8 cursor-pointer appearance-none rounded-[9px] bg-[var(--o-field)] pr-8 pl-2.5 text-[13px] shadow-[inset_0_0_0_1px_var(--o-line-2)] outline-none"
                      >
                        <option>Northwind Weekly</option>
                        <option>Product updates</option>
                      </select>
                      <CaretDown size={12} className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[var(--o-ink-3)]" />
                    </span>
                  </label>
                </Accordion>
              )}

              <Accordion
                icon={ShareNetwork}
                summary={networks.length ? `Queue on ${listWords(networks.map((n) => n.label))}` : "No social posts"}
                open={open === "social"}
                onToggle={() => setOpen(open === "social" ? null : "social")}
                badge="MRKT"
              >
                <div className="space-y-2">
                  {NETWORKS.map((n) => {
                    const on = social.has(n.id);
                    return (
                      <label key={n.id} className="flex cursor-pointer items-center gap-3 py-1 text-[14px]">
                        <input type="checkbox" checked={on} onChange={() => toggleNetwork(n.id)} className="peer sr-only" />
                        <span
                          aria-hidden
                          className={cn(
                            "grid size-4 place-items-center rounded-[4px] transition-colors peer-focus-visible:ring-3 peer-focus-visible:ring-[var(--o-accent)]/30",
                            on ? "bg-[#15171a] text-white" : "shadow-[inset_0_0_0_1px_var(--o-box-edge)]",
                          )}
                        >
                          {on && <Check size={11} weight="bold" />}
                        </span>
                        <span className="grid size-5 place-items-center rounded-[5px] text-white" style={{ background: n.color }}>
                          <n.icon size={13} weight="fill" />
                        </span>
                        {n.label}
                      </label>
                    );
                  })}
                </div>
                <p className="mt-3 text-[13px] text-[var(--o-ink-3)]">Queue a post on each, using the excerpt.</p>
              </Accordion>

              <Accordion
                icon={Clock}
                summary={when === "now" ? "Right now" : shortWhen}
                open={open === "when"}
                onToggle={() => setOpen(open === "when" ? null : "when")}
              >
                <RadioList
                  value={when}
                  onChange={setWhen}
                  options={[
                    { value: "now", label: "Right now" },
                    { value: "later", label: "Schedule for later" },
                  ]}
                />
                {when === "later" && (
                  <div className="mt-3 flex flex-wrap gap-2 pl-7">
                    <input
                      type="date"
                      aria-label="Date"
                      value={date}
                      min="2026-12-17"
                      onChange={(e) => e.target.value && setDate(e.target.value)}
                      className="h-9 rounded-[9px] bg-[var(--o-field)] px-2.5 text-[13px] shadow-[inset_0_0_0_1px_var(--o-line-2)] outline-none focus:shadow-[inset_0_0_0_1px_var(--o-accent),0_0_0_3px_var(--o-accent-tint)]"
                    />
                    <input
                      type="time"
                      aria-label="Time"
                      value={time}
                      onChange={(e) => e.target.value && setTime(e.target.value)}
                      className="h-9 rounded-[9px] bg-[var(--o-field)] px-2.5 text-[13px] shadow-[inset_0_0_0_1px_var(--o-line-2)] outline-none focus:shadow-[inset_0_0_0_1px_var(--o-accent),0_0_0_3px_var(--o-accent-tint)]"
                    />
                  </div>
                )}
              </Accordion>
            </div>

            <Button variant="ink" size="lg" className="mt-10 rounded-full" onClick={() => setStep(2)}>
              Continue, final review
              <ArrowRight />
            </Button>
          </div>
        )}

        {step === 2 && (
          <div key="s2" className="animate-enter">
            <h1 id={headingId} className="text-[32px] leading-[1.1] font-bold tracking-tight sm:text-[40px]">
              <span className="text-[#009554]">Ready, set, publish.</span>
              <br />
              Share it with the world.
            </h1>
            <p className="mt-8 text-[20px] leading-[1.4] font-medium text-[var(--o-ink)] sm:text-[24px]">
              {when === "later" && (
                <>
                  On <b className="font-bold">{longWhen}</b>,{" "}
                </>
              )}
              {when === "later" ? "your" : "Your"} post will be{" "}
              {publishing && "published on your site"}
              {publishing && emailing && (networks.length ? ", " : " and ")}
              {emailing && (
                <>
                  delivered to <b className="font-bold">{formatNumber(audience.count)} subscribers</b> of <b className="font-bold">{newsletter}</b>
                </>
              )}
              {networks.length > 0 && (
                <>
                  {" "}and queued on{" "}
                  <b className="font-bold">
                    {networks.length} social channel{networks.length === 1 ? "" : "s"}
                  </b>
                </>
              )}
              .
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-3">
              <button
                type="button"
                autoFocus
                onClick={confirm}
                className="h-11 rounded-full bg-[#009554] px-6 text-[15px] font-semibold text-white transition-[background-color,scale] duration-150 hover:bg-[#00723d] active:scale-[0.97]"
              >
                {cta}
              </button>
              <Button variant="quiet" size="lg" className="rounded-full px-4" onClick={() => setStep(1)}>
                <ArrowLeft />
                Back to settings
              </Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div key="s3" className="animate-enter">
            <h1 id={headingId} className="text-[32px] leading-[1.1] tracking-tight sm:text-[40px]">
              {when === "now" ? (
                <>
                  <b className="font-bold">Boom. It’s out there.</b>
                  <span className="font-bold text-[var(--o-ink-3)]"> That’s {POST_TOTAL + 1} posts published, keep going!</span>
                </>
              ) : (
                <>
                  <b className="font-bold">All set!</b>
                  <span className="font-bold text-[var(--o-ink-3)]"> Your post will go out on {shortWhen}.</span>
                </>
              )}
            </h1>

            <div className="mt-10 flex animate-pop gap-4 rounded-xl border border-[var(--o-line-2)] p-4 [--i:2]" style={{ "--gap": "120ms" } as CSSProperties}>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold">{title || "Untitled"}</p>
                <p className="mt-1 line-clamp-2 text-[13px] leading-5 text-[var(--o-ink-3)]">{excerpt}</p>
                <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-[var(--o-ink-2)]">
                  <Favicon domain="northwind.studio" size={14} />
                  northwind.studio
                  <span className="font-normal text-[var(--o-ink-3)]">· Ana Ruiz</span>
                </p>
              </div>
              <div className="hidden w-[140px] shrink-0 rounded-md bg-[linear-gradient(135deg,#fee9f6,#f6c6e4_45%,#e99ccb)] sm:block" />
            </div>

            <div className="mt-10 flex flex-wrap gap-3">
              <Button variant="raised" size="lg" className="rounded-full" onClick={onView}>
                View post
              </Button>
              <Link
                href="/app/site"
                onClick={onClose}
                className="group inline-flex h-11 items-center gap-2 rounded-full bg-[#171717] px-5 text-[15px] font-medium text-white transition-[background-color,scale] duration-150 hover:bg-[#171717]/85 active:scale-[0.96]"
              >
                <ArrowLeft size={16} />
                Back to posts
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Accordion({
  icon: Glyph,
  summary,
  open,
  onToggle,
  badge,
  children,
}: {
  icon: Icon;
  summary: string;
  open: boolean;
  onToggle: () => void;
  badge?: string;
  children: ReactNode;
}) {
  const bodyId = useId();
  return (
    <div className="border-b border-[var(--o-line)] py-4">
      <button type="button" aria-expanded={open} aria-controls={bodyId} onClick={onToggle} className="flex w-full items-center gap-3 text-left text-[15px] font-medium">
        <Glyph size={16} className="shrink-0 text-[var(--o-ink-2)]" />
        <span className="min-w-0 truncate">{summary}</span>
        {badge && <span className="rounded bg-[var(--o-fill)] px-1.5 font-mono text-[10px] leading-4 font-semibold text-[var(--o-ink-3)]">{badge}</span>}
        <CaretDown size={14} className={cn("ml-auto shrink-0 text-[var(--o-ink-3)] transition-transform duration-200", open && "rotate-180")} />
      </button>
      {open && (
        <div id={bodyId} className="animate-pop pt-3 pb-5 pl-8 [--gap:0ms]">
          {children}
        </div>
      )}
    </div>
  );
}

function RadioList<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  const name = useId();
  return (
    <div role="radiogroup" className="space-y-1">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <label key={o.value} className="flex cursor-pointer items-center gap-3 py-1 text-[14px]">
            <input type="radio" name={name} checked={on} onChange={() => onChange(o.value)} className="peer sr-only" />
            <span
              aria-hidden
              className={cn(
                "size-4 shrink-0 rounded-full transition-shadow peer-focus-visible:ring-3 peer-focus-visible:ring-[var(--o-accent)]/30",
                on ? "shadow-[inset_0_0_0_5px_#15171a]" : "shadow-[inset_0_0_0_1px_var(--o-box-edge)]",
              )}
            />
            {o.label}
          </label>
        );
      })}
    </div>
  );
}
