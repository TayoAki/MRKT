"use client";

import { ArrowClockwise, ArrowSquareOut, CaretDown, CaretRight, Check, Copy, DownloadSimple, Robot } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatNumber, formatTime, formatDay } from "@/lib/format";
import { NOW_ISO } from "@/lib/mock/now";
import {
  AUDIT,
  auditPrompt,
  ISSUES,
  PAGES,
  SEVERITY,
  SEVERITY_ORDER,
  severityCounts,
  type AuditIssue,
  type AuditPage,
  type Severity,
} from "@/lib/mock/audit";
import { Metrics, Panel } from "@/components/app/Panel";
import { useToast } from "@/components/app/Toast";
import { Seg } from "@/components/ui/Seg";
import { ariaSort, copyText, inkBtn, JobMeter, MenuButton, quietSm, raised, raisedSm, SortHeader } from "./optic";

/* SITE_SPEC 7.11 — OpenSEO site audit (research/openseo.md §5.3C, §6.9). */

/** Lighthouse-style bands: ≥90 good, ≥50 needs work, else poor. Health score reads good from 80. */
function scoreBand(score: number, goodFrom = 90): { label: string; color: string } {
  if (score >= goodFrom) return { label: "Good", color: "#23794a" };
  if (score >= 50) return { label: "Needs work", color: "#8f6a06" };
  return { label: "Poor", color: "#b42f26" };
}

function SevDot({ severity, className }: { severity: Severity; className?: string }) {
  return <i aria-hidden className={cn("size-1.5 shrink-0 rounded-full", className)} style={{ background: SEVERITY[severity].color }} />;
}

