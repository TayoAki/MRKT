"use client";

import { ArrowRight, CaretLeft, ChartBar, Check, CircleNotch, Copy, Desktop, DeviceMobile, Eye, PaperPlaneTilt, Prohibit, WarningCircle, X } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useCallback, useEffect, useId, useRef, useState, useTransition, type CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { dateTimeLabel } from "@/lib/datetime";
import { formatNumber, formatPercent } from "@/lib/format";
import { useWorkspace } from "@/components/app/AppShell";
import { EmptyState, Panel } from "@/components/app/Panel";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { ModuleIcon } from "@/components/ui/ModuleIcon";
import { Seg } from "@/components/ui/Seg";
import { StatusBadge } from "@/components/ui/parts";
import {
  cancelScheduleAction,
  createDraftAction,
  resumeCampaignAction,
  duplicateCampaignAction,
  previewEmailAction,
  saveDraftAction,
  sendCampaignAction,
  sendTestAction,
  suggestSubjectsAction,
} from "@/app/app/email/actions";
import { CAMPAIGN_STATUS } from "./CampaignsTable";
import { ComposeReview, buildChecks, type FixTarget } from "./ComposeReview";
import { ComposeSend, longDayLabel, scheduleDays, scheduleInstant, slotTime, timeLabel12, type SendSettings } from "./ComposeSend";
import { ComposeWrite } from "./ComposeWrite";
import { analyzeBody } from "./composer-content";
import { Dialog } from "./Dialog";
import { selectWord } from "./editable";
import type { ComposerData } from "./types";
import { useResetOnHide } from "./useDismiss";

type Step = "write" | "review" | "send";
const STEPS: { id: Step; label: string }[] = [
  { id: "write", label: "Write" },
  { id: "review", label: "Review" },
  { id: "send", label: "Send" },
];

type Patch = Partial<{ subject: string; previewText: string; from: string; audience: string; bodyHtml: string; publishTo: "both" | "email" | "web" }>;

const fromText = (name: string, email: string) => (name ? `${name} <${email}>` : email);

/** True when a scheduled time is less than a minute away (or gone). */
function isPast(at: Date): boolean {
  return at.getTime() < Date.now() + 60_000;
}

/**
 * Campaign composer (SITE_SPEC 7.5): MailCheap's sticky blurred top bar with the Write → Review → Send
 * stepper. Without `data` it creates a draft and replaces the URL with `?id=`.
 */
export function Composer({ data }: { data: ComposerData | null }) {
  if (!data) return <NewDraft />;
  return <ComposerEditor key={data.campaign.id} data={data} />;
}

/** De-dupes draft creation across React's double effects in development. */
let inflight: { at: number; promise: ReturnType<typeof createDraftAction> } | null = null;
function createOnce() {
  if (inflight && Date.now() - inflight.at < 3000) return inflight.promise;
  const promise = createDraftAction();
  inflight = { at: Date.now(), promise };
  return promise;
}

function NewDraft() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    startTransition(async () => {
      const res = await createOnce();
      if (!live) return;
      if ("error" in res) setError(res.error);
      else router.replace(`/app/email/compose?id=${res.id}`);
    });
    return () => {
      live = false;
    };
  }, [router]);
  return (
    <div className="min-h-full">
      <header className="sticky top-0 z-10 flex h-16 items-center gap-2.5 border-b border-[var(--o-line)] bg-[var(--o-canvas)]/80 px-4 backdrop-blur-md lg:px-6">
        <Link href="/app/email" aria-label="Back to campaigns" className="grid size-8 place-items-center rounded-[9px] text-[var(--o-ink-2)] hover:bg-[var(--o-hover)]">
          <CaretLeft size={16} weight="bold" />
        </Link>
        <ModuleIcon module="email" size={24} />
        <h1 className="text-[15px] font-semibold">New campaign</h1>
      </header>
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 lg:px-0">
        {error ? (
          <Panel>
            <EmptyState icon={<WarningCircle />} title="Couldn't start a draft" action={<Button variant="raised" size="app" onClick={() => location.reload()}>Try again</Button>}>
              {error}
            </EmptyState>
          </Panel>
        ) : (
          <div className="flex h-[480px] items-center justify-center gap-2 rounded-xl bg-white text-[13px] text-[var(--o-ink-3)] shadow-[var(--sh-o-panel)]">
            <CircleNotch size={16} className="animate-spin" />
            Starting a draft…
          </div>
        )}
      </div>
    </div>
  );
}

