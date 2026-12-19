"use client";

import {
  ArrowLeft,
  ArrowRight,
  Butterfly,
  CaretDown,
  Check,
  CircleNotch,
  Clock,
  Globe,
  InstagramLogo,
  LinkedinLogo,
  MastodonLogo,
  PaperPlaneTilt,
  ShareNetwork,
  ThreadsLogo,
  UsersThree,
  WebhooksLogo,
  X,
  XLogo,
  YoutubeLogo,
  type Icon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useId, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { zonedParts, zonedTime } from "@/lib/datetime";
import { formatNumber } from "@/lib/format";
import { useWorkspace } from "@/components/app/AppShell";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { Favicon } from "@/components/ui/parts";
import { publishPost } from "@/app/app/site/actions";
import { coverStyle } from "./post-meta";
import type { AudienceOption, PublishOptions } from "./types";

export type PublishDone = { status: "published" | "scheduled" | "emailed"; slug?: string; scheduledAt?: Date; emailed: boolean };

type Send = "both" | "publish" | "email";
type Row = "send" | "recipients" | "social" | "when";

const SEND: { id: Send; label: string }[] = [
  { id: "both", label: "Publish and email" },
  { id: "publish", label: "Publish only" },
  { id: "email", label: "Email only" },
];
const NETWORK_GLYPH: Record<string, { icon: Icon; color: string; label: string }> = {
  linkedin: { icon: LinkedinLogo, color: "#0a66c2", label: "LinkedIn" },
  x: { icon: XLogo, color: "#000000", label: "X" },
  threads: { icon: ThreadsLogo, color: "#000000", label: "Threads" },
  bluesky: { icon: Butterfly, color: "#0085ff", label: "Bluesky" },
  mastodon: { icon: MastodonLogo, color: "#6364ff", label: "Mastodon" },
  instagram: { icon: InstagramLogo, color: "#e1306c", label: "Instagram" },
  youtube: { icon: YoutubeLogo, color: "#ff0000", label: "YouTube" },
  webhook: { icon: WebhooksLogo, color: "#394047", label: "Webhook" },
};
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n: number) => String(n).padStart(2, "0");

