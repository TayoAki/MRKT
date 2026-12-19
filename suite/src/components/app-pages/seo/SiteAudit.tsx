"use client";

import {
  ArrowClockwise,
  ArrowSquareOut,
  CaretDown,
  CaretRight,
  Check,
  ClockCounterClockwise,
  Copy,
  DownloadSimple,
  Globe,
  Plus,
  Robot,
  SealCheck,
  WarningCircle,
} from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { startAudit } from "@/app/app/seo/actions";
import { useWorkspace } from "@/components/app/AppShell";
import { EmptyState, Metrics, Panel } from "@/components/app/Panel";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { Seg } from "@/components/ui/Seg";
import { cn } from "@/lib/cn";
import { dateLabel, dateTimeLabel } from "@/lib/datetime";
import { formatDuration, formatNumber } from "@/lib/format";
import {
  AUDIT_PAGE_LIMITS,
  DEFAULT_AUDIT_PAGES,
  healthScore,
  SEVERITY,
  SEVERITY_ORDER,
  urlDomain,
  type AuditHistoryItem,
  type AuditIssueGroup,
  type AuditPageRow,
  type AuditSummary,
  type Severity,
} from "./constants";
import { Dialog, FIELD, Field } from "./Dialog";
import { ariaSort, copyText, inkBtn, JobMeter, MenuButton, quietSm, raised, raisedSm, SortHeader } from "./optic";

/* SITE_SPEC 7.11 — OpenSEO site audit (research/openseo.md §5.3C, §6.9), on real crawl data. */

export type SiteAuditProps = {
  defaultUrl: string;
  audit: AuditSummary | null;
  issues: AuditIssueGroup[];
  pages: AuditPageRow[];
  history: AuditHistoryItem[];
};

/** Health score reads good from 80, needs work from 50. */
function scoreBand(score: number, goodFrom = 80): { label: string; color: string } {
  if (score >= goodFrom) return { label: "Good", color: "#23794a" };
  if (score >= 50) return { label: "Needs work", color: "#8f6a06" };
  return { label: "Poor", color: "#b42f26" };
}

function SevDot({ severity, className }: { severity: Severity; className?: string }) {
  return <i aria-hidden className={cn("size-1.5 shrink-0 rounded-full", className)} style={{ background: SEVERITY[severity].color }} />;
}

const STATUS_DOT: Record<AuditSummary["status"], { label: string; dot: string }> = {
  queued: { label: "Queued", dot: "animate-pulse bg-[var(--o-ink-3)]" },
  running: { label: "Running", dot: "animate-pulse bg-[var(--o-accent)]" },
  done: { label: "Done", dot: "bg-[#2e9a5e]" },
  failed: { label: "Failed", dot: "bg-[#c0362c]" },
};

/** A button whose icon turns into a check for 2s after it copies. */
function CopyButton({ text, label, toastText, className, icon }: { text: () => string; label: ReactNode; toastText: string; className: string; icon?: ReactNode }) {
  const { toast } = useToast();
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return (
    <button
      type="button"
      onClick={() => {
        void copyText(text());
        toast(toastText);
        setDone(true);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setDone(false), 2000);
      }}
      className={className}
    >
      {done ? <Check weight="bold" className="!text-[var(--o-good)]" /> : (icon ?? <Copy />)}
      {label}
    </button>
  );
}

/** Agent prompt for one issue, or for every critical issue (else every warning) when none is given. */
function auditPrompt(audit: AuditSummary, issues: AuditIssueGroup[], tz: string, issue?: AuditIssueGroup): string {
  let list = issue ? [issue] : issues.filter((i) => i.severity === "critical");
  if (!issue && !list.length) list = issues.filter((i) => i.severity === "warning");
  if (!issue && !list.length) list = issues;
  const when = dateLabel(audit.finishedAt ?? audit.createdAt, tz);
  const lines = [`Fix these SEO issues on ${audit.url} (site audit of ${audit.pagesCrawled} ${audit.pagesCrawled === 1 ? "page" : "pages"}, ${when}).`, ""];
  if (!list.length) lines.push("The audit found no issues.", "");
  for (const i of list) {
    lines.push(`## ${i.title} (${SEVERITY[i.severity].label.toLowerCase()}, ${i.pages.length} ${i.pages.length === 1 ? "page" : "pages"})`);
    if (i.explanation) lines.push(i.explanation);
    if (i.howToFix) lines.push(`How to fix: ${i.howToFix}`);
    for (const p of i.pages) lines.push(`- ${p.url}: ${p.detail}`);
    lines.push("");
  }
  lines.push("Make the smallest change that fixes each page, then list what you changed.");
  return lines.join("\n");
}

