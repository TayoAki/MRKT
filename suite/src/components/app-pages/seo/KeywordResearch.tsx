"use client";

import {
  CaretDown,
  ClockCounterClockwise,
  DownloadSimple,
  Info,
  MagnifyingGlass,
  SlidersHorizontal,
  Translate,
  X,
} from "@phosphor-icons/react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { MODULES } from "@/lib/modules";
import { formatCompact, formatNumber } from "@/lib/format";
import {
  competitionBand,
  COUNTRIES,
  INTENT_COLOR,
  INTENT_LABEL,
  kdBand,
  KEYWORDS,
  LANGUAGES,
  RECENT_SEARCHES,
  researchKeyword,
  SEED_KEYWORD,
  serpFor,
  TREND_MONTHS,
  TREND_RANGE,
  type KeywordRow,
} from "@/lib/mock/keywords";
import { EmptyState, Metrics, Panel, Sep } from "@/components/app/Panel";
import { SearchBar } from "@/components/app/SearchBar";
import { useToast } from "@/components/app/Toast";
import { Bars } from "@/components/charts/Bars";
import { Favicon, Kbd } from "@/components/ui/parts";
import { KeywordIdeas } from "./KeywordIdeas";
import { copyText, MenuButton, quietSm, quietTool, raisedSm } from "./optic";

/* SITE_SPEC 7.10 — OpenSEO keyword research (research/openseo.md §5.3A, §6.6–6.8). */

const MATCH_OPTIONS = [
  { value: "broad", label: "Broad match", hint: "All ideas" },
  { value: "phrase", label: "Phrase match", hint: "Contains the phrase" },
  { value: "questions", label: "Questions only", hint: "how, what, why" },
];