/** A button whose icon turns into a check for 2s after it copies. */
function CopyButton({ text, label, toastText, className, icon }: { text: () => string; label: ReactNode; toastText: string; className: string; icon?: ReactNode }) {
  const { toast } = useToast();
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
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

type GroupBy = "severity" | "count";
type PageSort = "path" | "status" | "words" | "images" | "speed";

export function SiteAudit() {
  const { toast } = useToast();
  const counts = useMemo(() => severityCounts(), []);
  const [tab, setTab] = useState<"issues" | "pages">("issues");
  const [currentId, setCurrentId] = useState(ISSUES[0].id);
  const [groupBy, setGroupBy] = useState<GroupBy>("severity");
  const [finishedAt, setFinishedAt] = useState(AUDIT.finishedAt);
  const [crawled, setCrawled] = useState<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const current = ISSUES.find((i) => i.id === currentId) ?? ISSUES[0];

  // "Run again": the button turns into a job meter while the mock crawl runs.
  useEffect(() => {
    if (crawled === null) return;
    if (crawled >= AUDIT.pagesCrawled) {
      const t = setTimeout(() => {
        setCrawled(null);
        setFinishedAt(NOW_ISO);
        toast(`Audit finished · ${AUDIT.issues} issues on ${AUDIT.pagesCrawled} pages`);
      }, 400);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setCrawled((n) => Math.min(AUDIT.pagesCrawled, (n ?? 0) + 3)), 110);
    return () => clearTimeout(t);
  }, [crawled, toast]);

  const ordered: AuditIssue[] = useMemo(
    () =>
      groupBy === "severity"
        ? SEVERITY_ORDER.flatMap((s) => ISSUES.filter((i) => i.severity === s))
        : [...ISSUES].sort((a, b) => b.pages.length - a.pages.length || SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity)),
    [groupBy],
  );

  const select = (id: string, focus?: boolean) => {
    setCurrentId(id);
    if (focus) requestAnimationFrame(() => listRef.current?.querySelector<HTMLElement>(`[data-issue="${id}"]`)?.focus());
  };

  const onListKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const i = ordered.findIndex((x) => x.id === currentId);
    const next = ordered[Math.max(0, Math.min(ordered.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))];
    select(next.id, true);
  };

  const health = scoreBand(AUDIT.health, 80);
  const perf = scoreBand(AUDIT.performance);
  const a11y = scoreBand(AUDIT.accessibility);

  const renderRow = (issue: AuditIssue, showDot: boolean) => {
    const on = issue.id === currentId;
    return (
      <button
        key={issue.id}
        type="button"
        role="option"
        aria-selected={on}
        data-issue={issue.id}
        tabIndex={on ? 0 : -1}
        onClick={() => select(issue.id)}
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

  return (
    <div className="px-6 pb-8">
      {/* Trail head (Optic `.o-trail-head`) */}
      <header className="flex min-h-16 flex-wrap items-center gap-x-2 gap-y-2 pt-2">
        <span className="inline-flex items-center gap-1 text-[15px] font-medium text-[var(--o-ink-2)]">
          Site audit
          <CaretRight size={14} className="text-[var(--o-ink-3)]" />
        </span>
        <h1 className="text-[15px] font-semibold text-[var(--o-ink)]">{AUDIT.domain}</h1>
        {crawled === null ? (
          <span className="ml-2 inline-flex items-center gap-1.5 text-[13px] text-[var(--o-ink-2)]">
            <i className="size-1.5 rounded-full bg-[#2e9a5e]" />
            Done
          </span>
        ) : (
          <span className="ml-2 inline-flex items-center gap-1.5 text-[13px] text-[var(--o-ink-2)]">
            <i className="size-1.5 animate-pulse rounded-full bg-[var(--o-accent)]" />
            Running
          </span>
        )}
        <span className="ml-1 text-[13px] text-[var(--o-ink-2)] tabular-nums">
          {formatDay(finishedAt)}, {formatTime(finishedAt)}
        </span>
        <div className="ml-auto flex items-center gap-2">
          <CopyButton
            className={raised}
            icon={<Robot />}
            label="Copy prompt"
            toastText="Prompt copied"
            text={() => auditPrompt()}
          />
          {crawled === null ? (
            <button type="button" onClick={() => setCrawled(0)} className={inkBtn}>
              <ArrowClockwise />
              Run again
            </button>
          ) : (
            <JobMeter label="Crawling" done={crawled} total={AUDIT.pagesCrawled} />
          )}
        </div>
      </header>

      {/* Summary */}
      <Panel className="p-5">
        <Metrics
          items={[
            { label: "Issues", value: AUDIT.issues, unit: `on ${AUDIT.pagesCrawled} pages crawled` },
            { label: "Health score", value: AUDIT.health, band: health },
            { label: "Average response", value: `${AUDIT.avgResponseMs} ms` },
            { label: "Performance", value: AUDIT.performance, band: perf },
            { label: "Accessibility", value: AUDIT.accessibility, band: a11y },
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
                const first = ISSUES.find((i) => i.severity === s);
                if (first) setCurrentId(first.id);
              }}
              className="inline-flex items-center gap-1.5 rounded-[6px] hover:text-[var(--o-ink)]"
            >
              <SevDot severity={s} />
              <b className="font-semibold text-[var(--o-ink)] tabular-nums">{counts[s]}</b>
              {SEVERITY[s].plural}
            </button>
          ))}
        </div>
        <p className="mt-4 pt-4 text-xs text-[var(--o-ink-3)] shadow-[inset_0_1px_0_var(--o-line)]">
          {AUDIT.url} <span className="px-1">·</span> {AUDIT.pageLimit}-page limit <span className="px-1">·</span> took {AUDIT.took}
        </p>
      </Panel>

      {/* Results */}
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
                    Issues <span className="font-normal text-[var(--o-ink-3)] tabular-nums">{AUDIT.issues}</span>
                  </>
                ),
              },
              {
                value: "pages",
                label: (
                  <>
                    Pages <span className="font-normal text-[var(--o-ink-3)] tabular-nums">{AUDIT.pagesCrawled}</span>
                  </>
                ),
              },
            ]}
          />
          <div className="ml-auto">
            <MenuButton
              align="end"
              width={220}
              triggerClassName={raised}
              trigger={
                <>
                  <DownloadSimple />
                  Export
                  <CaretDown size={12} className="!size-3" />
                </>
              }
              options={[
                { value: "issues", label: "Copy issues as CSV", hint: `${ISSUES.length} types` },
                { value: "pages", label: "Copy pages as CSV", hint: `${PAGES.length} rows` },
              ]}
              onSelect={(v) => {
                if (v === "issues") {
                  void copyText(["severity,issue,pages", ...ISSUES.map((i) => `${i.severity},${i.title},${i.pages.length}`)].join("\n"));
                  toast(`Copied ${ISSUES.length} issue types as CSV`);
                } else {
                  void copyText(["url,status,words,speed_ms", ...PAGES.map((p) => `${AUDIT.url}${p.path},${p.status},${p.words},${p.speedMs}`)].join("\n"));
                  toast(`Copied ${PAGES.length} pages as CSV`);
                }
              }}
            />
          </div>
        </div>

        {tab === "issues" ? (
          <div className="grid shadow-[inset_0_1px_0_var(--o-line)] lg:grid-cols-[clamp(300px,30%,460px)_minmax(0,1fr)]">
            {/* Master list */}
            <div className="py-2.5 shadow-[inset_0_-1px_0_var(--o-line)] lg:shadow-[inset_-1px_0_0_var(--o-line)]">
              <div className="flex h-10 items-center justify-between px-5 text-[13px]">
                <span className="text-[var(--o-ink-2)]">{ISSUES.length} issue types</span>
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
                      const items = ISSUES.filter((i) => i.severity === s);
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
            <IssueDetail key={current.id} issue={current} />
          </div>
        ) : (
          <PagesGrid />
        )}
      </Panel>
    </div>
  );
}

