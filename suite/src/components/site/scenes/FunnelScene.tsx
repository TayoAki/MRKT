import type { CSSProperties } from "react";
import { MODULES, type ModuleId } from "@/lib/modules";

const STEPS: Array<{ label: string; count: string; pct: number; pctLabel: string; module: ModuleId }> = [
  { label: "Organic search", count: "12,480", pct: 100, pctLabel: "100%", module: "seo" },
  { label: "Viewed pricing", count: "3,104", pct: 24.9, pctLabel: "24.9%", module: "analytics" },
  { label: "Signed up", count: "412", pct: 3.3, pctLabel: "3.3%", module: "email" },
  { label: "Deal won", count: "38", pct: 0.3, pctLabel: "0.3%", module: "crm" },
];

/** Workflow scene: an Umami funnel from search visit to signed deal; bars fill while in view. */
export function FunnelScene() {
  return (
    <div className="text-[13px]">
      <div className="flex items-baseline justify-between">
        <p className="text-[15px] font-semibold">Search to deal</p>
        <p className="text-[12px] text-muted-foreground">Last 30 days</p>
      </div>
      <ol className="mt-4 space-y-4">
        {STEPS.map((s, i) => (
          <li key={s.label} className="grid grid-cols-[28px_1fr] gap-3">
            <span className="grid size-7 place-items-center rounded-full bg-[#f5f5f5] text-[12px] font-semibold tabular-nums">
              {i + 1}
            </span>
            <div className="min-w-0">
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate font-medium">{s.label}</span>
                <span className="text-muted-foreground tabular-nums">{s.count}</span>
              </div>
              <div className="mt-1.5 flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#f5f5f5]">
                  <div
                    className="h-full origin-left animate-fill rounded-full"
                    style={
                      {
                        width: `${Math.max(s.pct, 1.5)}%`,
                        background: MODULES[s.module].tone,
                        "--i": i * 3,
                      } as CSSProperties
                    }
                  />
                </div>
                <span className="w-11 text-right text-[12px] font-bold tabular-nums">{s.pctLabel}</span>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
