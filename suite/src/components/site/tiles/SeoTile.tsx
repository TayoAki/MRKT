import type { CSSProperties } from "react";
import { kdBand } from "../scenes/HeroSeoScene";

const ROWS = [
  { keyword: "open source crm", volume: "14,800", kd: 41 },
  { keyword: "self hosted crm", volume: "2,900", kd: 28 },
  { keyword: "crm for startups", volume: "6,600", kd: 47 },
  { keyword: "marketing automation software", volume: "18,100", kd: 71 },
];

const MIX = [
  { label: "Critical", count: 3, color: "#c0362c" },
  { label: "Warning", count: 8, color: "#a65706" },
  { label: "Notice", count: 9, color: "#1a5fd8" },
];

/** Bento SEO visual: keyword rows whose difficulty bars fill on hover, plus a site health line. */
export function SeoTile() {
  return (
    <div className="w-full overflow-hidden rounded-xl bg-card text-[13px] shadow-border">
      <div className="grid h-8 grid-cols-[minmax(0,1fr)_60px_76px] items-center gap-3 bg-[var(--o-fill)] px-4 text-[12px] font-medium text-[var(--o-ink-2)]">
        <span>Keyword</span>
        <span className="text-right">Volume</span>
        <span>KD</span>
      </div>
      {ROWS.map((r, i) => {
        const b = kdBand(r.kd);
        return (
          <div
            key={r.keyword}
            className="grid h-9 grid-cols-[minmax(0,1fr)_60px_76px] items-center gap-3 px-4 shadow-[inset_0_1px_0_var(--o-line)]"
          >
            <span className="truncate font-medium">{r.keyword}</span>
            <span className="text-right text-[var(--o-ink-2)] tabular-nums">{r.volume}</span>
            <span className="flex items-center gap-2">
              <span className="h-1.5 w-10 overflow-hidden rounded-full bg-[var(--o-track)]">
                <span
                  className="block h-full origin-left rounded-full tile-hover:animate-fill"
                  style={{ width: `${r.kd}%`, background: b.fill, "--i": i } as CSSProperties}
                />
              </span>
              <span className="tabular-nums" style={{ color: b.text }}>
                {r.kd}
              </span>
            </span>
          </div>
        );
      })}
      <div className="px-4 pt-3 pb-4 shadow-[inset_0_1px_0_var(--o-line)]">
        <p className="flex items-baseline gap-1.5 text-[12px] text-[var(--o-ink-2)]">
          Site health <b className="text-[15px] font-semibold text-[var(--o-ink)] tabular-nums">86</b>
          <span>·</span>
          <span className="text-[#c0362c]">3 critical</span>
        </p>
        <div className="mt-2 flex h-1.5 gap-0.5 overflow-hidden rounded-[3px]">
          {MIX.map((m, i) => (
            <span
              key={m.label}
              className="origin-left tile-hover:animate-fill"
              style={{ flexGrow: m.count, background: m.color, "--i": i + 4 } as CSSProperties}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
