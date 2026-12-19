"use client";

import { ArrowRight, CaretLeft, Check, Desktop, DeviceMobile, Eye, X } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatNumber, MONTHS } from "@/lib/format";
import { AUDIENCES, SCHEDULE_DAYS, SENDER, type AudienceId } from "@/lib/mock/email";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { ModuleIcon } from "@/components/ui/ModuleIcon";
import { Seg } from "@/components/ui/Seg";
import { StatusBadge } from "@/components/ui/parts";
import { ComposeReview, buildChecks, type FixTarget } from "./ComposeReview";
import { ComposeSend, type SendSettings } from "./ComposeSend";
import { ComposeWrite } from "./ComposeWrite";
import { analyzeBody, DEFAULT_BODY, DEFAULT_PREVIEW, DEFAULT_SUBJECT, EMAIL_PROSE } from "./composer-content";
import { selectWord } from "./editable";
import { useResetOnHide } from "./useDismiss";

type Step = "write" | "review" | "send";
const STEPS: { id: Step; label: string }[] = [
  { id: "write", label: "Write" },
  { id: "review", label: "Review" },
  { id: "send", label: "Send" },
];

const WEEKDAY_LONG: Record<string, string> = {
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
  Sat: "Saturday",
  Sun: "Sunday",
};

/**
 * Campaign composer (SITE_SPEC 7.5): MailCheap's sticky blurred top bar with the Write → Review → Send
 * stepper. The Write step stays mounted (hidden) so the body keeps its content across steps.
 */
export function Composer() {
  const router = useRouter();
  const { toast } = useToast();
  const [step, setStep] = useState<Step>("write");
  const [subject, setSubject] = useState(DEFAULT_SUBJECT);
  const [preview, setPreview] = useState(DEFAULT_PREVIEW);
  const [stats, setStats] = useState(() => analyzeBody(DEFAULT_BODY));
  const [send, setSend] = useState<SendSettings>({ where: "both", audience: "all", leaveOut: true, when: "schedule", day: "tue", time: "9:00" });
  const [confirming, setConfirming] = useState(false);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [save, setSave] = useState({ saving: false, n: 0 });
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const subjectRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const confirmTitleId = useId();

  useResetOnHide(() => {
    setConfirming(false);
    setPreviewHtml(null);
  });
  useEffect(() => () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
  }, []);

  const dirty = useCallback(() => {
    setSave((s) => (s.saving ? s : { ...s, saving: true }));
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => setSave((s) => ({ saving: false, n: s.n + 1 })), 700);
  }, []);

  const onBody = useCallback(
    (html: string) => {
      setStats(analyzeBody(html));
      dirty();
    },
    [dirty],
  );

  const checks = buildChecks(subject, preview, stats);
  const audience = AUDIENCES.find((a) => a.id === send.audience)!;
  const day = SCHEDULE_DAYS.find((d) => d.id === send.day) ?? SCHEDULE_DAYS[1];
  const dayDate = new Date(day.key);
  const whenText = `${WEEKDAY_LONG[day.weekday]}, ${MONTHS[dayDate.getMonth()]} ${dayDate.getDate()} at ${send.time} ${send.time.startsWith("12") ? "PM" : "AM"}`;
  const index = STEPS.findIndex((s) => s.id === step);

  function go(next: Step) {
    setStep(next);
    document.getElementById("app-scroll")?.scrollTo({ top: 0 });
  }

  function next() {
    if (step === "write") go("review");
    else if (step === "review") go("send");
    else setConfirming(true);
  }

  /** Review "Fix": back to Write, then focus the field (the Write step is only hidden, so it's there). */
  function fix(target: FixTarget) {
    setStep("write");
    requestAnimationFrame(() => {
      if (target === "subject") {
        subjectRef.current?.focus();
        subjectRef.current?.select();
      } else if (target === "preview") {
        previewRef.current?.focus();
      } else if (target === "spam" && bodyRef.current && stats.spam[0]) {
        selectWord(bodyRef.current, stats.spam[0]);
      } else {
        bodyRef.current?.focus();
      }
    });
  }

  function confirm() {
    setConfirming(false);
    setStep("write");
    toast(send.when === "now" ? "Campaign sending" : "Campaign scheduled");
    router.push("/app/email");
  }

  const sendLabel =
    send.where === "web"
      ? send.when === "now"
        ? "Publish now"
        : `Schedule for ${day.weekday} ${send.time}`
      : send.when === "now"
        ? `Send to ${formatNumber(audience.count)}`
        : `Schedule for ${day.weekday} ${send.time}`;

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
          <StatusBadge tone="neutral" compact className="max-sm:hidden">
            Draft
          </StatusBadge>
        </div>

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

        <div className="col-start-2 row-start-1 flex items-center justify-end gap-2 lg:col-start-3">
          <span aria-live="polite" className="hidden min-w-14 items-center justify-end gap-1.5 text-xs text-[var(--o-ink-3)] sm:flex">
            {save.saving ? (
              "Saving…"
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
          <Button variant="raised" size="app" className="max-sm:hidden" onClick={() => setPreviewHtml(bodyRef.current?.innerHTML ?? DEFAULT_BODY)}>
            <Eye />
            Preview
          </Button>
          <Button variant="ink" size="app" onClick={next}>
            {step === "write" ? "Next: review" : step === "review" ? "Next: send" : "Send"}
            {step !== "send" && <ArrowRight />}
          </Button>
        </div>
      </header>

      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 lg:px-0">
        <div hidden={step !== "write"}>
          <ComposeWrite
            subject={subject}
            onSubject={(v) => {
              setSubject(v);
              dirty();
            }}
            preview={preview}
            onPreview={(v) => {
              setPreview(v);
              dirty();
            }}
            audience={send.audience}
            onAudience={(v: AudienceId) => {
              setSend((s) => ({ ...s, audience: v }));
              dirty();
            }}
            onBody={onBody}
            refs={{ subject: subjectRef, preview: previewRef, body: bodyRef }}
          />
        </div>
        {step === "review" && <ComposeReview checks={checks} subject={subject} preview={preview} onFix={fix} />}
        {step === "send" && (
          <ComposeSend value={send} onChange={(p) => setSend((s) => ({ ...s, ...p }))} onSend={() => setConfirming(true)} sendLabel={sendLabel} />
        )}
      </div>

      {confirming && (
        <Dialog onClose={() => setConfirming(false)} labelledBy={confirmTitleId}>
          <h2 id={confirmTitleId} className="text-[20px] leading-7 font-semibold tracking-[-0.01em]">
            {send.where === "web" ? "Publish on your website?" : `Send to ${formatNumber(audience.count)} contacts?`}
          </h2>
          <p className="mt-2 text-[13px] leading-5 text-[var(--o-ink-2)]">
            “{subject.trim() || "Untitled campaign"}”{" "}
            {send.when === "now" ? "goes out as soon as you confirm" : `goes out ${whenText}`}
            {send.where === "web" ? " as a post on northwind.studio." : ` to ${audience.label.toLowerCase()}${send.where === "both" ? ", and is published on northwind.studio" : ""}.`}
            {send.where !== "web" && " Sent emails can’t be recalled."}
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="raised" size="app" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button variant="ink" size="app" onClick={confirm} autoFocus>
              {send.when === "now" ? (send.where === "web" ? "Publish now" : "Send now") : "Schedule"}
            </Button>
          </div>
        </Dialog>
      )}

      {previewHtml !== null && <EmailPreview html={previewHtml} subject={subject} preview={preview} onClose={() => setPreviewHtml(null)} />}
    </div>
  );
}

