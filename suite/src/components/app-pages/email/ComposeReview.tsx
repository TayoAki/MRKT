"use client";

import {
  At,
  BracketsCurly,
  Check,
  EnvelopeSimple,
  LinkSimple,
  ProhibitInset,
  Scales,
  TextAa,
  UsersThree,
  WarningCircle,
  type Icon,
} from "@phosphor-icons/react";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { SPAM_WORDS, type BodyStats } from "./composer-content";
import { DEFAULT_FALLBACKS, isMergeField } from "./email-merge";

export type FixTarget = "subject" | "preview" | "body" | "spam" | "links" | "merge" | "audience";

export type PresendCheck = {
  id: string;
  icon: Icon;
  title: string;
  detail: string;
  ok: boolean;
  fix?: FixTarget;
};

export type CheckContext = { audienceLabel: string; audienceCount: number; emailing: boolean; postalAddress: string };

const plural = (n: number, one: string, many = `${one}s`) => `${formatNumber(n)} ${n === 1 ? one : many}`;

/** Pre-send checks from the live draft (SITE_SPEC 7.5 Review). */
const hasWord = (text: string, w: string) => new RegExp(`(^|[^a-z-])${w.replace(/[%]/g, "\\%")}($|[^a-z-])`, "i").test(text);

export function buildChecks(subject: string, preview: string, stats: BodyStats, ctx: CheckContext): PresendCheck[] {
  const len = subject.trim().length;
  const spamSubject = SPAM_WORDS.filter((w) => hasWord(subject, w));
  const spamPreview = SPAM_WORDS.filter((w) => hasWord(preview, w));
  const spam = [...new Set([...spamSubject, ...spamPreview, ...stats.spam])];
  const spamFix: FixTarget = spamSubject.length ? "subject" : spamPreview.length ? "preview" : "spam";
  const subjectOk = len >= 10 && len <= 60;
  const badLinks = stats.links.filter((l) => !l.valid);
  const hosts = [...new Set(stats.links.map((l) => l.host).filter(Boolean))] as string[];
  const unknown = [...new Set(stats.merges.filter((m) => !m.known).map((m) => m.key))];
  const fallbacks = [
    ...new Set(
      stats.merges
        .filter((m) => m.known)
        .map((m) => (m.fallback !== null ? m.fallback : isMergeField(m.key) ? DEFAULT_FALLBACKS[m.key] : ""))
        .filter(Boolean),
    ),
  ];
  return [
    {
      id: "subject",
      icon: TextAa,
      title: "Subject length",
      detail: len === 0 ? "Missing" : `${len} characters · ${subjectOk ? "good" : len < 10 ? "too short" : "may be cut off in inboxes"}`,
      ok: subjectOk,
      fix: "subject",
    },
    {
      id: "preview",
      icon: EnvelopeSimple,
      title: "Preview text",
      detail: preview.trim() ? "Set" : "Missing, inboxes will show the first line of the body",
      ok: preview.trim().length > 0,
      fix: "preview",
    },
    ...(ctx.emailing
      ? [
          {
            id: "audience",
            icon: UsersThree,
            title: "Audience",
            detail: `${ctx.audienceLabel} · ${ctx.audienceCount === 0 ? "nobody can receive it" : plural(ctx.audienceCount, "person", "people")}`,
            ok: ctx.audienceCount > 0,
            fix: "audience" as const,
          },
        ]
      : []),
    {
      id: "links",
      icon: LinkSimple,
      title: "Links",
      detail:
        stats.links.length === 0
          ? "No links"
          : badLinks.length
            ? `${plural(badLinks.length, "link")} without a valid address${badLinks[0].href ? `: “${badLinks[0].href.slice(0, 40)}”` : ""}`
            : `${plural(stats.links.length, "link")}${hosts.length ? ` to ${hosts.slice(0, 2).join(", ")}${hosts.length > 2 ? ` and ${hosts.length - 2} more` : ""}` : ""} · clicks are tracked`,
      ok: badLinks.length === 0,
      fix: "links",
    },
    {
      id: "merge",
      icon: BracketsCurly,
      title: "Merge tags",
      detail:
        stats.merges.length === 0
          ? "None used"
          : unknown.length
            ? `Unknown ${unknown.length === 1 ? "tag" : "tags"}: ${unknown.map((k) => `{{${k}}}`).join(", ")}`
            : `${plural(stats.merges.length, "tag")}${fallbacks.length ? ` · fallback ${fallbacks.map((f) => `“${f}”`).join(", ")}` : ""}`,
      ok: unknown.length === 0,
      fix: "merge",
    },
    {
      id: "unsubscribe",
      icon: ProhibitInset,
      title: "Unsubscribe link",
      detail: ctx.postalAddress ? "In the footer, with your postal address and one-click unsubscribe" : "In the footer · add a postal address in Settings",
      ok: true,
    },
    {
      id: "size",
      icon: Scales,
      title: "Email size",
      detail: `${stats.sizeKb} KB · ${stats.sizeKb < 102 ? "under 102 KB" : "Gmail may clip it"}`,
      ok: stats.sizeKb < 102,
      fix: "body",
    },
    {
      id: "spam",
      icon: WarningCircle,
      title: "Spam words",
      detail:
        spam.length === 0
          ? "None found in the subject, preview text or body"
          : `${spam.length} word${spam.length === 1 ? "" : "s"} to review: ${spam.map((w) => `“${w}”`).join(", ")}${spamSubject.length ? " (in the subject)" : spamPreview.length ? " (in the preview text)" : ""}`,
      ok: spam.length === 0,
      fix: spamFix,
    },
  ];
}