type GroupBy = "severity" | "count";
type PageSort = "path" | "status" | "words" | "images" | "speed";

export function SiteAudit({ defaultUrl, audit, issues, pages, history }: SiteAuditProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { workspace } = useWorkspace();
  const tz = workspace.timezone;
  const [tab, setTab] = useState<"issues" | "pages">("issues");
  const [currentType, setCurrentType] = useState<string | null>(issues[0]?.type ?? null);
  const [groupBy, setGroupBy] = useState<GroupBy>("severity");
  const [dialog, setDialog] = useState(false);
  const [starting, startStart] = useTransition();
  const listRef = useRef<HTMLDivElement>(null);

  const active = audit?.status === "queued" || audit?.status === "running";

  // Poll while the crawl runs; the server component re-reads progress each time.
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(t);
  }, [active, router]);

  // Toast when the audit being watched finishes.
  const [lastStatus, setLastStatus] = useState<{ id: string | null; status: string | null }>({ id: audit?.id ?? null, status: audit?.status ?? null });
  if (audit && (audit.id !== lastStatus.id || audit.status !== lastStatus.status)) {
    const finished = audit.id === lastStatus.id && (lastStatus.status === "running" || lastStatus.status === "queued");
    setLastStatus({ id: audit.id, status: audit.status });
    if (finished && audit.status === "done") {
      const n = issues.reduce((s, i) => s + i.pages.length, 0);
      queueMicrotask(() => toast(`Audit finished · ${n} ${n === 1 ? "issue" : "issues"} on ${audit.pagesCrawled} ${audit.pagesCrawled === 1 ? "page" : "pages"}`));
    } else if (finished && audit.status === "failed") {
      queueMicrotask(() => toast("The audit failed"));
    }
  }

  const issueCount = issues.reduce((s, i) => s + i.pages.length, 0);
  const counts = useMemo(() => {
    const out: Record<Severity, number> = { critical: 0, warning: 0, notice: 0 };
    for (const i of issues) out[i.severity] += i.pages.length;
    return out;
  }, [issues]);
  const health = useMemo(
    () => (audit ? healthScore(issues.flatMap((i) => i.pages.map((p) => ({ severity: i.severity, pageUrl: p.url }))), audit.pagesCrawled) : 0),
    [issues, audit],
  );

  const ordered: AuditIssueGroup[] = useMemo(
    () =>
      groupBy === "severity"
        ? SEVERITY_ORDER.flatMap((s) => issues.filter((i) => i.severity === s))
        : [...issues].sort((a, b) => b.pages.length - a.pages.length || SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity)),
    [groupBy, issues],
  );
  const current = issues.find((i) => i.type === currentType) ?? ordered[0] ?? null;

  const select = (type: string, focus?: boolean) => {
    setCurrentType(type);
    if (focus) requestAnimationFrame(() => listRef.current?.querySelector<HTMLElement>(`[data-issue="${type}"]`)?.focus());
  };

  const onListKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const i = ordered.findIndex((x) => x.type === current?.type);
    const next = ordered[Math.max(0, Math.min(ordered.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))];
    if (next) select(next.type, true);
  };

  const run = (url: string, maxPages: number, onDone?: () => void) => {
    startStart(async () => {
      const res = await startAudit({ url, maxPages });
      if ("error" in res) {
        toast(res.error);
        return;
      }
      onDone?.();
      toast(`Audit started · crawling up to ${maxPages} pages`);
      router.push(`/app/seo/audit?audit=${res.id}`, { scroll: false });
    });
  };

  const took = audit?.startedAt && audit.finishedAt ? formatDuration(Math.max(1, Math.round((audit.finishedAt.getTime() - audit.startedAt.getTime()) / 1000))) : null;
  const when = audit ? (audit.finishedAt ?? audit.startedAt ?? audit.createdAt) : null;

  const renderRow = (issue: AuditIssueGroup, showDot: boolean) => {
    const on = issue.type === current?.type;
    return (
      <button
        key={issue.type}
        type="button"
        role="option"
        aria-selected={on}
        data-issue={issue.type}
        tabIndex={on ? 0 : -1}
        onClick={() => select(issue.type)}
        className={cn(
          "relative flex h-10 w-full items-center justify-between gap-3 px-5 text-left outline-none transition-colors duration-100 focus-visible:shadow-[inset_0_0_0_2px_var(--o-accent)]",
          on ? "bg-[var(--o-sel)] shadow-[inset_2px_0_0_var(--o-accent),inset_0_-1px_0_rgba(26,95,216,.16)]" : "hover:bg-[var(--o-hover)]",
        )}
      >
        {on && (
          <span aria-hidden className="pointer-events-none absolute inset-x-0.5 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(255,255,255,.9)_30%,rgba(255,255,255,.9)_75%,transparent)]" />
        )}
        <span className="flex min-w-0 items-center gap-2">
          {showDot && <SevDot severity={issue.severity} />}
          <span className="truncate font-medium text-[var(--o-ink)]">{issue.title}</span>
        </span>
        <span className="text-[var(--o-ink-2)] tabular-nums">{issue.pages.length}</span>
      </button>
    );
  };

  const newAuditDialog = dialog && (
    <NewAuditDialog
      defaultUrl={audit?.url ?? defaultUrl}
      defaultPages={audit?.maxPages ?? DEFAULT_AUDIT_PAGES}
      pending={starting}
      onClose={() => setDialog(false)}
      onStart={(url, maxPages) => run(url, maxPages, () => setDialog(false))}
    />
  );

  if (!audit) {
    return (
      <div className="px-6 pb-8">
        <header className="flex min-h-16 flex-wrap items-center gap-x-2 gap-y-2 pt-2">
          <h1 className="text-[15px] font-semibold text-[var(--o-ink)]">Site audit</h1>
        </header>
        <Panel>
          <EmptyState
            icon={<Globe />}
            title="Run your first site audit"
            action={
              <button type="button" onClick={() => setDialog(true)} className={inkBtn}>
                <Plus />
                New audit
              </button>
            }
          >
            MRKT crawls your site like a search engine, checks every page and internal link, and lists what to fix first: broken links,
            missing titles and descriptions, thin pages, slow responses and more.
          </EmptyState>
        </Panel>
        {newAuditDialog}
      </div>
    );
  }

  const status = STATUS_DOT[audit.status];

  return (
    <div className="px-6 pb-8">
      {/* Trail head (Optic `.o-trail-head`) */}
      <header className="flex min-h-16 flex-wrap items-center gap-x-2 gap-y-2 pt-2 max-sm:pb-3">
        <span className="inline-flex items-center gap-1 text-[15px] font-medium text-[var(--o-ink-2)]">
          Site audit
          <CaretRight size={14} className="text-[var(--o-ink-3)]" />
        </span>
        <h1 className="text-[15px] font-semibold text-[var(--o-ink)]">{audit.domain}</h1>
        <span className="ml-2 inline-flex items-center gap-1.5 text-[13px] text-[var(--o-ink-2)]">
          <i className={cn("size-1.5 rounded-full", status.dot)} />
          {status.label}
        </span>
        {when && (
          <span className="ml-1 text-[13px] text-[var(--o-ink-2)] tabular-nums" suppressHydrationWarning>
            {dateTimeLabel(when, tz)}
          </span>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {history.length > 1 && (
            <MenuButton
              align="end"
              width={300}
              heading="Audit history"
              triggerClassName={cn(quietSm, "h-8")}
              trigger={
                <>
                  <ClockCounterClockwise />
                  History
                </>
              }
              value={audit.id}
              options={history.map((h) => ({
                value: h.id,
                label: (
                  <span className="flex min-w-0 items-center gap-2">
                    <i className={cn("size-1.5 shrink-0 rounded-full", STATUS_DOT[h.status].dot)} />
                    <span className="truncate">{urlDomain(h.url)}</span>
                    <span className="shrink-0 text-xs font-normal text-[var(--o-ink-3)]" suppressHydrationWarning>
                      {dateTimeLabel(h.finishedAt ?? h.createdAt, tz)}
                    </span>
                  </span>
                ),
                hint: h.status === "done" ? `${h.issues} ${h.issues === 1 ? "issue" : "issues"}` : STATUS_DOT[h.status].label,
              }))}
              onSelect={(id) => router.push(id === history[0]?.id ? "/app/seo/audit" : `/app/seo/audit?audit=${id}`, { scroll: false })}
            />
          )}
          {audit.status === "done" && (
            <CopyButton className={raised} icon={<Robot />} label="Copy prompt" toastText="Prompt copied" text={() => auditPrompt(audit, issues, tz)} />
          )}
          {active ? (
            <JobMeter
              label={audit.status === "queued" ? "Queued" : audit.pagesCrawled >= audit.maxPages ? "Checking links" : "Crawling"}
              done={audit.pagesCrawled}
              total={audit.maxPages}
            />
          ) : (
            <>
              <button type="button" onClick={() => setDialog(true)} className={raised}>
                <Plus />
                New audit
              </button>
              <button type="button" disabled={starting} onClick={() => run(audit.url, audit.maxPages)} className={inkBtn}>
                <ArrowClockwise className={cn(starting && "animate-spin")} />
                Run again
              </button>
            </>
          )}
        </div>
      </header>

      {/* Summary */}
      <Panel className="p-5">
        {audit.status === "failed" ? (
          <div className="-m-5">
            <EmptyState
              icon={<WarningCircle />}
              title="The audit couldn't finish"
              action={
                <button type="button" disabled={starting} onClick={() => run(audit.url, audit.maxPages)} className={inkBtn}>
                  <ArrowClockwise />
                  Run again
                </button>
              }
            >
              {audit.error ?? "Something went wrong while crawling."}
            </EmptyState>
          </div>
        ) : active ? (
          <>
            <Metrics
              items={[
                { label: "Pages crawled", value: audit.pagesCrawled, unit: `of up to ${audit.maxPages}` },
                { label: "Average response", value: avgOf(pages) !== null ? `${avgOf(pages)} ms` : "—" },
              ]}
            />
            <div className="mt-5 h-1.5 overflow-hidden rounded-[3px] bg-[var(--o-track)]">
              <span
                className="block h-full rounded-[3px] bg-[var(--o-accent)] transition-[width] duration-[600ms]"
                style={{ width: `${Math.min(100, (audit.pagesCrawled / Math.max(1, audit.maxPages)) * 100)}%` }}
              />
            </div>
            <p className="mt-2.5 text-[13px] text-[var(--o-ink-2)]">
              {audit.status === "queued" ? "Waiting to start…" : "Crawling pages and checking links. Issues appear when the crawl finishes."}
            </p>
          </>
        ) : (
          <>
            <Metrics
              items={[
                { label: "Issues", value: formatNumber(issueCount), unit: `${issues.length} ${issues.length === 1 ? "type" : "types"}` },
                { label: "Health score", value: health, band: scoreBand(health) },
                { label: "Average response", value: audit.avgResponseMs !== null ? `${formatNumber(audit.avgResponseMs)} ms` : "—" },
                { label: "Pages crawled", value: formatNumber(audit.pagesCrawled), unit: `of ${audit.maxPages} limit` },
                { label: "Issues per page", value: audit.pagesCrawled ? (issueCount / audit.pagesCrawled).toFixed(1) : "—" },
              ]}
            />
            <div
              role="img"
              aria-label={`${counts.critical} critical, ${counts.warning} warnings, ${counts.notice} notices`}
              className="mt-5 flex h-1.5 gap-0.5 overflow-hidden rounded-[3px] bg-[var(--o-track)]"
            >
              {SEVERITY_ORDER.map((s) =>
                counts[s] ? <span key={s} className="min-w-1 origin-left animate-fill" style={{ flexGrow: counts[s], background: SEVERITY[s].color }} /> : null,
              )}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-[var(--o-ink-2)]">
              {SEVERITY_ORDER.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setTab("issues");
                    setGroupBy("severity");
                    const first = issues.find((i) => i.severity === s);
                    if (first) setCurrentType(first.type);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-[6px] hover:text-[var(--o-ink)]"
                >
                  <SevDot severity={s} />
                  <b className="font-semibold text-[var(--o-ink)] tabular-nums">{counts[s]}</b>
                  {SEVERITY[s].plural}
                </button>
              ))}
            </div>
          </>
        )}
        <p className="mt-4 pt-4 text-xs text-[var(--o-ink-3)] shadow-[inset_0_1px_0_var(--o-line)]">
          {audit.url} <span className="px-1">·</span> {audit.maxPages}-page limit
          {took && (
            <>
              <span className="px-1">·</span> took {took}
            </>
          )}
          <span className="px-1">·</span> crawled as MRKT-Audit/1.0, following robots.txt
        </p>
      </Panel>

      {/* Results */}
      {audit.status !== "failed" && (
        <Panel className="mt-4 overflow-clip">
          <div className="flex h-14 items-center gap-3 px-5">
            <Seg
              ariaLabel="Results"
              value={tab}
              onChange={setTab}
              options={[
                {
                  value: "issues",
                  label: (
                    <>
                      Issues <span className="font-normal text-[var(--o-ink-3)] tabular-nums">{active ? "…" : issueCount}</span>
                    </>
                  ),
                },
                {
                  value: "pages",
                  label: (
                    <>
                      Pages <span className="font-normal text-[var(--o-ink-3)] tabular-nums">{pages.length}</span>
                    </>
                  ),
                },
              ]}
            />
            <div className="ml-auto">
              <MenuButton
                align="end"
                width={240}
                triggerClassName={raised}
                trigger={
                  <>
                    <DownloadSimple />
                    Export
                    <CaretDown size={12} className="!size-3" />
                  </>
                }
                options={[
                  { value: "issues", label: "Copy issues as CSV", hint: `${issueCount} rows` },
                  { value: "pages", label: "Copy pages as CSV", hint: `${pages.length} rows` },
                ]}
                onSelect={(v) => {
                  const cell = (x: unknown) => {
                    const s = x === null || x === undefined ? "" : String(x);
                    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
                  };
                  if (v === "issues") {
                    const rows = issues.flatMap((i) => i.pages.map((p) => [i.severity, i.title, p.url, p.detail].map(cell).join(",")));
                    void copyText(["severity,issue,url,detail", ...rows].join("\n"));
                    toast(`Copied ${rows.length} issues as CSV`);
                  } else {
                    const rows = pages.map((p) => [p.url, p.status, p.title, p.words, p.images, p.imagesMissingAlt, p.speedMs].map(cell).join(","));
                    void copyText(["url,status,title,words,images,images_missing_alt,speed_ms", ...rows].join("\n"));
                    toast(`Copied ${rows.length} pages as CSV`);
                  }
                }}
              />
            </div>
          </div>

          {tab === "issues" ? (
            active ? (
              <div className="shadow-[inset_0_1px_0_var(--o-line)]">
                <EmptyState icon={<ClockCounterClockwise />} title="Issues appear when the crawl finishes">
                  {audit.pagesCrawled} {audit.pagesCrawled === 1 ? "page" : "pages"} crawled so far. Open the Pages tab to watch them come in.
                </EmptyState>
              </div>
            ) : !issues.length || !current ? (
              <div className="shadow-[inset_0_1px_0_var(--o-line)]">
                <EmptyState icon={<SealCheck />} title="No issues found">
                  Every crawled page passed the checks. Run the audit again after you publish changes.
                </EmptyState>
              </div>
            ) : (
              <div className="grid shadow-[inset_0_1px_0_var(--o-line)] lg:grid-cols-[clamp(300px,30%,460px)_minmax(0,1fr)]">
                {/* Master list */}
                <div className="py-2.5 shadow-[inset_0_-1px_0_var(--o-line)] lg:shadow-[inset_-1px_0_0_var(--o-line)]">
                  <div className="flex h-10 items-center justify-between px-5 text-[13px]">
                    <span className="text-[var(--o-ink-2)]">
                      {issues.length} issue {issues.length === 1 ? "type" : "types"}
                    </span>
                    <MenuButton
                      align="end"
                      width={200}
                      heading="Group by"
                      triggerClassName={cn(quietSm, "-mr-2")}
                      trigger={
                        <>
                          <span className="text-[var(--o-ink-3)]">Group by</span>
                          <span className="text-[var(--o-ink)]">{groupBy === "severity" ? "Severity" : "Pages affected"}</span>
                          <CaretDown size={12} className="!size-3" />
                        </>
                      }
                      value={groupBy}
                      options={[
                        { value: "severity", label: "Severity" },
                        { value: "count", label: "Pages affected" },
                      ]}
                      onSelect={(v) => setGroupBy(v as GroupBy)}
                    />
                  </div>
                  <div ref={listRef} role="listbox" aria-label="Issue types" onKeyDown={onListKey}>
                    {groupBy === "severity"
                      ? SEVERITY_ORDER.map((s) => {
                          const items = issues.filter((i) => i.severity === s);
                          if (!items.length) return null;
                          return (
                            <div key={s} role="group" aria-label={SEVERITY[s].section}>
                              <div className="mt-2 flex h-9 items-center gap-2 px-5 text-xs">
                                <SevDot severity={s} />
                                <span className="font-semibold text-[var(--o-ink)]">{SEVERITY[s].section}</span>
                                <span className="ml-auto text-[var(--o-ink-3)]">
                                  {items.length} {items.length === 1 ? "type" : "types"}
                                </span>
                              </div>
                              {items.map((i) => renderRow(i, false))}
                            </div>
                          );
                        })
                      : ordered.map((i) => renderRow(i, true))}
                  </div>
                </div>

                {/* Sticky detail */}
                <IssueDetail key={current.type} issue={current} audit={audit} prompt={() => auditPrompt(audit, issues, tz, current)} />
              </div>
            )
          ) : (
            <PagesGrid pages={pages} />
          )}
        </Panel>
      )}
      {newAuditDialog}
    </div>
  );
}

