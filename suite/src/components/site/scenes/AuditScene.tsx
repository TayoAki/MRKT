import type { CSSProperties } from "react";
import { Check, Copy } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";

const MIX = [
  { label: "Critical", count: 4, color: "#c0362c" },
  { label: "Warning", count: 8, color: "#a65706" },
  { label: "Notice", count: 9, color: "#1a5fd8" },
];

const ISSUES = [
  { title: "Broken internal link", count: 3, color: "#c0362c" },
  { title: "Missing title tag", count: 1, color: "#c0362c" },
  { title: "Images missing alt text", count: 12, color: "#a65706" },
];

/** Workflow scene: OpenSEO audit summary; the selected issue's fix prompt gets copied. */
export function AuditScene() {
  return (
    <div className="text-[13px] text-[var(--o-ink)]">
      <p className="text-[15px] font-semibold">
        Issues <span className="tabular-nums">21</span>{" "}
        <span className="font-normal text-[var(--o-ink-3)]">on 42 pages</span>
      </p>
      <div className="mt-3 flex h-1.5 gap-0.5 overflow-hidden rounded-[3px]">
        {MIX.map((m, i) => (
          <span
            key={m.label}
            className="origin-left animate-fill"
            style={{ flexGrow: m.count, background: m.color, "--i": i } as CSSProperties}
          />
        ))}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[var(--o-ink-2)]">
        {MIX.map((m) => (
          <span key={m.label} className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-[2px]" style={{ background: m.color }} />
            {m.label} <b className="font-semibold text-[var(--o-ink)] tabular-nums">{m.count}</b>
          </span>
        ))}
      </div>
      <ul className="mt-4 overflow-hidden rounded-[10px] shadow-[inset_0_0_0_1px_var(--o-line)]">
        {ISSUES.map((issue, i) => {
          const selected = i === 0;
          return (
            <li
              key={issue.title}
              className={cn(
                "relative flex h-11 items-center gap-2.5 px-3",
                i > 0 && "shadow-[inset_0_1px_0_var(--o-line)]",
                selected &&
                  "bg-[linear-gradient(90deg,rgba(26,95,216,.1),rgba(26,95,216,.04))] shadow-[inset_2px_0_0_#1a5fd8,inset_0_0_0_1px_rgba(26,95,216,.12)]",
              )}
            >
              <span className="size-2 shrink-0 rounded-full" style={{ background: issue.color }} />
              <span className="min-w-0 flex-1 truncate font-medium">{issue.title}</span>
              <span className="text-[var(--o-ink-3)] tabular-nums">{issue.count}</span>
              {selected && (
                <span
                  className="relative inline-grid h-7 animate-press items-center rounded-[8px] bg-[#171717] px-2.5 text-[12px] font-medium text-white"
                  style={{ "--delay": "1100ms" } as CSSProperties}
                >
                  <span className="col-start-1 row-start-1 inline-flex items-center gap-1.5 opacity-0 animate-[site-hold_1300ms_linear]">
                    <Copy size={13} /> Copy prompt
                  </span>
                  <span
                    className="col-start-1 row-start-1 inline-flex animate-pop items-center gap-1.5"
                    style={{ "--i": 1, "--gap": "1300ms" } as CSSProperties}
                  >
                    <Check size={13} weight="bold" className="text-[#5be49b]" /> Prompt copied
                  </span>
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
