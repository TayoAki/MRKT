"use client";

import {
  ArrowClockwise,
  BookmarkSimple,
  CaretDown,
  ClockCounterClockwise,
  Crosshair,
  DownloadSimple,
  Info,
  MagnifyingGlass,
  PlugsConnected,
  SlidersHorizontal,
  Translate,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { loadMoreIdeas, saveKeywords, trackKeywords, unsaveKeywords, untrackKeywords } from "@/app/app/seo/actions";
import { EmptyState, Metrics, Panel, Sep } from "@/components/app/Panel";
import { SearchBar } from "@/components/app/SearchBar";
import { useToast } from "@/components/app/Toast";
import { Bars } from "@/components/charts/Bars";
import { TimeAgo } from "@/components/ui/TimeAgo";
import { Favicon, Kbd } from "@/components/ui/parts";
import { cn } from "@/lib/cn";
import { formatCompact, formatNumber } from "@/lib/format";
import { MODULES } from "@/lib/modules";
import {
  competitionBand,
  COUNTRIES,
  countryDef,
  INTENT_COLOR,
  INTENT_LABEL,
  kdBand,
  LANGUAGES,
  languageDef,
  MATCH_OPTIONS,
  monthLong,
  monthShort,
  normalizeKeyword,
  type CountryCode,
  type KeywordMetrics,
  type KwRow,
  type LanguageCode,
  type MatchMode,
  type ResearchView,
} from "./constants";
import { KeywordIdeas, type GridView } from "./KeywordIdeas";
import { copyText, MenuButton, quietSm, quietTool, raised, raisedSm } from "./optic";

/* SITE_SPEC 7.10 — OpenSEO keyword research (research/openseo.md §5.3A, §6.6–6.8), on real data:
   searches run through the server (DataForSEO, cached), saved and tracked keywords come from the database. */

export type KeywordResearchProps = {
  providerConfigured: boolean;
  siteDomain: string;
  saved: KwRow[];
  recent: string[];
  query: { q: string; country: CountryCode; language: LanguageCode; match: MatchMode; depth: number };
  research: ResearchView | null;
  researchError: string | null;
  rankLocation: { country: CountryCode; language: LanguageCode };
  rankCheck: { running: boolean; lastCheckedAt: Date | null; nextAt: Date | null };
};

function blankRow(m: KeywordMetrics): KwRow {
  return {
    ...m,
    id: `idea:${m.keyword}`,
    dbId: null,
    saved: false,
    tracked: false,
    position: null,
    previousPosition: null,
    rankingUrl: null,
    lastCheckedAt: null,
    createdAt: null,
    source: null,
  };
}

/** Fresh provider metrics merged with the saved/tracked state from the database. */
function mergeRow(m: KeywordMetrics, saved: Map<string, KwRow>): KwRow {
  const s = saved.get(m.keyword);
  return s ? { ...s, ...m } : blankRow(m);
}

export function KeywordResearch(props: KeywordResearchProps) {
  const { providerConfigured, saved, recent, query, research, researchError, rankLocation, rankCheck } = props;
  const router = useRouter();
  const { toast } = useToast();
  const [navigating, startNav] = useTransition();
  const [acting, startAct] = useTransition();
  const [loadingMore, startLoadMore] = useTransition();

  const [tabs, setTabs] = useState<string[]>(() => (query.q ? [query.q] : []));
  const [input, setInput] = useState(query.q);
  const [country, setCountry] = useState<CountryCode>(query.country);
  const [language, setLanguage] = useState<LanguageCode>(query.language);
  const [match, setMatch] = useState<MatchMode>(query.match);
  const [current, setCurrent] = useState<string | null>(research?.keyword ?? null);
  const [view, setView] = useState<GridView>(research ? "ideas" : "saved");
  const [extra, setExtra] = useState<{ key: string; items: KeywordMetrics[]; total: number | null }>({ key: "", items: [], total: null });

  // A new search result (after navigation) resets the overview, the open tabs and the list view.
  const researchKey = research ? `${research.keyword}|${research.country}|${research.language}|${research.match}` : "";
  const [lastKey, setLastKey] = useState(researchKey);
  const [lastQ, setLastQ] = useState(query.q);
  if (researchKey !== lastKey) {
    setLastKey(researchKey);
    if (research) {
      setCurrent(research.keyword);
      setView("ideas");
    } else if (view === "ideas") setView("saved");
  }
  if (query.q !== lastQ) {
    setLastQ(query.q);
    setInput(query.q);
    if (query.q && !tabs.includes(query.q)) setTabs((t) => [...t, query.q].slice(-4));
  }

  const savedByKw = useMemo(() => new Map(saved.map((r) => [r.keyword, r])), [saved]);
  const extraItems = useMemo(() => (extra.key === researchKey ? extra.items : []), [extra, researchKey]);
  const ideaRows = useMemo(() => {
    if (!research) return [];
    const seen = new Set<string>();
    const out: KwRow[] = [];
    for (const m of [...research.ideas, ...extraItems]) {
      if (seen.has(m.keyword)) continue;
      seen.add(m.keyword);
      out.push(mergeRow(m, savedByKw));
    }
    return out;
  }, [research, extraItems, savedByKw]);
  const savedRows = useMemo(() => saved.filter((r) => r.saved), [saved]);
  const trackedRows = useMemo(() => saved.filter((r) => r.tracked), [saved]);
  const ideasTotal = research ? Math.max(research.ideasTotal, extra.key === researchKey && extra.total !== null ? extra.total : 0) : 0;
  const hasMore = !!research && ideaRows.length < ideasTotal && ideaRows.length < 1000;

  const hrefFor = (q: string, o: { country: CountryCode; language: LanguageCode; match: MatchMode; depth?: number }) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    p.set("loc", o.country);
    p.set("lang", o.language);
    if (o.match !== "broad") p.set("match", o.match);
    if (o.depth === 100) p.set("serp", "100");
    return `/app/seo?${p.toString()}`;
  };

  const research_ = (raw: string, o: { country?: CountryCode; language?: LanguageCode; match?: MatchMode } = {}) => {
    const q = normalizeKeyword(raw).slice(0, 80);
    if (!q) return;
    setTabs((t) => (t.includes(q) ? t : [...t, q].slice(-4)));
    setInput(q);
    setCurrent(q);
    startNav(() => {
      router.push(hrefFor(q, { country: o.country ?? country, language: o.language ?? language, match: o.match ?? match }), { scroll: false });
    });
  };

  const closeTab = (q: string) => {
    const next = tabs.filter((t) => t !== q);
    setTabs(next);
    if (q !== query.q) return;
    if (next.length) research_(next[next.length - 1]);
    else {
      setInput("");
      startNav(() => router.push(hrefFor("", { country, language, match }), { scroll: false }));
    }
  };

  const loadMore = () => {
    if (!research) return;
    startLoadMore(async () => {
      const res = await loadMoreIdeas({
        q: research.keyword,
        country: research.country,
        language: research.language,
        match: research.match,
        offset: research.ideas.length + extraItems.length,
      });
      if ("error" in res) return toast(res.error);
      if (!res.items.length) {
        setExtra({ key: researchKey, items: extraItems, total: research.ideas.length + extraItems.length });
        return toast("No more keyword ideas");
      }
      setExtra({ key: researchKey, items: [...extraItems, ...res.items], total: res.total });
    });
  };

  // The overview shows the searched keyword, or the row clicked in the table.
  const searched = research?.keyword ?? null;
  const currentRow: KwRow | null = useMemo(() => {
    if (!research) return null;
    const key = current ?? research.keyword;
    if (key === research.keyword) {
      const base = research.overview ?? {
        keyword: research.keyword,
        volume: null,
        kd: null,
        cpc: null,
        competition: null,
        intent: "unknown" as const,
        trend: null,
        trendMonths: null,
      };
      return mergeRow({ ...base, keyword: research.keyword }, savedByKw);
    }
    return ideaRows.find((r) => r.keyword === key) ?? savedByKw.get(key) ?? null;
  }, [research, current, ideaRows, savedByKw]);
  const isSearched = currentRow?.keyword === searched;

  const toggleSave = (row: KwRow) =>
    startAct(async () => {
      const res = row.saved && row.dbId ? await unsaveKeywords({ ids: [row.dbId] }) : await saveKeywords({ rows: [metricsOf(row)] });
      toast("error" in res ? res.error : row.saved ? `Removed “${row.keyword}” from Saved keywords` : `Saved “${row.keyword}” to Saved keywords`);
    });
  const toggleTrack = (row: KwRow) =>
    startAct(async () => {
      const res =
        row.tracked && row.dbId
          ? await untrackKeywords({ ids: [row.dbId] })
          : await trackKeywords(row.dbId ? { ids: [row.dbId], country, language } : { rows: [metricsOf(row)], country, language });
      toast(
        "error" in res
          ? res.error
          : row.tracked
            ? `Stopped tracking “${row.keyword}”`
            : providerConfigured
              ? `Tracking “${row.keyword}” · checking its position now`
              : `Tracking “${row.keyword}”`,
      );
    });

  const cDef = countryDef(country);
  const serp = research?.serp ?? [];

  return (
    <div className="px-6 pb-8">
      {/* Search-page head (Optic `.o-head`) */}
      <header className="flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 pt-2">
        <h1 className="text-[15px] font-semibold text-[var(--o-ink)]">Keyword research</h1>
        {tabs.length > 0 && <span aria-hidden className="h-5 w-px bg-[var(--o-line-2)]" />}
        <div role="tablist" aria-label="Open searches" className="flex min-w-0 flex-wrap items-center gap-1">
          {tabs.map((t) => {
            const on = t === query.q;
            return (
              <span
                key={t}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-[9px] pr-1 pl-2.5 text-[13px] font-medium transition-[background-color,box-shadow] duration-150",
                  on ? "bg-white text-[var(--o-ink)] shadow-[var(--sh-o-raised)]" : "text-[var(--o-ink-2)] hover:bg-[var(--o-hover)]",
                )}
              >
                <button type="button" role="tab" aria-selected={on} onClick={() => research_(t)} className="max-w-48 truncate">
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
        {recent.length > 0 && (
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
              options={recent.map((q) => ({ value: q, label: q, icon: <MagnifyingGlass /> }))}
              onSelect={(q) => research_(q)}
            />
          </div>
        )}
      </header>

      {/* Frosted search bar */}
      <SearchBar
        value={input}
        onChange={setInput}
        onSubmit={() => research_(input)}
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
                    <span className="text-[15px] leading-none">{cDef.flag}</span>
                    {cDef.label}
                    <CaretDown size={12} className="!size-3" />
                  </>
                }
                value={country}
                options={COUNTRIES.map((c) => ({ value: c.value, label: c.label, icon: <span className="text-[15px] leading-none">{c.flag}</span> }))}
                onSelect={(v) => {
                  const c = countryDef(v);
                  setCountry(c.value);
                  setLanguage(c.language);
                }}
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
                    {languageDef(language).label}
                    <CaretDown size={12} className="!size-3" />
                  </>
                }
                value={language}
                options={LANGUAGES.map((l) => ({ value: l.value, label: l.label }))}
                onSelect={(v) => setLanguage(languageDef(v).value)}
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
                options={MATCH_OPTIONS.map((m) => ({ value: m.value, label: m.label, hint: m.hint }))}
                onSelect={(v) => setMatch((MATCH_OPTIONS.find((m) => m.value === v)?.value ?? "broad") as MatchMode)}
              />
            </span>
            <button
              type="submit"
              disabled={navigating}
              className="ml-1 inline-flex h-10 items-center rounded-[9px] bg-[#171717] px-5 text-[13px] font-medium text-white transition-[background-color,scale] duration-150 hover:bg-[#171717]/85 active:scale-[0.96] disabled:opacity-70"
            >
              {navigating ? "Searching…" : "Search"}
            </button>
          </>
        }
      />
      <p className="mt-2 flex items-center gap-1.5 text-xs text-[var(--o-ink-2)]">
        <Info size={14} className="shrink-0 text-[var(--o-ink-3)]" />
        <span>
          Press <Kbd>/</Kbd> to search.{" "}
          {providerConfigured ? (
            research ? (
              <>
                Data from DataForSEO, fetched <TimeAgo date={research.fetchedAt} /> (searches are cached for 7 days).
              </>
            ) : (
              "Results use last month's data from DataForSEO."
            )
          ) : (
            "Searching needs a keyword data provider."
          )}
        </span>
      </p>

      {!providerConfigured ? (
        <Panel className="mt-4">
          <EmptyState
            icon={<PlugsConnected />}
            title="Connect a keyword data provider in Settings to research new keywords"
            action={
              <Link href="/app/settings" className={raised}>
                Open Settings
              </Link>
            }
          >
            {query.q ? `No search data for “${query.q}” yet. ` : ""}
            Search volumes, keyword ideas, top results and daily rank checks come from DataForSEO. Add your API login and password in
            Settings. Your saved and tracked keywords stay available below.
          </EmptyState>
        </Panel>
      ) : researchError ? (
        <Panel className="mt-4">
          <EmptyState
            icon={<WarningCircle />}
            title={`Couldn't research “${query.q}”`}
            action={
              <button type="button" onClick={() => startNav(() => router.refresh())} className={raised}>
                <ArrowClockwise />
                Try again
              </button>
            }
          >
            {researchError}
          </EmptyState>
        </Panel>
      ) : !research ? (
        <Panel className="mt-4">
          <EmptyState
            icon={<MagnifyingGlass />}
            title="Find keywords worth writing about"
            action={
              (recent.length ? recent : savedRows.slice(0, 4).map((r) => r.keyword)).length ? (
                <div className="flex flex-wrap gap-1.5">
                  {(recent.length ? recent : savedRows.slice(0, 4).map((r) => r.keyword)).slice(0, 4).map((q) => (
                    <button key={q} type="button" onClick={() => research_(q)} className={raisedSm}>
                      {q}
                    </button>
                  ))}
                </div>
              ) : undefined
            }
          >
            Type a topic above and press Search{recent.length ? ", or start from one of your recent searches" : savedRows.length ? ", or start from a saved keyword" : ""}.
          </EmptyState>
        </Panel>
      ) : (
        /* Overview: big numbers + monthly bars + SERP side column */
        <Panel className={cn("mt-4 grid overflow-hidden transition-opacity lg:grid-cols-[minmax(0,1fr)_clamp(320px,34%,460px)]", navigating && "opacity-60")}>
          <div className="min-w-0">
            <div className="p-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h2 className="text-[20px] leading-7 font-semibold text-[var(--o-ink)]">{currentRow?.keyword ?? research.keyword}</h2>
                {currentRow && currentRow.intent !== "unknown" && (
                  <span className="inline-flex items-center gap-1.5 text-[13px] text-[var(--o-ink-2)]">
                    <i className="size-1.5 rounded-full" style={{ background: INTENT_COLOR[currentRow.intent] }} />
                    {INTENT_LABEL[currentRow.intent]}
                  </span>
                )}
                <div className="ml-auto flex items-center gap-1">
                  {currentRow && (
                    <>
                      <button type="button" disabled={acting} onClick={() => toggleSave(currentRow)} className={cn(quietSm, "h-8", currentRow.saved && "[&_svg]:!text-[var(--o-accent)]")}>
                        <BookmarkSimple weight={currentRow.saved ? "fill" : "regular"} />
                        {currentRow.saved ? "Saved" : "Save"}
                      </button>
                      <button type="button" disabled={acting} onClick={() => toggleTrack(currentRow)} className={cn(quietSm, "h-8", currentRow.tracked && "[&_svg]:!text-[var(--o-accent)]")}>
                        <Crosshair weight={currentRow.tracked ? "bold" : "regular"} />
                        {currentRow.tracked ? "Tracking" : "Track"}
                      </button>
                    </>
                  )}
                  {!isSearched && currentRow && (
                    <button type="button" onClick={() => research_(currentRow.keyword)} className={cn(quietSm, "h-8")}>
                      <MagnifyingGlass />
                      Research this keyword
                    </button>
                  )}
                </div>
              </div>
              {currentRow && currentRow.volume === null && currentRow.kd === null && currentRow.cpc === null ? (
                <p className="mt-4 text-[13px] text-[var(--o-ink-2)]">
                  {isSearched
                    ? "The data provider has no search volume for this exact keyword in this location. Related ideas are below."
                    : "No search data for this keyword yet. Research it to load volume, difficulty and top results."}
                </p>
              ) : (
                currentRow && (
                  <Metrics
                    className="mt-4"
                    items={[
                      { label: "Monthly volume", value: currentRow.volume !== null ? formatNumber(currentRow.volume) : "—" },
                      {
                        label: "Keyword difficulty",
                        value: currentRow.kd ?? "—",
                        band: currentRow.kd !== null ? { label: kdBand(currentRow.kd).label, color: kdBand(currentRow.kd).text } : undefined,
                      },
                      { label: "Cost per click", value: currentRow.cpc !== null ? `$${currentRow.cpc.toFixed(2)}` : "—" },
                      {
                        label: "Competition",
                        value: currentRow.competition !== null ? currentRow.competition.toFixed(2) : "—",
                        unit: currentRow.competition !== null ? competitionBand(currentRow.competition) : undefined,
                      },
                    ]}
                  />
                )
              )}
            </div>
            <div className="p-5 shadow-[inset_0_1px_0_var(--o-line)]">
              <div className="flex items-baseline gap-2">
                <h3 className="text-[15px] font-semibold text-[var(--o-ink)]">Monthly searches</h3>
                {currentRow?.trend && currentRow.trendMonths && (
                  <span className="text-[13px] text-[var(--o-ink-3)]">
                    {monthLong(currentRow.trendMonths[0])} – {monthLong(currentRow.trendMonths[currentRow.trendMonths.length - 1])}
                  </span>
                )}
              </div>
              {currentRow?.trend && currentRow.trendMonths ? (
                <Bars
                  key={currentRow.keyword}
                  className="mt-3 max-sm:[&_span.mb-1]:hidden"
                  data={currentRow.trend}
                  labels={currentRow.trendMonths.map(monthShort)}
                  valueLabels={currentRow.trend.map((v) => formatCompact(v))}
                  color={MODULES.seo.tone}
                />
              ) : (
                <p className="mt-3 text-[13px] text-[var(--o-ink-3)]">No monthly data for this keyword.</p>
              )}
            </div>
          </div>

          <aside className="relative min-w-0 shadow-[inset_0_1px_0_var(--o-line)] lg:shadow-[inset_1px_0_0_var(--o-line)]">
            {/* On wide screens the column takes the overview's height and the list scrolls inside it. */}
            <div className="flex flex-col lg:absolute lg:inset-0">
              <div className="flex h-[60px] shrink-0 items-center gap-2 px-5 pt-1">
                <h3 className="font-semibold text-[var(--o-ink)]">Top results</h3>
                <span className="text-[var(--o-ink-3)]">{isSearched ? `${serp.length} organic` : `for “${research.keyword}”`}</span>
                <button
                  type="button"
                  aria-label="Download top results"
                  title="Copy top results"
                  disabled={!serp.length}
                  onClick={() => {
                    void copyText(["rank\tdomain\turl\ttitle", ...serp.map((s) => `${s.rank}\t${s.domain}\t${s.url}\t${s.title}`)].join("\n"));
                    toast(`Copied the top ${serp.length} results`);
                  }}
                  className="ml-auto grid size-8 place-items-center rounded-[9px] text-[var(--o-ink-2)] hover:bg-[var(--o-hover)] disabled:opacity-40"
                >
                  <DownloadSimple size={16} />
                </button>
              </div>
              {serp.length ? (
                <ol className="mx-5 min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]">
                  {serp.map((s) => (
                    <li key={`${s.rank}-${s.url}`} className="grid h-10 grid-cols-[20px_16px_minmax(0,1fr)] items-center gap-2 shadow-[inset_0_-1px_0_var(--o-line)]">
                      <span className="text-right text-[var(--o-ink-3)] tabular-nums">{s.rank}</span>
                      <Favicon domain={s.domain} />
                      <a href={s.url} target="_blank" rel="noreferrer noopener" title={s.url} className="group/serp flex min-w-0 items-center gap-2">
                        <span className="shrink-0 font-medium text-[var(--o-ink)] group-hover/serp:underline">{s.domain}</span>
                        {s.own && (
                          <span className="shrink-0 rounded-full bg-[var(--o-accent-tint)] px-1.5 text-[11px] leading-[18px] font-medium text-[var(--o-accent)]">You</span>
                        )}
                        <span className="min-w-0 truncate text-[var(--o-ink-3)]">{s.title}</span>
                      </a>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mx-5 flex-1 text-[13px] text-[var(--o-ink-3)]">No organic results for this search.</p>
              )}
              <div className="flex h-[52px] shrink-0 items-center justify-between px-5 text-[13px] text-[var(--o-ink-3)]">
                <span className="tabular-nums">{serp.length ? `1–${serp.length} of ${serp.length}` : "0 results"}</span>
                {research.serpDepth < 100 && serp.length >= 10 && (
                  <button
                    type="button"
                    disabled={navigating}
                    onClick={() =>
                      startNav(() =>
                        router.push(hrefFor(research.keyword, { country: research.country, language: research.language, match: research.match, depth: 100 }), {
                          scroll: false,
                        }),
                      )
                    }
                    className={raisedSm}
                  >
                    {navigating ? "Loading…" : "Load top 100"}
                  </button>
                )}
              </div>
            </div>
          </aside>
        </Panel>
      )}

      <KeywordIdeas
        view={view}
        onView={setView}
        counts={{ ideas: research ? ideasTotal : null, saved: savedRows.length, tracked: trackedRows.length }}
        rows={view === "ideas" ? ideaRows : view === "saved" ? savedRows : trackedRows}
        ideasTotal={ideasTotal}
        ideasLabel={research ? `for “${research.keyword}”` : undefined}
        currentKey={currentRow?.keyword ?? null}
        onCurrent={(row) => setCurrent(row.keyword)}
        onResearch={(kw) => research_(kw)}
        providerConfigured={providerConfigured}
        country={country}
        language={language}
        rankLocation={rankLocation}
        rankCheck={rankCheck}
        hasMore={hasMore}
        onLoadMore={loadMore}
        loadingMore={loadingMore}
      />
    </div>
  );
}

function metricsOf(r: KwRow) {
  return { keyword: r.keyword, volume: r.volume, kd: r.kd, cpc: r.cpc, competition: r.competition, intent: r.intent, trend: r.trend };
}