function IssueDetail({ issue }: { issue: AuditIssue }) {
  const sev = SEVERITY[issue.severity];
  const n = issue.pages.length;
  return (
    <article className="min-w-0 p-5 lg:sticky lg:top-0 lg:max-h-[calc(100dvh-16px)] lg:self-start lg:overflow-y-auto lg:[scrollbar-width:thin]">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-xs text-[var(--o-ink-2)]">
            <SevDot severity={issue.severity} />
            {sev.label}
            <span className="px-1 text-[var(--o-ink-4)]">·</span>
            <span className="tabular-nums">
              {n} of {AUDIT.pagesCrawled} pages
            </span>
          </p>
          <h3 className="mt-1 text-[20px] leading-7 font-semibold text-[var(--o-ink)]">{issue.title}</h3>
        </div>
        <CopyButton className={cn(raisedSm, "mt-2 shrink-0")} label="Copy prompt" toastText="Prompt copied" text={() => auditPrompt(issue)} />
      </div>
      <div className="mt-3 h-0.5 overflow-hidden rounded bg-[var(--o-track)]">
        <span className="block h-full origin-left animate-fill rounded" style={{ width: `${(n / AUDIT.pagesCrawled) * 100}%`, background: sev.color }} />
      </div>
      <p className="mt-4 max-w-prose text-[13px] text-[var(--o-ink-2)]">{issue.explanation}</p>
      <div className="mt-4 max-w-[680px] rounded-[9px] bg-[var(--o-fill)] px-3.5 py-3 text-[13px]">
        <b className="font-semibold text-[var(--o-ink)]">How to fix</b>
        <p className="mt-0.5 text-[var(--o-ink-2)]">{issue.howToFix}</p>
      </div>

      <div className="mt-6 flex h-9 items-center justify-between">
        <h4 className="font-semibold text-[var(--o-ink)]">
          Affected pages <span className="ml-1 font-normal text-[var(--o-ink-3)] tabular-nums">{n}</span>
        </h4>
        <CopyButton
          className={cn(quietSm, "-mr-2")}
          label="Copy URLs"
          toastText={`${n} ${n === 1 ? "URL" : "URLs"} copied`}
          text={() => issue.pages.map((p) => `${AUDIT.url}${p.path}`).join("\n")}
        />
      </div>
      <ul className="mt-1 shadow-[inset_0_1px_0_var(--o-line)]">
        {issue.pages.map((p) => (
          <li key={p.path + p.detail} className="py-2.5 shadow-[inset_0_-1px_0_var(--o-line)]">
            <div className="text-[13px] font-medium text-[var(--o-ink)]">{p.path}</div>
            <div className="mt-0.5 text-xs text-[var(--o-ink-3)]">{p.detail}</div>
          </li>
        ))}
      </ul>
    </article>
  );
}