function ComposerEditor({ data }: { data: ComposerData }) {
  const router = useRouter();
  const { toast } = useToast();
  const { workspace } = useWorkspace();
  const tz = workspace.timezone;
  const c = data.campaign;
  const id = c.id;
  const readOnly = c.status !== "draft";
  const [step, setStep] = useState<Step>("write");
  const [subject, setSubject] = useState(c.subject);
  const [preview, setPreview] = useState(c.previewText);
  const [from, setFrom] = useState(fromText(c.fromName, c.fromEmail));
  const [stats, setStats] = useState(() => analyzeBody(c.bodyHtml, data.templateBytes));
  const [send, setSend] = useState<SendSettings>(() => {
    const days = scheduleDays(tz);
    return { where: c.publishTo, audience: c.audience, when: "now", day: days[1].id, time: data.bestTime ? slotTime(data.bestTime.peak.slot) : "9:00" };
  });
  const [confirming, setConfirming] = useState(false);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [save, setSave] = useState<{ state: "saved" | "saving" | "error"; n: number; error?: string }>({ state: "saved", n: 0 });
  const [sending, startSend] = useTransition();
  const [busy, startBusy] = useTransition();
  const pending = useRef<Patch>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bodyHtml = useRef(c.bodyHtml);
  const lastError = useRef<string | null>(null);
  const subjectRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const confirmTitleId = useId();

  useResetOnHide(() => {
    setConfirming(false);
    setPreviewHtml(null);
  });

  /** Sends pending edits now. Resolves false when the save failed. */
  const flush = useCallback(async (): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const patch = pending.current;
    if (!Object.keys(patch).length) return true;
    pending.current = {};
    const res = await saveDraftAction(id, patch);
    if ("error" in res) {
      // Keep the failed fields so the next edit retries them (except an invalid sender, which needs a fix).
      pending.current = { ...patch, ...pending.current };
      if (res.error.startsWith("Write the sender")) delete pending.current.from;
      setSave((s) => ({ state: "error", n: s.n, error: res.error }));
      if (lastError.current !== res.error) toast(res.error);
      lastError.current = res.error;
      return false;
    }
    lastError.current = null;
    setSave((s) => (Object.keys(pending.current).length ? s : { state: "saved", n: s.n + 1 }));
    return true;
  }, [id, toast]);

  const queue = useCallback(
    (patch: Patch) => {
      if (readOnly) return;
      Object.assign(pending.current, patch);
      setSave((s) => (s.state === "saving" ? s : { ...s, state: "saving" }));
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        void flush();
      }, 800);
    },
    [flush, readOnly],
  );

  // Save on the way out, and warn before closing the tab with unsaved edits.
  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (Object.keys(pending.current).length) e.preventDefault();
    };
    window.addEventListener("beforeunload", onUnload);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      if (timer.current) clearTimeout(timer.current);
      if (Object.keys(pending.current).length) {
        const patch = pending.current;
        pending.current = {};
        void saveDraftAction(id, patch);
      }
    };
  }, [id]);

  const onBody = useCallback(
    (html: string) => {
      bodyHtml.current = html;
      setStats(analyzeBody(html, data.templateBytes));
      queue({ bodyHtml: html });
    },
    [queue, data.templateBytes],
  );

  const audience = data.audiences.find((a) => a.id === send.audience);
  const audienceCount = audience?.count ?? 0;
  const emailing = send.where !== "web";
  const checks = buildChecks(subject, preview, stats, {
    audienceLabel: audience?.label ?? "Unknown audience",
    audienceCount,
    emailing,
    postalAddress: data.defaults.postalAddress,
  });
  const days = scheduleDays(tz);
  const day = days.find((d) => d.id === send.day) ?? days[1];
  const whenText = `${longDayLabel(day)} at ${timeLabel12(send.time)}`;
  const index = STEPS.findIndex((s) => s.id === step);
  const fromName = /^(.*?)\s*</.exec(from)?.[1]?.replace(/"/g, "") || from.split("@")[0];
  const direct = send.audience.startsWith("tag:Direct-");
  const content = () => ({ subject, previewText: preview, bodyHtml: bodyHtml.current, from, audience: send.audience });

  function go(next: Step) {
    setStep(next);
    document.getElementById("app-scroll")?.scrollTo({ top: 0 });
  }

  function next() {
    if (step === "write") go("review");
    else if (step === "review") go("send");
    else openConfirm();
  }

  function openConfirm() {
    if (!subject.trim()) {
      toast("Add a subject before sending");
      return fix("subject");
    }
    if (emailing && audienceCount === 0) return toast("Nobody in this audience is subscribed");
    if (send.when === "schedule" && isPast(scheduleInstant(send.day, send.time, tz))) return toast("That time has passed. Pick a later one");
    setConfirming(true);
  }

  /** Review "Fix": back to Write, then focus the field (the Write step is only hidden, so it's there). */
  function fix(target: FixTarget) {
    if (target === "audience") return go("send");
    setStep("write");
    requestAnimationFrame(() => {
      const body = bodyRef.current;
      if (target === "subject") {
        subjectRef.current?.focus();
        subjectRef.current?.select();
      } else if (target === "preview") {
        previewRef.current?.focus();
      } else if (target === "spam" && body && stats.spam[0]) {
        selectWord(body, stats.spam[0]);
      } else if (target === "links" && body) {
        const bad = [...body.querySelectorAll("a")].find((a) => !stats.links.find((l) => l.valid && l.href === (a.getAttribute("href") ?? "").trim()));
        body.focus();
        bad?.scrollIntoView({ block: "center", behavior: "smooth" });
        if (bad) toast("Click the highlighted link to fix its address");
        bad?.animate([{ outline: "2px solid #a65706" }, { outline: "2px solid transparent" }], { duration: 1600 });
      } else {
        body?.focus();
      }
    });
  }

  function confirm() {
    startSend(async () => {
      if (!(await flush())) return;
      const res = await sendCampaignAction(id, send.when === "now" ? { when: "now" } : { when: "schedule", day: send.day, time: send.time });
      if ("error" in res) {
        toast(res.error);
        return;
      }
      setConfirming(false);
      toast(res.status === "sending" ? (emailing ? "Campaign sending" : "Publishing now") : "Campaign scheduled");
      router.push("/app/email");
    });
  }

  function openPreview() {
    startBusy(async () => {
      const res = await previewEmailAction(content());
      if ("error" in res) return toast(res.error);
      setPreviewHtml(res.html);
    });
  }

  function sendTest() {
    startBusy(async () => {
      await flush();
      const res = await sendTestAction(content());
      if ("error" in res) return toast(res.error);
      toast(res.mode === "outbox" ? `Test sent to ${res.to} · it's in the outbox` : `Test sent to ${res.to}`);
    });
  }

  function duplicate() {
    startBusy(async () => {
      const res = await duplicateCampaignAction(id);
      if ("error" in res) return toast(res.error);
      toast("Duplicated as a new draft");
      router.push(`/app/email/compose?id=${res.id}`);
    });
  }

  function resume() {
    startBusy(async () => {
      const res = await resumeCampaignAction(id);
      if ("error" in res) return toast(res.error);
      toast("Sending to the rest of the audience");
    });
  }

  function cancelSchedule() {
    startBusy(async () => {
      const res = await cancelScheduleAction(id);
      if ("error" in res) return toast(res.error);
      toast("Schedule canceled, it's a draft again");
    });
  }

  const suggest = useCallback(async () => {
    const res = await suggestSubjectsAction({ subject, previewText: preview, bodyHtml: bodyHtml.current });
    return "error" in res ? { error: res.error } : { options: res.options };
  }, [subject, preview]);

  const sendLabel =
    send.where === "web"
      ? send.when === "now"
        ? "Publish now"
        : `Schedule for ${day.weekday} ${send.time}`
      : send.when === "now"
        ? `Send to ${formatNumber(audienceCount)}`
        : `Schedule for ${day.weekday} ${send.time}`;
  const status = CAMPAIGN_STATUS[c.status] ?? CAMPAIGN_STATUS.draft;

  return (
    <div className="min-h-full">
      <header className="sticky top-0 z-10 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-b border-[var(--o-line)] bg-[var(--o-canvas)]/80 px-4 py-2 backdrop-blur-md lg:h-16 lg:grid-cols-[minmax(0,1fr)_auto_minmax(max-content,1fr)] lg:gap-6 lg:px-6 lg:py-0">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href="/app/email"
            aria-label="Back to campaigns"
            className="grid size-8 shrink-0 place-items-center rounded-[9px] text-[var(--o-ink-2)] transition-colors hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]"
          >
            <CaretLeft size={16} weight="bold" />
          </Link>
          <ModuleIcon module="email" size={24} className="max-sm:hidden" />
          <h1 className="truncate text-[15px] font-semibold">{subject.trim() || "Untitled campaign"}</h1>
          <StatusBadge tone={status.tone} pulse={status.pulse} compact className="max-sm:hidden">
            {status.label}
          </StatusBadge>
        </div>

        {!readOnly ? (
          <nav aria-label="Steps" className="col-span-2 row-start-2 lg:col-span-1 lg:col-start-2 lg:row-start-1">
            <ol className="grid grid-cols-3 gap-1 rounded-[9px] bg-[var(--o-well)] p-[3px] lg:flex lg:items-center lg:gap-0 lg:bg-transparent lg:p-0">
              {STEPS.map((s, i) => {
                const current = s.id === step;
                const done = i < index;
                return (
                  <li key={s.id} className="flex items-center">
                    {i > 0 && <span aria-hidden className="hidden h-px w-6 bg-[var(--o-line-2)] lg:block" />}
                    <button
                      type="button"
                      aria-current={current ? "step" : undefined}
                      onClick={() => go(s.id)}
                      className={cn(
                        "flex h-8 w-full items-center justify-center gap-2 rounded-[7px] text-[13px] font-medium transition-[color,background-color,box-shadow,scale] duration-150 outline-none focus-visible:ring-3 focus-visible:ring-[var(--o-accent)]/30 active:scale-[0.97] lg:h-9 lg:w-auto lg:rounded-full lg:pr-3.5 lg:pl-1.5",
                        current
                          ? "bg-white text-[var(--o-ink)] shadow-[0_1px_2px_rgba(22,40,58,.12)] lg:bg-transparent lg:shadow-none"
                          : "text-[var(--o-ink-3)] hover:text-[var(--o-ink)] lg:hover:bg-[var(--o-hover)]",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-5 shrink-0 place-items-center rounded-full text-[11px] tabular-nums transition-colors duration-150 lg:size-6 lg:text-xs",
                          current ? "bg-[#171717] text-white" : done ? "bg-[#009767] text-white" : "bg-white shadow-border",
                        )}
                      >
                        {done ? <Check size={12} weight="bold" /> : i + 1}
                      </span>
                      {s.label}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
        ) : (
          <span className="hidden lg:block" />
        )}

        <div className="col-start-2 row-start-1 flex items-center justify-end gap-2 lg:col-start-3">
          {!readOnly && (
            <span aria-live="polite" className="hidden min-w-14 items-center justify-end gap-1.5 text-xs text-[var(--o-ink-3)] sm:flex" title={save.error}>
              {save.state === "saving" ? (
                "Saving…"
              ) : save.state === "error" ? (
                <span className="flex items-center gap-1 text-[var(--o-warn)]">
                  <WarningCircle size={13} />
                  Not saved
                </span>
              ) : (
                <>
                  <svg key={save.n} viewBox="0 0 16 16" className="size-3.5 text-[#00bb7f]" aria-hidden>
                    <path
                      d="M3.5 8.5l3 3 6-7"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray="16"
                      className="animate-draw [animation-duration:450ms]"
                      style={{ "--len": 16 } as CSSProperties}
                    />
                  </svg>
                  Saved
                </>
              )}
            </span>
          )}
          <Button variant="raised" size="app" className="max-sm:hidden" onClick={openPreview} disabled={busy}>
            <Eye />
            Preview
          </Button>
          {readOnly ? (
            <Button variant="ink" size="app" onClick={duplicate} disabled={busy}>
              <Copy />
              Duplicate
            </Button>
          ) : (
            <Button variant="ink" size="app" onClick={next}>
              {step === "write" ? "Next: review" : step === "review" ? "Next: send" : "Send"}
              {step !== "send" && <ArrowRight />}
            </Button>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 lg:px-0">
        {readOnly && (
          <StatusCard data={data} tz={tz} busy={busy} onCancel={cancelSchedule} onResume={resume} />
        )}
        <div hidden={step !== "write"}>
          <ComposeWrite
            subject={subject}
            onSubject={(v) => {
              setSubject(v);
              queue({ subject: v });
            }}
            preview={preview}
            onPreview={(v) => {
              setPreview(v);
              queue({ previewText: v });
            }}
            from={from}
            onFrom={(v) => {
              setFrom(v);
              queue({ from: v });
            }}
            audience={send.audience}
            onAudience={(v) => {
              setSend((s) => ({ ...s, audience: v }));
              queue({ audience: v });
            }}
            audiences={data.audiences}
            initialBody={c.bodyHtml}
            onBody={onBody}
            subjectRef={subjectRef}
            previewRef={previewRef}
            bodyRef={bodyRef}
            readOnly={readOnly}
            footer={{
              postalAddress: data.defaults.postalAddress,
              note: direct ? `You are receiving this email from ${data.defaults.workspaceName}.` : `You are receiving this because you subscribed to ${data.defaults.newsletterName}.`,
            }}
            siteDomain={data.defaults.siteDomain}
            onSuggest={suggest}
          />
        </div>
        {step === "review" && (
          <ComposeReview
            checks={checks}
            subject={subject}
            preview={preview}
            fromName={fromName}
            onFix={fix}
            actions={
              <>
                <Button variant="raised" size="app" onClick={sendTest} disabled={busy}>
                  <PaperPlaneTilt />
                  Send a test to me
                </Button>
                <Button variant="quiet" size="app" onClick={openPreview} disabled={busy}>
                  <Eye />
                  Preview the email
                </Button>
              </>
            }
          />
        )}
        {step === "send" && (
          <ComposeSend
            value={send}
            onChange={(p) => {
              setSend((s) => ({ ...s, ...p }));
              if (p.where) queue({ publishTo: p.where });
              if (p.audience) queue({ audience: p.audience });
            }}
            onSend={openConfirm}
            sendLabel={sendLabel}
            audiences={data.audiences}
            unsubscribed={data.unsubscribed}
            timezone={tz}
            siteDomain={data.defaults.siteDomain}
            bestTime={data.bestTime}
            disabled={readOnly}
          />
        )}
      </div>

      {confirming && (
        <Dialog onClose={() => !sending && setConfirming(false)} labelledBy={confirmTitleId}>
          <h2 id={confirmTitleId} className="text-[20px] leading-7 font-semibold tracking-[-0.01em]">
            {send.where === "web" ? "Publish on your website?" : `Send to ${formatNumber(audienceCount)} contact${audienceCount === 1 ? "" : "s"}?`}
          </h2>
          <p className="mt-2 text-[13px] leading-5 text-[var(--o-ink-2)]">
            “{subject.trim() || "Untitled campaign"}”{" "}
            {send.when === "now" ? "goes out as soon as you confirm" : `goes out ${whenText}`}
            {send.where === "web"
              ? ` as a post on ${data.defaults.siteDomain}.`
              : ` to ${(audience?.label ?? "your audience").toLowerCase()}${send.where === "both" ? `, and is published on ${data.defaults.siteDomain}` : ""}.`}
            {send.where !== "web" && " Sent emails can’t be recalled."}
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="raised" size="app" onClick={() => setConfirming(false)} disabled={sending}>
              Cancel
            </Button>
            <Button variant="ink" size="app" onClick={confirm} autoFocus disabled={sending}>
              {sending ? "One moment…" : send.when === "now" ? (send.where === "web" ? "Publish now" : "Send now") : "Schedule"}
            </Button>
          </div>
        </Dialog>
      )}

      {previewHtml !== null && (
        <EmailPreview
          html={previewHtml}
          subject={subject}
          preview={preview}
          from={from}
          sample={`${data.sample.firstName} ${data.sample.lastName}`.trim()}
          onClose={() => setPreviewHtml(null)}
          onTest={readOnly ? undefined : sendTest}
          busy={busy}
        />
      )}
    </div>
  );
}

/** Banner for campaigns that can't be edited: sent, sending or scheduled. */
function StatusCard({ data, tz, busy, onCancel, onResume }: { data: ComposerData; tz: string; busy: boolean; onCancel: () => void; onResume: () => void }) {
  const c = data.campaign;
  const s = data.stats;
  return (
    <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl bg-white px-4 py-3.5 shadow-[var(--sh-o-panel)]">
      <div className="min-w-0 flex-1">
        {c.status === "scheduled" ? (
          <>
            <p className="font-medium">Scheduled for {c.scheduledAt ? dateTimeLabel(c.scheduledAt, tz) : "later"}</p>
            <p className="text-xs text-[var(--o-ink-3)]">Cancel the schedule to edit it again.</p>
          </>
        ) : (
          <>
            <p className="font-medium">
              {c.status === "sending"
                ? "Sending now"
                : c.status === "paused"
                  ? `Paused after ${formatNumber(s?.recipients ?? c.recipients)} sends`
                  : c.publishTo === "web"
                    ? "Published on the website"
                    : `Sent to ${formatNumber(s?.recipients ?? c.recipients)} ${(s?.recipients ?? c.recipients) === 1 ? "person" : "people"}`}
              {c.sentAt && c.status !== "sending" && <span className="font-normal text-[var(--o-ink-3)]"> · {dateTimeLabel(c.sentAt, tz)}</span>}
            </p>
            {s && c.publishTo !== "web" && (
              <p className="text-xs text-[var(--o-ink-3)] tabular-nums">
                {s.openRate === null ? "No opens yet" : `${formatPercent(s.openRate)} opened`} · {s.clickRate === null ? "no clicks yet" : `${formatPercent(s.clickRate)} clicked`}
                {s.unsubscribed > 0 && ` · ${formatNumber(s.unsubscribed)} unsubscribed`}
              </p>
            )}
          </>
        )}
      </div>
      {c.status === "scheduled" ? (
        <Button variant="raised" size="app" onClick={onCancel} disabled={busy}>
          <Prohibit />
          Cancel schedule
        </Button>
      ) : (
        <>
          {c.status === "paused" && (
            <Button variant="raised" size="app" onClick={onResume} disabled={busy}>
              <PaperPlaneTilt />
              Resume sending
            </Button>
          )}
          {data.postSlug && (
            <Button variant="quiet" size="app" href={`/blog/${data.postSlug}`} target="_blank">
              View post
            </Button>
          )}
          {c.publishTo !== "web" && (
            <Button variant="raised" size="app" href={`/app/email?report=${c.id}`}>
              <ChartBar />
              View report
            </Button>
          )}
        </>
      )}
    </div>
  );
}

function EmailPreview({
  html,
  subject,
  preview,
  from,
  sample,
  onClose,
  onTest,
  busy,
}: {
  html: string;
  subject: string;
  preview: string;
  from: string;
  sample: string;
  onClose: () => void;
  onTest?: () => void;
  busy: boolean;
}) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  return (
    <Dialog onClose={onClose} label="Email preview" className="flex h-[calc(100dvh-32px)] max-h-[900px] w-[760px] flex-col p-0">
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-[var(--o-line)] px-5">
        <h2 className="text-[15px] font-semibold">Preview</h2>
        <span className="hidden truncate text-xs text-[var(--o-ink-3)] sm:block">As {sample || "a subscriber"} sees it</span>
        <div className="ml-auto flex items-center gap-2">
          {onTest && (
            <Button variant="raised" size="app" onClick={onTest} disabled={busy}>
              <PaperPlaneTilt />
              Send a test
            </Button>
          )}
          <Seg
            value={device}
            onChange={setDevice}
            ariaLabel="Device"
            options={[
              { value: "desktop", label: "Desktop", icon: <Desktop size={14} /> },
              { value: "mobile", label: "Mobile", icon: <DeviceMobile size={14} /> },
            ]}
          />
          <button type="button" onClick={onClose} aria-label="Close preview" className="grid size-8 place-items-center rounded-[9px] text-[var(--o-ink-3)] hover:bg-[var(--o-hover)]">
            <X size={16} />
          </button>
        </div>
      </div>
      <div className="shrink-0 border-b border-[var(--o-line)] bg-white px-5 py-3 text-[13px]">
        <p className="truncate font-semibold">{subject || "No subject"}</p>
        <p className="mt-0.5 truncate text-xs text-[var(--o-ink-3)]">
          {from}
          {preview && ` · ${preview}`}
        </p>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden bg-[var(--o-canvas)] p-4">
        <iframe
          title="Email preview"
          sandbox=""
          srcDoc={html}
          className={cn("mx-auto block h-full rounded-xl bg-white shadow-[var(--sh-o-panel)] transition-[max-width] duration-300", device === "mobile" ? "w-full max-w-[380px]" : "w-full max-w-[680px]")}
        />
      </div>
    </Dialog>
  );
}
