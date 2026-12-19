import type { CSSProperties, ReactNode } from "react";
import { BookmarkSimple, MagnifyingGlass } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";
import { Bars } from "@/components/charts/Bars";

/** OpenSEO difficulty bands (SITE_SPEC 2.1 `--o-kd-*`). */
export function kdBand(kd: number): { fill: string; text: string; label: string } {
  if (kd < 30) return { fill: "#2e9a5e", text: "#23794a", label: "Easy" };
  if (kd < 50) return { fill: "#c99510", text: "#8f6a06", label: "Medium" };
  if (kd < 70) return { fill: "#dd6e1f", text: "#ae5216", label: "Hard" };
  return { fill: "#d03a30", text: "#b42f26", label: "Very hard" };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const SEARCHES = [12100, 13400, 14800, 13900, 14200, 12900, 11800, 12600, 15400, 16900, 17800, 16300];

const ROWS = [
  { keyword: "open source crm", volume: "14,800", kd: 41, cpc: "$18.20" },
  { keyword: "free crm software", volume: "33,100", kd: 62, cpc: "$21.40" },
  { keyword: "crm for startups", volume: "6,600", kd: 47, cpc: "$24.65" },
  { keyword: "self hosted crm", volume: "2,900", kd: 28, cpc: "$9.10" },
];

function Metric({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[12px] text-[var(--o-ink-2)]">{label}</dt>
      <dd className="mt-0.5 flex items-baseline gap-1.5 text-[22px] leading-8 font-semibold tracking-[-0.02em] text-[var(--o-ink)] tabular-nums">
        {children}
      </dd>
    </div>
  );
}

/** Hero demo, SEO tab: OpenSEO keyword overview with monthly searches and related keywords. */
export function HeroSeoScene() {
  const band = kdBand(41);
  return (
    <div className="flex h-full flex-col text-[13px] text-[var(--o-ink)]">
      <div className="flex items-center gap-2">
        <MagnifyingGlass size={16} className="text-[var(--o-ink-3)]" />
        <span className="text-[17px] font-semibold tracking-tight">open source crm</span>
        <span className="inline-flex items-center gap-1.5 text-[12px] text-[var(--o-ink-3)]">
          <span className="size-1.5 rounded-full bg-[#c27a10]" /> Commercial
        </span>
        <span className="ml-auto inline-flex h-7 items-center gap-1.5 rounded-[9px] bg-[var(--o-raised)] px-2.5 text-[12px] font-medium shadow-[var(--sh-o-raised)] max-sm:hidden">
          <BookmarkSimple size={13} /> Save keyword
        </span>
      </div>

      <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-3">
        <Metric label="Monthly volume">14,800</Metric>
        <Metric label="Keyword difficulty">
          41
          <span className="inline-flex items-center gap-1 text-[12px] font-medium" style={{ color: band.text }}>
            <span className="size-1.5 rounded-full" style={{ background: band.fill }} />
            {band.label}
          </span>
        </Metric>
        <Metric label="Cost per click">$18.20</Metric>
      </dl>

      <div className="mt-5 rounded-[14px] bg-white p-4 shadow-[var(--sh-o-panel)]">
        <p className="text-[12px] font-semibold">
          Monthly searches <span className="font-normal text-[var(--o-ink-3)]">Jan – Dec 2026</span>
        </p>
        <Bars
          className="mt-3"
          data={SEARCHES}
          labels={MONTHS.map((m) => m[0])}
          valueLabels={SEARCHES.map((v) => `${(v / 1000).toFixed(1)}K`)}
          color="#f76a15"
          heightClass="h-[118px] sm:h-[132px]"
        />
      </div>

      <div className="mt-4 overflow-hidden rounded-[14px] bg-white shadow-[var(--sh-o-panel)]">
        <div className="grid h-8 grid-cols-[minmax(0,1fr)_72px_84px] items-center gap-3 bg-[var(--o-fill)] px-4 text-[12px] font-medium text-[var(--o-ink-2)] sm:grid-cols-[minmax(0,1fr)_80px_96px_64px]">
          <span>Keyword</span>
          <span className="text-right">Volume</span>
          <span>Difficulty</span>
          <span className="text-right max-sm:hidden">CPC</span>
        </div>
        {ROWS.map((r, i) => {
          const b = kdBand(r.kd);
          return (
            <div
              key={r.keyword}
              className={cn(
                "grid h-9 grid-cols-[minmax(0,1fr)_72px_84px] items-center gap-3 px-4 shadow-[inset_0_1px_0_var(--o-line)] sm:grid-cols-[minmax(0,1fr)_80px_96px_64px]",
                i === 0 && "bg-[var(--o-sel)]",
              )}
            >
              <span className="truncate font-medium">{r.keyword}</span>
              <span className="text-right tabular-nums">{r.volume}</span>
              <span className="flex items-center gap-2">
                <span className="h-1 w-8 overflow-hidden rounded-full bg-[var(--o-track)]">
                  <span
                    className="block h-full origin-left animate-fill rounded-full"
                    style={{ width: `${r.kd}%`, background: b.fill, "--i": i + 2 } as CSSProperties}
                  />
                </span>
                <span className="tabular-nums">{r.kd}</span>
              </span>
              <span className="text-right text-[var(--o-ink-2)] tabular-nums max-sm:hidden">{r.cpc}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