function avgOf(pages: AuditPageRow[]): number | null {
  const timed = pages.filter((p) => p.speedMs !== null);
  return timed.length ? Math.round(timed.reduce((s, p) => s + (p.speedMs ?? 0), 0) / timed.length) : null;
}

function IssueDetail({ issue, audit, prompt }: { issue: AuditIssueGroup; audit: AuditSummary; prompt: () => string }) {
  const sev = SEVERITY[issue.severity];
  const n = issue.pages.length;
  const affected = new Set(issue.pages.map((p) => p.url)).size;
  const [showAll, setShowAll] = useState(false);
  const list = showAll ? issue.pages : issue.pages.slice(0, 50);
  return (
    <article className="min-w-0 p-5 lg:sticky lg:top-0 lg:max-h-[calc(100dvh-16px)] lg:self-start lg:overflow-y-auto lg:[scrollbar-width:thin]">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-xs text-[var(--o-ink-2)]">
            <SevDot severity={issue.severity} />
            {sev.label}
            <span className="px-1 text-[var(--o-ink-4)]">·</span>
            <span className="tabular-nums">
              {affected} of {audit.pagesCrawled} pages
            </span>
          </p>
          <h3 className="mt-1 text-[20px] leading-7 font-semibold text-[var(--o-ink)]">{issue.title}</h3>
        </div>
        <CopyButton className={cn(raisedSm, "mt-2 shrink-0")} label="Copy prompt" toastText="Prompt copied" text={prompt} />
      </div>
      <div className="mt-3 h-0.5 overflow-hidden rounded bg-[var(--o-track)]">
        <span
          className="block h-full origin-left animate-fill rounded"
          style={{ width: `${Math.min(100, (affected / Math.max(1, audit.pagesCrawled)) * 100)}%`, background: sev.color }}
        />
      </div>
      {issue.explanation && <p className="mt-4 max-w-prose text-[13px] text-[var(--o-ink-2)]">{issue.explanation}</p>}
      {issue.howToFix && (
        <div className="mt-4 max-w-[680px] rounded-[9px] bg-[var(--o-fill)] px-3.5 py-3 text-[13px]">
          <b className="font-semibold text-[var(--o-ink)]">How to fix</b>
          <p className="mt-0.5 text-[var(--o-ink-2)]">{issue.howToFix}</p>
        </div>
      )}

      <div className="mt-6 flex h-9 items-center justify-between">
        <h4 className="font-semibold text-[var(--o-ink)]">
          Affected pages <span className="ml-1 font-normal text-[var(--o-ink-3)] tabular-nums">{n}</span>
        </h4>
        <CopyButton
          className={cn(quietSm, "-mr-2")}
          label="Copy URLs"
          toastText={`${affected} ${affected === 1 ? "URL" : "URLs"} copied`}
          text={() => [...new Set(issue.pages.map((p) => p.url))].join("\n")}
        />
      </div>
      <ul className="mt-1 shadow-[inset_0_1px_0_var(--o-line)]">
        {list.map((p, i) => (
          <li key={`${p.url}-${i}`} className="group/aff py-2.5 shadow-[inset_0_-1px_0_var(--o-line)]">
            <div className="flex min-w-0 items-center gap-1.5 text-[13px] font-medium text-[var(--o-ink)]">
              <span className="truncate">{p.path}</span>
              <a
                href={p.url}
                target="_blank"
                rel="noreferrer noopener"
                aria-label={`Open ${p.path}`}
                className="grid size-5 shrink-0 place-items-center rounded-[5px] text-[var(--o-ink-4)] opacity-0 transition-opacity group-hover/aff:opacity-100 hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]"
              >
                <ArrowSquareOut size={13} />
              </a>
            </div>
            {p.detail && <div className="mt-0.5 text-xs break-words text-[var(--o-ink-3)]">{p.detail}</div>}
          </li>
        ))}
      </ul>
      {issue.pages.length > list.length && (
        <button type="button" onClick={() => setShowAll(true)} className={cn(quietSm, "mt-2 -ml-2")}>
          Show all {issue.pages.length}
        </button>
      )}
    </article>
  );
}