/** Preview values for merge tags (Maya Chen at Lumen Labs, the first CRM record). */
const SAMPLE: Record<string, string> = { first_name: "Maya", company: "Lumen Labs", city: "Portland" };
function fillMergeTags(html: string): string {
  return html.replace(/<span[^>]*data-merge="([a-z_]+)"[^>]*>.*?<\/span>/g, (_, key: string) => SAMPLE[key] ?? "");
}

/** Optic dialog: frosted float face over the scrim. Esc and the scrim close it. */
function Dialog({ onClose, labelledBy, label, className, children }: { onClose: () => void; labelledBy?: string; label?: string; className?: string; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div aria-hidden onClick={onClose} className="absolute inset-0 animate-fade-in bg-[var(--o-scrim)] backdrop-blur-[6px] backdrop-saturate-[1.2]" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-label={label}
        className={cn(
          "relative w-[420px] max-w-full animate-pop rounded-[18px] bg-[var(--o-float-face)] p-6 shadow-[var(--sh-o-menu)] backdrop-blur-[28px] [--gap:0ms]",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

function EmailPreview({ html, subject, preview, onClose }: { html: string; subject: string; preview: string; onClose: () => void }) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  return (
    <Dialog onClose={onClose} label="Email preview" className="flex max-h-[calc(100dvh-32px)] w-[720px] flex-col p-0">
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-[var(--o-line)] px-5">
        <h2 className="text-[15px] font-semibold">
          Preview
        </h2>
        <Seg
          className="ml-auto"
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
      <div className="min-h-0 flex-1 overflow-y-auto bg-[var(--o-canvas)] p-5">
        <div className={cn("mx-auto rounded-xl bg-white shadow-[var(--sh-o-panel)] transition-[max-width] duration-300", device === "mobile" ? "max-w-[360px]" : "max-w-[600px]")}>
          <div className="border-b border-[var(--o-line)] px-6 py-4 text-[13px]">
            <p className="font-semibold">{subject || "No subject"}</p>
            <p className="mt-0.5 text-xs text-[var(--o-ink-3)]">
              {SENDER.name} &lt;{SENDER.email}&gt; · {preview}
            </p>
          </div>
          <div
            className={cn("px-6 py-6 text-[15px] leading-7 text-[var(--o-ink)]", EMAIL_PROSE)}
            dangerouslySetInnerHTML={{ __html: fillMergeTags(html) }}
          />
        </div>
      </div>
    </Dialog>
  );
}