export function KeywordResearch() {
  const { toast } = useToast();
  const [tabs, setTabs] = useState<string[]>([SEED_KEYWORD]);
  const [active, setActive] = useState(SEED_KEYWORD);
  const [query, setQuery] = useState(SEED_KEYWORD);
  const [country, setCountry] = useState<string>("us");
  const [language, setLanguage] = useState<string>("English");
  const [match, setMatch] = useState("broad");
  const [current, setCurrent] = useState<KeywordRow>(() =>
    researchKeyword(SEED_KEYWORD),
  );

  const countryDef = COUNTRIES.find((c) => c.value === country) ?? COUNTRIES[0];

  const research = (raw: string) => {
    const q = raw.trim().toLowerCase().replace(/\s+/g, " ");
    if (!q) return;
    setTabs((t) => (t.includes(q) ? t : [...t, q].slice(-4)));
    setActive(q);
    setQuery(q);
    setCurrent(researchKeyword(q));
  };

  const closeTab = (q: string) => {
    const next = tabs.filter((t) => t !== q);
    if (next.length === 0) {
      setTabs([]);
      setQuery("");
      return;
    }
    setTabs(next);
    if (q === active) research(next[next.length - 1]);
  };

  const serp = serpFor(current.keyword);
  const band = kdBand(current.kd);
  const isSearched = current.keyword === active;

  return (
    <div className="px-6 pb-8">
      {/* Search-page head (Optic `.o-head`) */}
      <header className="flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 pt-2">
        <h1 className="text-[15px] font-semibold text-[var(--o-ink)]">
          Keyword research
        </h1>
        <span aria-hidden className="h-5 w-px bg-[var(--o-line-2)]" />
        <div
          role="tablist"
          aria-label="Open searches"
          className="flex min-w-0 flex-wrap items-center gap-1"
        >
          {tabs.map((t) => {
            const on = t === active;
            return (
              <span
                key={t}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-[9px] pr-1 pl-2.5 text-[13px] font-medium transition-[background-color,box-shadow] duration-150",
                  on
                    ? "bg-white text-[var(--o-ink)] shadow-[var(--sh-o-raised)]"
                    : "text-[var(--o-ink-2)] hover:bg-[var(--o-hover)]",
                )}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => research(t)}
                  className="max-w-48 truncate"
                >
                  {t}
                </button>
                <button
                  type="button"
                  aria-label={`Close ${t}`}
                  onClick={() => closeTab(t)}
                  className="grid size-[22px] place-items-center rounded-[6px] text-[var(--o-ink-3)] hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]"
                >
                  <X size={12} />
                </button>
              </span>
            );
          })}
        </div>
        <div className="ml-auto">
          <MenuButton
            align="end"
            width={240}
            heading="Recent searches"
            triggerClassName={cn(quietSm, "h-8")}
            trigger={
              <>
                <ClockCounterClockwise />
                Recent searches
              </>
            }
            options={RECENT_SEARCHES.map((q) => ({
              value: q,
              label: q,
              icon: <MagnifyingGlass />,
            }))}
            onSelect={research}
          />
        </div>
      </header>

      {/* Frosted search bar */}
      <SearchBar
        value={query}
        onChange={setQuery}
        onSubmit={() => research(query)}
        placeholder="Enter a keyword or topic"
        tools={
          <>
            <span className="hidden sm:block">
              <MenuButton
                align="end"
                width={220}
                triggerClassName={quietTool}
                ariaLabel="Location"
                trigger={
                  <>
                    <span className="text-[15px] leading-none">
                      {countryDef.flag}
                    </span>
                    {countryDef.label}
                    <CaretDown size={12} className="!size-3" />
                  </>
                }
                value={country}
                options={COUNTRIES.map((c) => ({
                  value: c.value,
                  label: c.label,
                  icon: (
                    <span className="text-[15px] leading-none">{c.flag}</span>
                  ),
                }))}
                onSelect={setCountry}
              />
            </span>
            <span className="hidden md:block">
              <MenuButton
                align="end"
                width={180}
                triggerClassName={quietTool}
                ariaLabel="Language"
                trigger={
                  <>
                    <Translate />
                    {language}
                    <CaretDown size={12} className="!size-3" />
                  </>
                }
                value={language}
                options={LANGUAGES.map((l) => ({ value: l, label: l }))}
                onSelect={setLanguage}
              />
            </span>
            <Sep className="hidden sm:block" />
            <span className="hidden sm:block">
              <MenuButton
                align="end"
                width={260}
                triggerClassName={quietTool}
                heading="Keyword ideas"
                trigger={
                  <>
                    <SlidersHorizontal />
                    Options
                  </>
                }
                value={match}
                options={MATCH_OPTIONS}
                onSelect={setMatch}
              />
            </span>
            <button
              type="submit"
              className="ml-1 inline-flex h-10 items-center rounded-[9px] bg-[#171717] px-5 text-[13px] font-medium text-white transition-[background-color,scale] duration-150 hover:bg-[#171717]/85 active:scale-[0.96]"
            >
              Search
            </button>
          </>
        }
      />
      <p className="mt-2 flex items-center gap-1.5 text-xs text-[var(--o-ink-2)]">
        <Info size={14} className="shrink-0 text-[var(--o-ink-3)]" />
        <span>
          Press <Kbd>/</Kbd> to search. Results use last month&apos;s data.
        </span>
      </p>

      {tabs.length === 0 ? (
        <Panel className="mt-4">
          <EmptyState
            icon={<MagnifyingGlass />}
            title="Find keywords worth writing about"
            action={
              <div className="flex flex-wrap gap-1.5">
                {RECENT_SEARCHES.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => research(q)}
                    className={raisedSm}
                  >
                    {q}
                  </button>
                ))}
              </div>
            }
          >
            Type a topic above and press Search, or start from one of your
            recent searches.
          </EmptyState>
        </Panel>
      ) : (
        <>
          {/* Overview: big numbers + monthly bars + SERP side column */}
          <Panel className="mt-4 grid overflow-hidden lg:grid-cols-[minmax(0,1fr)_clamp(320px,34%,460px)]">
            <div className="min-w-0">
              <div className="p-5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h2 className="text-[20px] leading-7 font-semibold text-[var(--o-ink)]">
                    {current.keyword}
                  </h2>
                  <span className="inline-flex items-center gap-1.5 text-[13px] text-[var(--o-ink-2)]">
                    <i
                      className="size-1.5 rounded-full"
                      style={{ background: INTENT_COLOR[current.intent] }}
                    />
                    {INTENT_LABEL[current.intent]}
                  </span>
                  {!isSearched && (
                    <button
                      type="button"
                      onClick={() => research(current.keyword)}
                      className={cn(quietSm, "ml-auto h-8")}
                    >
                      <MagnifyingGlass />
                      Research this keyword
                    </button>
                  )}
                </div>
                <Metrics
                  className="mt-4"
                  items={[
                    {
                      label: "Monthly volume",
                      value: formatNumber(current.volume),
                    },
                    {
                      label: "Keyword difficulty",
                      value: current.kd,
                      band: { label: band.label, color: band.text },
                    },
                    {
                      label: "Cost per click",
                      value: `$${current.cpc.toFixed(2)}`,
                    },
                    {
                      label: "Competition",
                      value: current.competition.toFixed(2),
                      unit: competitionBand(current.competition),
                    },
                  ]}
                />
              </div>
              <div className="p-5 shadow-[inset_0_1px_0_var(--o-line)]">
                <div className="flex items-baseline gap-2">
                  <h3 className="text-[15px] font-semibold text-[var(--o-ink)]">
                    Monthly searches
                  </h3>
                  <span className="text-[13px] text-[var(--o-ink-3)]">
                    {TREND_RANGE}
                  </span>
                </div>
                <Bars
                  key={current.id}
                  className="mt-3 max-sm:[&_span.mb-1]:hidden"
                  data={current.trend}
                  labels={TREND_MONTHS}
                  valueLabels={current.trend.map((v) => formatCompact(v))}
                  color={MODULES.seo.tone}
                />
              </div>
            </div>

            <aside className="relative min-w-0 shadow-[inset_0_1px_0_var(--o-line)] lg:shadow-[inset_1px_0_0_var(--o-line)]">
              {/* On wide screens the column takes the overview's height and the list scrolls inside it. */}
              <div className="flex flex-col lg:absolute lg:inset-0">
                <div className="flex h-[60px] shrink-0 items-center gap-2 px-5 pt-1">
                  <h3 className="font-semibold text-[var(--o-ink)]">
                    Top results
                  </h3>
                  <span className="text-[var(--o-ink-3)]">10 organic</span>
                  <button
                    type="button"
                    aria-label="Download top results"
                    title="Download top results"
                    onClick={() => {
                      void copyText(
                        serp
                          .map((s) => `${s.rank}\t${s.domain}\t${s.title}`)
                          .join("\n"),
                      );
                      toast("Copied the top 10 results");
                    }}
                    className="ml-auto grid size-8 place-items-center rounded-[9px] text-[var(--o-ink-2)] hover:bg-[var(--o-hover)]"
                  >
                    <DownloadSimple size={16} />
                  </button>
                </div>
                <ol className="mx-5 min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]">
                  {serp.map((s) => (
                    <li
                      key={s.rank}
                      className="grid h-10 grid-cols-[20px_16px_minmax(0,1fr)] items-center gap-2 shadow-[inset_0_-1px_0_var(--o-line)]"
                    >
                      <span className="text-right text-[var(--o-ink-3)] tabular-nums">
                        {s.rank}
                      </span>
                      <Favicon domain={s.domain} />
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="shrink-0 font-medium text-[var(--o-ink)]">
                          {s.domain}
                        </span>
                        {s.own && (
                          <span className="shrink-0 rounded-full bg-[var(--o-accent-tint)] px-1.5 text-[11px] leading-[18px] font-medium text-[var(--o-accent)]">
                            You
                          </span>
                        )}
                        <span className="min-w-0 truncate text-[var(--o-ink-3)]">
                          {s.title}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
                <div className="flex h-[52px] shrink-0 items-center justify-between px-5 text-[13px] text-[var(--o-ink-3)]">
                  <span className="tabular-nums">1–10 of 10</span>
                  <button
                    type="button"
                    onClick={() =>
                      toast(
                        `Queued the top 100 results for “${current.keyword}”`,
                      )
                    }
                    className={raisedSm}
                  >
                    Load top 100
                  </button>
                </div>
              </div>
            </aside>
          </Panel>

          <KeywordIdeas
            rows={KEYWORDS}
            currentId={current.id}
            onCurrent={setCurrent}
            onResearch={research}
          />
        </>
      )}
    </div>
  );
}