export function ComposeReview({
  checks,
  subject,
  preview,
  fromName,
  onFix,
  actions,
}: {
  checks: PresendCheck[];
  subject: string;
  preview: string;
  fromName: string;
  onFix: (target: FixTarget) => void;
  actions?: ReactNode;
}) {
  const open = checks.filter((c) => !c.ok).length;
  return (
    <>
      <div className="overflow-hidden rounded-xl bg-white shadow-[var(--sh-o-panel)]">
        <div className="flex h-12 items-center gap-2 px-4 shadow-[inset_0_-1px_0_var(--o-line)]">
          <h2 className="text-[15px] font-semibold">Checklist</h2>
          <span className={cn("ml-auto text-xs", open ? "text-[var(--o-warn)]" : "text-[#009767]")}>
            {open ? `${open} to review` : "Ready to send"}
          </span>
        </div>
        <ul>
          {checks.map((c, i) => (
            <li
              key={c.id}
              className="flex animate-enter items-center gap-3 px-4 py-3 shadow-[inset_0_-1px_0_var(--o-line)] last:shadow-none"
              style={{ "--stagger": i * 0.4 } as CSSProperties}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--o-fill)] text-[var(--o-ink-2)]">
                <c.icon size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-[var(--o-ink)]">{c.title}</span>
                <span className={cn("block truncate text-xs tabular-nums", c.ok ? "text-[var(--o-ink-3)]" : "text-[var(--o-warn)]")}>{c.detail}</span>
              </span>
              {c.ok ? (
                <span className="grid size-6 place-items-center rounded-full bg-[#009767]/10 text-[#009767]" aria-label="Passed">
                  <Check size={13} weight="bold" />
                </span>
              ) : (
                <Button variant="raised" size="xs" onClick={() => c.fix && onFix(c.fix)}>
                  Fix
                </Button>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-10 flex flex-col items-center">
        <p className="mb-4 flex items-center gap-1.5 text-xs text-[var(--o-ink-3)]">
          <At size={13} />
          How it lands in an inbox
        </p>
        <PhonePreview subject={subject} preview={preview} fromName={fromName} />
        {actions && <div className="mt-6 flex items-center gap-2">{actions}</div>}
      </div>
    </>
  );
}

const INBOX = [
  { from: "Lumen Labs", subject: "Your December invoice", preview: "Thanks for your payment. Your receipt is attached.", time: "8:12" },
  { from: "Fieldnote", subject: "Weekly digest: 12 new notes", preview: "Here is what your team wrote this week.", time: "7:40" },
  { from: "Harbor & Pine", subject: "Your order has shipped", preview: "Track your parcel, it should arrive on Friday.", time: "Yesterday" },
  { from: "Kestrel Bank", subject: "Your statement is ready", preview: "Your November statement is now available.", time: "Yesterday" },
];

/** iPhone-like inbox with this email on top, highlighted. */
export function PhonePreview({ subject, preview, fromName }: { subject: string; preview: string; fromName: string }) {
  return (
    <div className="w-[300px] rounded-[40px] border-[10px] border-[#0e1318] bg-white p-3 shadow-[0_24px_48px_-24px_rgba(14,19,24,.35)]">
      <div className="flex items-center justify-between px-3 pt-0.5 text-[11px] font-semibold">
        <span>9:41</span>
        <span className="h-[18px] w-[72px] rounded-full bg-[#0e1318]" />
        <span className="flex gap-0.5">
          <span className="h-2 w-3 rounded-[2px] bg-[#0e1318]" />
          <span className="h-2 w-1.5 rounded-[2px] bg-[#0e1318]/40" />
        </span>
      </div>
      <p className="mt-4 px-1 text-[22px] leading-7 font-bold tracking-tight">Inbox</p>
      <div className="mx-1 mt-2 h-7 rounded-lg bg-[#0e1318]/[0.06]" />
      <ul className="mt-2">
        <InboxRow from={fromName} subject={subject || "No subject"} preview={preview || "No preview text"} time="9:00" highlight />
        {INBOX.map((m) => (
          <InboxRow key={m.from} {...m} />
        ))}
      </ul>
    </div>
  );
}

function InboxRow({ from, subject, preview, time, highlight }: { from: string; subject: string; preview: string; time: string; highlight?: boolean }) {
  return (
    <li className={cn("relative rounded-xl px-3 py-2.5", highlight ? "bg-[#e6f6eb]" : "shadow-[inset_0_-1px_0_var(--o-line)]")}>
      {highlight && <span className="absolute top-[15px] left-1 size-1.5 rounded-full bg-[#1a5fd8]" />}
      <p className="flex items-baseline justify-between gap-2">
        <span className="truncate text-[13px] font-semibold">{from}</span>
        <span className="shrink-0 text-[11px] text-[var(--o-ink-3)]">{time}</span>
      </p>
      <p className="truncate text-[12px] leading-4 font-medium">{subject}</p>
      <p className="line-clamp-2 text-[12px] leading-4 text-[var(--o-ink-3)]">{preview}</p>
    </li>
  );
}