const PAGE_GRID =
  "[--cols:minmax(220px,1.1fr)_84px_minmax(200px,1.4fr)_76px_84px_84px] @max-[820px]:[--cols:minmax(180px,1fr)_84px_76px_84px_84px] @max-[520px]:[--cols:minmax(0,1fr)_84px_84px]";
const PAGE_ROW = "grid grid-cols-[var(--cols)] items-center px-2";
const PAGE_STEP = 50;

function StatusChip({ status }: { status: number | null }) {
  if (status === null) return <span className="rounded bg-[rgba(192,54,44,.08)] px-1.5 font-mono text-[11px] leading-[18px] font-medium text-[#c0362c]">Error</span>;
  const tone =
    status >= 400
      ? "bg-[rgba(192,54,44,.08)] text-[#c0362c]"
      : status >= 300
        ? "bg-[rgba(166,87,6,.09)] text-[#a65706]"
        : "bg-[var(--o-fill)] text-[var(--o-ink-2)]";
  return <span className={cn("rounded px-1.5 font-mono text-[11px] leading-[18px] font-medium", tone)}>{status}</span>;
}

function PagesGrid({ pages }: { pages: AuditPageRow[] }) {
  const [sort, setSort] = useState<PageSort>("path");
  const [dir, setDir] = useState<"asc" | "desc">("asc");
  const [current, setCurrent] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE_STEP);

  const rows = useMemo(() => {
    const sign = dir === "asc" ? 1 : -1;
    const val = (p: AuditPageRow): number | string =>
      sort === "path" ? p.path : sort === "status" ? (p.status ?? 999) : sort === "words" ? (p.words ?? -1) : sort === "images" ? (p.imagesMissingAlt ?? -1) : (p.speedMs ?? -1);
    return [...pages].sort((a, b) => {
      const x = val(a);
      const y = val(b);
      return sign * (typeof x === "string" ? x.localeCompare(y as string) : x - (y as number)) || a.path.localeCompare(b.path);
    });
  }, [pages, sort, dir]);
  const shown = rows.slice(0, limit);

  const toggle = (f: PageSort) => {
    if (f === sort) setDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSort(f);
      setDir(f === "path" ? "asc" : "desc");
    }
  };

  if (!pages.length) {
    return (
      <div className="shadow-[inset_0_1px_0_var(--o-line)]">
        <EmptyState icon={<Globe />} title="No pages crawled yet">
          Pages show up here as the crawler visits them.
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="@container">
      <div role="grid" aria-label="Crawled pages" className={cn(PAGE_GRID, "text-[13px]")}>
        <div role="row" className={cn(PAGE_ROW, "h-9 shadow-[inset_0_1px_0_var(--o-line),inset_0_-1px_0_var(--o-line)]")}>
          <span role="columnheader" aria-sort={ariaSort(sort === "path", dir)}>
            <SortHeader label="URL" sorted={sort === "path"} dir={dir} onClick={() => toggle("path")} />
          </span>
          <span role="columnheader" aria-sort={ariaSort(sort === "status", dir)}>
            <SortHeader label="Status" sorted={sort === "status"} dir={dir} onClick={() => toggle("status")} />
          </span>
          <span role="columnheader" className="px-3 text-xs font-medium text-[var(--o-ink-3)] @max-[820px]:hidden">
            Title
          </span>
          <span role="columnheader" className="@max-[520px]:hidden" aria-sort={ariaSort(sort === "words", dir)}>
            <SortHeader label="Words" numeric sorted={sort === "words"} dir={dir} onClick={() => toggle("words")} />
          </span>
          <span role="columnheader" className="@max-[520px]:hidden" aria-sort={ariaSort(sort === "images", dir)}>
            <SortHeader label="Images" numeric sorted={sort === "images"} dir={dir} onClick={() => toggle("images")} />
          </span>
          <span role="columnheader" aria-sort={ariaSort(sort === "speed", dir)}>
            <SortHeader label="Speed" numeric sorted={sort === "speed"} dir={dir} onClick={() => toggle("speed")} />
          </span>
        </div>
        {shown.map((p, i) => {
          const on = current === p.id;
          const afterCurrent = i > 0 && shown[i - 1].id === current;
          const ok = p.status !== null && p.status >= 200 && p.status < 300;
          const slow = (p.speedMs ?? 0) > 1000;
          return (
            <div
              key={p.id}
              role="row"
              aria-current={on || undefined}
              onClick={() => setCurrent(p.id)}
              className={cn(
                PAGE_ROW,
                "group/row relative h-10 cursor-pointer transition-colors duration-100",
                i > 0 && !afterCurrent && "shadow-[inset_0_1px_0_var(--o-line)]",
                on ? "bg-[var(--o-sel)] shadow-[inset_2px_0_0_var(--o-accent),inset_0_-1px_0_rgba(26,95,216,.16)]" : "hover:bg-[var(--o-hover)]",
              )}
            >
              <span role="gridcell" className="flex min-w-0 items-center gap-1.5 px-3">
                <span className="truncate font-medium text-[var(--o-ink)]" title={p.url}>
                  {p.path}
                </span>
                <a
                  href={p.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  aria-label={`Open ${p.path}`}
                  onClick={(e) => e.stopPropagation()}
                  className="grid size-5 shrink-0 place-items-center rounded-[5px] text-[var(--o-ink-4)] opacity-0 transition-opacity group-hover/row:opacity-100 hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]"
                >
                  <ArrowSquareOut size={13} />
                </a>
              </span>
              <span role="gridcell" className="px-3">
                <StatusChip status={p.status} />
              </span>
              <span role="gridcell" className="min-w-0 truncate px-3 text-[var(--o-ink-2)] @max-[820px]:hidden" title={p.title ?? undefined}>
                {p.title ? (
                  p.title
                ) : ok && p.words !== null ? (
                  <span className="font-medium text-[var(--o-bad)]">Missing</span>
                ) : (
                  <span className="text-[var(--o-ink-4)]">—</span>
                )}
              </span>
              <span role="gridcell" className={cn("px-3 text-right tabular-nums @max-[520px]:hidden", ok && p.words !== null && p.words < 300 && "text-[var(--o-warn)]")}>
                {p.words ? formatNumber(p.words) : <span className="text-[var(--o-ink-4)]">—</span>}
              </span>
              <span role="gridcell" className="px-3 text-right tabular-nums @max-[520px]:hidden">
                {!p.images ? (
                  <span className="text-[var(--o-ink-4)]">—</span>
                ) : p.imagesMissingAlt ? (
                  <span className="font-medium text-[var(--o-warn)]" title={`${p.imagesMissingAlt} of ${p.images} images without alt text`}>
                    {p.imagesMissingAlt}/{p.images}
                  </span>
                ) : (
                  <span className="text-[var(--o-ink-3)]">0/{p.images}</span>
                )}
              </span>
              <span role="gridcell" className={cn("px-3 text-right tabular-nums", slow && "font-medium text-[var(--o-warn)]")}>
                {p.speedMs === null ? <span className="text-[var(--o-ink-4)]">—</span> : p.speedMs >= 1000 ? `${(p.speedMs / 1000).toFixed(2)} s` : `${p.speedMs} ms`}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex min-h-12 items-center justify-between gap-4 px-5 text-[13px] text-[var(--o-ink-3)] shadow-[inset_0_1px_0_var(--o-line)]">
        <span className="tabular-nums">
          1–{shown.length} of {rows.length}
        </span>
        {rows.length > shown.length && (
          <button type="button" onClick={() => setLimit(rows.length)} className={quietSm}>
            Show all pages
          </button>
        )}
      </div>
    </div>
  );
}

function NewAuditDialog({
  defaultUrl,
  defaultPages,
  pending,
  onClose,
  onStart,
}: {
  defaultUrl: string;
  defaultPages: number;
  pending: boolean;
  onClose: () => void;
  onStart: (url: string, maxPages: number) => void;
}) {
  const [url, setUrl] = useState(defaultUrl);
  const [pages, setPages] = useState<number>((AUDIT_PAGE_LIMITS as readonly number[]).includes(defaultPages) ? defaultPages : DEFAULT_AUDIT_PAGES);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.setSelectionRange(ref.current.value.length, ref.current.value.length);
  }, []);
  const valid = url.trim().replace(/^https?:\/\//, "").length > 2;
  return (
    <Dialog title="New site audit" description="Crawl a site and check every page and internal link." onClose={onClose}>
      <form
        className="mt-5 grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid && !pending) onStart(url.trim(), pages);
        }}
      >
        <Field label="Start URL">
          <input ref={ref} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com" inputMode="url" className={FIELD} />
        </Field>
        <Field label="Page limit" hint="Larger sites take longer">
          <select value={pages} onChange={(e) => setPages(Number(e.target.value))} className={FIELD}>
            {AUDIT_PAGE_LIMITS.map((n) => (
              <option key={n} value={n}>
                {n} pages
              </option>
            ))}
          </select>
        </Field>
        <p className="text-xs text-[var(--o-ink-3)]">
          The crawler follows links on the same domain, 4 requests at a time, as MRKT-Audit/1.0. It respects robots.txt and never submits forms.
        </p>
        <div className="mt-2 flex justify-end gap-2">
          <Button variant="raised" size="app" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="ink" size="app" disabled={!valid || pending}>
            {pending ? "Starting…" : "Start audit"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