const PAGE_GRID =
  "[--cols:minmax(220px,1.1fr)_84px_minmax(200px,1.4fr)_76px_84px_84px] @max-[820px]:[--cols:minmax(180px,1fr)_84px_76px_84px_84px] @max-[520px]:[--cols:minmax(0,1fr)_84px_84px]";
const PAGE_ROW = "grid grid-cols-[var(--cols)] items-center px-2";

function StatusChip({ status }: { status: number }) {
  const tone =
    status >= 400
      ? "bg-[rgba(192,54,44,.08)] text-[#c0362c]"
      : status >= 300
        ? "bg-[rgba(166,87,6,.09)] text-[#a65706]"
        : "bg-[var(--o-fill)] text-[var(--o-ink-2)]";
  return <span className={cn("rounded px-1.5 font-mono text-[11px] leading-[18px] font-medium", tone)}>{status}</span>;
}

function PagesGrid() {
  const { toast } = useToast();
  const [sort, setSort] = useState<PageSort>("path");
  const [dir, setDir] = useState<"asc" | "desc">("asc");
  const [current, setCurrent] = useState<string | null>(null);

  const rows = useMemo(() => {
    const sign = dir === "asc" ? 1 : -1;
    const val = (p: AuditPage): number | string =>
      sort === "path" ? p.path : sort === "status" ? p.status : sort === "words" ? p.words : sort === "images" ? p.imagesMissingAlt : p.speedMs;
    return [...PAGES].sort((a, b) => {
      const x = val(a);
      const y = val(b);
      return sign * (typeof x === "string" ? x.localeCompare(y as string) : x - (y as number)) || a.path.localeCompare(b.path);
    });
  }, [sort, dir]);

  const toggle = (f: PageSort) => {
    if (f === sort) setDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSort(f);
      setDir(f === "path" ? "asc" : "desc");
    }
  };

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
        {rows.map((p, i) => {
          const on = current === p.path;
          const afterCurrent = i > 0 && rows[i - 1].path === current;
          const slow = p.speedMs >= 600;
          return (
            <div
              key={p.path}
              role="row"
              aria-current={on || undefined}
              onClick={() => setCurrent(p.path)}
              className={cn(
                PAGE_ROW,
                "group/row relative h-10 cursor-pointer transition-colors duration-100",
                i > 0 && !afterCurrent && "shadow-[inset_0_1px_0_var(--o-line)]",
                on ? "bg-[var(--o-sel)] shadow-[inset_2px_0_0_var(--o-accent),inset_0_-1px_0_rgba(26,95,216,.16)]" : "hover:bg-[var(--o-hover)]",
              )}
            >
              <span role="gridcell" className="flex min-w-0 items-center gap-1.5 px-3">
                <span className="truncate font-medium text-[var(--o-ink)]">{p.path}</span>
                <a
                  href={`${AUDIT.url}${p.path}`}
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
              <span role="gridcell" className="min-w-0 truncate px-3 text-[var(--o-ink-2)] @max-[820px]:hidden">
                {p.title ? (
                  p.title
                ) : p.status === 200 ? (
                  <span className="font-medium text-[var(--o-bad)]">Missing</span>
                ) : (
                  <span className="text-[var(--o-ink-4)]">—</span>
                )}
              </span>
              <span role="gridcell" className={cn("px-3 text-right tabular-nums @max-[520px]:hidden", p.words < 300 && p.status === 200 && "text-[var(--o-warn)]")}>
                {p.words ? formatNumber(p.words) : <span className="text-[var(--o-ink-4)]">—</span>}
              </span>
              <span role="gridcell" className="px-3 text-right tabular-nums @max-[520px]:hidden">
                {p.images === 0 ? (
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
                {p.speedMs >= 1000 ? `${(p.speedMs / 1000).toFixed(2)} s` : `${p.speedMs} ms`}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex min-h-12 items-center justify-between gap-4 px-5 text-[13px] text-[var(--o-ink-3)] shadow-[inset_0_1px_0_var(--o-line)]">
        <span className="tabular-nums">
          1–{PAGES.length} of {AUDIT.pagesCrawled}
        </span>
        <button type="button" onClick={() => toast(`Loading the next ${AUDIT.pagesCrawled - PAGES.length} pages`)} className={quietSm}>
          Show all pages
        </button>
      </div>
    </div>
  );
}