function listWords(words: string[]): string {
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/** Tomorrow at 9:00 in the workspace time zone, as date/time input values. */
function tomorrowNine(tz: string): { date: string; time: string; min: string } {
  const now = zonedParts(new Date(), tz);
  const t = zonedParts(zonedTime(now.year, now.month, now.day, 12, 0, tz).getTime() + 86_400_000, tz);
  return { date: `${t.year}-${pad(t.month)}-${pad(t.day)}`, time: "09:00", min: `${now.year}-${pad(now.month)}-${pad(now.day)}` };
}

/**
 * Ghost publish flow (SITE_SPEC 7.8): fullscreen, three steps — options (accordion rows, with MRKT's
 * Social row), a plain-English confirmation, then the "Boom" completion with a bookmark preview.
 * The final button publishes for real (and enqueues the newsletter / social jobs) or schedules it.
 */
export function PublishFlow({
  postId,
  title,
  excerpt,
  cover,
  authorName,
  emailed,
  options,
  onDone,
  onClose,
}: {
  postId: string;
  title: string;
  excerpt: string;
  cover: string | null;
  authorName: string;
  emailed: boolean;
  options: PublishOptions;
  onDone: (r: PublishDone) => void;
  onClose: () => void;
}) {
  const { workspace } = useWorkspace();
  const { toast } = useToast();
  const tz = workspace.timezone;
  const [defaults] = useState(() => tomorrowNine(tz));
  const subscribers = options.audiences.find((a) => a.id === "all")?.count ?? 0;
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [open, setOpen] = useState<Row | null>(null);
  const [send, setSend] = useState<Send>(emailed || subscribers === 0 ? "publish" : "both");
  const [audienceId, setAudienceId] = useState<AudienceOption["id"]>("all");
  const [social, setSocial] = useState<Set<string>>(() => new Set());
  const [when, setWhen] = useState<"now" | "later">("now");
  const [date, setDate] = useState(defaults.date);
  const [time, setTime] = useState(defaults.time);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ publishedCount: number; slug: string; whenLabel?: string } | null>(null);
  const headingId = useId();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !pending && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, pending]);

  const emailing = send !== "publish";
  const publishing = send !== "email";
  const audience = options.audiences.find((a) => a.id === audienceId) ?? options.audiences[0];
  const channels = options.channels.filter((c) => social.has(c.id));
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const at = zonedTime(y || 2026, m || 1, d || 1, hh || 0, mm || 0, tz);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, (m || 1) - 1, d || 1)).getUTCDay()];
  const timeText = `${hh % 12 || 12}:${pad(mm || 0)} ${hh < 12 ? "AM" : "PM"}`;
  const shortWhen = `${MONTHS[(m || 1) - 1]} ${d} at ${timeText}`;
  const longWhen = `${weekday}, ${shortWhen}`;

  const action = send === "both" ? "Publish & send" : send === "publish" ? "Publish" : "Send";
  const cta = when === "now" ? `${action}, right now` : `${action}, on ${MONTHS[(m || 1) - 1]} ${d}`;

  function toggleChannel(id: string) {
    setSocial((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function cont() {
    if (emailing && emailed) {
      toast("This post was already sent as a newsletter");
      return;
    }
    if (when === "later" && at.getTime() < Date.now() + 60_000) {
      toast("Pick a time in the future");
      setOpen("when");
      return;
    }
    setStep(2);
  }

  function confirm() {
    startTransition(async () => {
      const res = await publishPost(postId, {
        mode: send,
        audience: audience.id,
        channelIds: [...social],
        when,
        at: when === "later" ? { date, time } : undefined,
      });
      if ("error" in res) {
        toast(res.error);
        return;
      }
      setResult({ publishedCount: res.publishedCount, slug: res.slug, whenLabel: res.whenLabel });
      onDone({ status: res.status, slug: res.slug || undefined, scheduledAt: res.status === "scheduled" ? at : undefined, emailed: emailing });
      setStep(3);
    });
  }

  const viewUrl = when === "now" && publishing && result?.slug ? `/blog/${result.slug}` : `/blog/preview/${postId}`;
  const thumb = coverStyle(cover) ?? { backgroundImage: "linear-gradient(135deg,#fee9f6,#f6c6e4 45%,#e99ccb)" };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby={headingId} className="fixed inset-0 z-50 animate-fade-in overflow-y-auto bg-white">
      <button
        type="button"
        onClick={onClose}
        disabled={pending}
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
                <RadioList
                  value={send}
                  onChange={setSend}
                  options={SEND.map((s) => ({
                    value: s.id,
                    label: s.label,
                    disabled: s.id !== "publish" && (emailed || subscribers === 0),
                  }))}
                />
                {(emailed || subscribers === 0) && (
                  <p className="mt-3 text-[13px] text-[var(--o-ink-3)]">
                    {emailed ? "This post was already sent as a newsletter." : "No one is subscribed yet, so there is nobody to email."}
                  </p>
                )}
              </Accordion>

              {emailing && (
                <Accordion
                  icon={UsersThree}
                  summary={`${audience.label} · ${formatNumber(audience.count)}`}
                  open={open === "recipients"}
                  onToggle={() => setOpen(open === "recipients" ? null : "recipients")}
                >
                  <RadioList
                    value={audienceId}
                    onChange={setAudienceId}
                    options={options.audiences.map((a) => ({ value: a.id, label: `${a.label} · ${formatNumber(a.count)}`, hint: a.description, disabled: a.count === 0 }))}
                  />
                  <p className="mt-4 flex items-center gap-3 text-[14px]">
                    <span className="text-[var(--o-ink-3)]">Newsletter</span>
                    <span className="font-medium">{options.newsletterName}</span>
                  </p>
                </Accordion>
              )}

              <Accordion
                icon={ShareNetwork}
                summary={channels.length ? `Queue on ${listWords(channels.map((c) => NETWORK_GLYPH[c.network]?.label ?? c.network))}` : "No social posts"}
                open={open === "social"}
                onToggle={() => setOpen(open === "social" ? null : "social")}
                badge="MRKT"
              >
                {options.channels.length === 0 ? (
                  <p className="text-[14px] text-[var(--o-ink-2)]">
                    No social channels are connected.{" "}
                    <Link href="/app/social" className="font-medium text-[var(--o-accent)] hover:underline">
                      Connect one
                    </Link>{" "}
                    to announce posts automatically.
                  </p>
                ) : (
                  <>
                    <div className="space-y-2">
                      {options.channels.map((c) => {
                        const on = social.has(c.id);
                        const g = NETWORK_GLYPH[c.network] ?? { icon: Globe, color: "#394047", label: c.network };
                        return (
                          <label key={c.id} className="flex cursor-pointer items-center gap-3 py-1 text-[14px]">
                            <input type="checkbox" checked={on} onChange={() => toggleChannel(c.id)} className="peer sr-only" />
                            <span
                              aria-hidden
                              className={cn(
                                "grid size-4 shrink-0 place-items-center rounded-[4px] transition-colors peer-focus-visible:ring-3 peer-focus-visible:ring-[var(--o-accent)]/30",
                                on ? "bg-[#15171a] text-white" : "shadow-[inset_0_0_0_1px_var(--o-box-edge)]",
                              )}
                            >
                              {on && <Check size={11} weight="bold" />}
                            </span>
                            <span className="grid size-5 shrink-0 place-items-center rounded-[5px] text-white" style={{ background: g.color }}>
                              <g.icon size={13} weight="fill" />
                            </span>
                            <span className="min-w-0 truncate">
                              {c.name}
                              <span className="text-[var(--o-ink-3)]">
                                {" "}
                                · {g.label}
                                {c.handle ? ` · ${c.handle}` : ""}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                    <p className="mt-3 text-[13px] text-[var(--o-ink-3)]">Queue a post on each, using the excerpt.</p>
                  </>
                )}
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
                  <div className="mt-3 flex flex-wrap items-center gap-2 pl-7">
                    <input
                      type="date"
                      aria-label="Date"
                      value={date}
                      min={defaults.min}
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
                    <span className="text-xs text-[var(--o-ink-3)]">{tz.replace(/_/g, " ")}</span>
                  </div>
                )}
              </Accordion>
            </div>

            <Button variant="ink" size="lg" className="mt-10 rounded-full" onClick={cont}>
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
              {publishing && emailing && (channels.length ? ", " : " and ")}
              {emailing && (
                <>
                  delivered to{" "}
                  <b className="font-bold">
                    {formatNumber(audience.count)} {audience.id === "all" ? "subscribers" : audience.label.toLowerCase()}
                  </b>{" "}
                  of <b className="font-bold">{options.newsletterName}</b>
                </>
              )}
              {channels.length > 0 && (
                <>
                  {" "}and queued on{" "}
                  <b className="font-bold">
                    {channels.length} social channel{channels.length === 1 ? "" : "s"}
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
                disabled={pending}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#009554] px-6 text-[15px] font-semibold text-white transition-[background-color,scale] duration-150 hover:bg-[#00723d] active:scale-[0.97] disabled:opacity-70"
              >
                {pending && <CircleNotch size={16} className="animate-spin" />}
                {cta}
              </button>
              <Button variant="quiet" size="lg" className="rounded-full px-4" disabled={pending} onClick={() => setStep(1)}>
                <ArrowLeft />
                Back to settings
              </Button>
            </div>
          </div>
        )}

        {step === 3 && result && (
          <div key="s3" className="animate-enter">
            <h1 id={headingId} className="text-[32px] leading-[1.1] tracking-tight sm:text-[40px]">
              {when === "later" ? (
                <>
                  <b className="font-bold">All set.</b>
                  <span className="font-bold text-[var(--o-ink-3)]"> Your post will go out on {shortWhen}.</span>
                </>
              ) : publishing ? (
                <>
                  <b className="font-bold">Boom. It’s out there.</b>
                  <span className="font-bold text-[var(--o-ink-3)]">
                    {" "}
                    That’s {formatNumber(result.publishedCount)} post{result.publishedCount === 1 ? "" : "s"} published, keep going.
                  </span>
                </>
              ) : (
                <>
                  <b className="font-bold">Sent. It’s on its way.</b>
                  <span className="font-bold text-[var(--o-ink-3)]"> Delivering to {formatNumber(audience.count)} readers of {options.newsletterName}.</span>
                </>
              )}
            </h1>

            <div className="mt-10 flex animate-pop gap-4 rounded-xl border border-[var(--o-line-2)] p-4 [--i:2]" style={{ "--gap": "120ms" } as CSSProperties}>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold">{title || "Untitled"}</p>
                <p className="mt-1 line-clamp-2 text-[13px] leading-5 text-[var(--o-ink-3)]">{excerpt}</p>
                <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-[var(--o-ink-2)]">
                  <Favicon domain={options.siteDomain} size={14} />
                  {options.siteDomain}
                  {authorName && <span className="font-normal text-[var(--o-ink-3)]">· {authorName}</span>}
                </p>
              </div>
              <div className="hidden w-[140px] shrink-0 rounded-md bg-cover bg-center sm:block" style={thumb} />
            </div>

            <div className="mt-10 flex flex-wrap gap-3">
              <a
                href={viewUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center rounded-full bg-[var(--o-raised)] px-5 text-[15px] font-medium text-[var(--o-ink)] shadow-[var(--sh-o-raised)] transition-[background-color,scale] duration-150 hover:bg-white active:scale-[0.96]"
              >
                View post
              </a>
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

function RadioList<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; hint?: string; disabled?: boolean }[];
}) {
  const name = useId();
  return (
    <div role="radiogroup" className="space-y-1">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <label key={o.value} className={cn("flex items-center gap-3 py-1 text-[14px]", o.disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer")}>
            <input type="radio" name={name} checked={on} disabled={o.disabled} onChange={() => onChange(o.value)} className="peer sr-only" />
            <span
              aria-hidden
              className={cn(
                "size-4 shrink-0 rounded-full transition-shadow peer-focus-visible:ring-3 peer-focus-visible:ring-[var(--o-accent)]/30",
                on ? "shadow-[inset_0_0_0_5px_#15171a]" : "shadow-[inset_0_0_0_1px_var(--o-box-edge)]",
              )}
            />
            <span>
              {o.label}
              {o.hint && <span className="ml-2 text-[13px] text-[var(--o-ink-3)]">{o.hint}</span>}
            </span>
          </label>
        );
      })}
    </div>
  );
}
