import { CalendarBlank, CaretDown } from "@phosphor-icons/react/dist/ssr";
import { MetricStrip, type StripCell } from "@/components/app/MetricStrip";
import { OverlapBars, type OverlapPoint } from "@/components/charts/OverlapBars";
import { Favicon } from "@/components/ui/parts";

const CELLS: StripCell[] = [
  { key: "visitors", label: "Visitors", value: "24.9K", delta: 12 },
  { key: "visits", label: "Visits", value: "32.6K", delta: 9 },
  { key: "views", label: "Views", value: "78.2K", delta: 15 },
  { key: "bounce", label: "Bounce rate", value: "38%", delta: -4, invert: true },
  { key: "duration", label: "Visit duration", value: "2m 41s", delta: 6 },
];

// 14 days ending on the mock "today" (Thu Dec 17); weekends dip.
const VISITORS = [702, 760, 548, 512, 812, 846, 871, 905, 884, 642, 598, 948, 990, 1046];
const VIEWS = [2140, 2310, 1650, 1580, 2480, 2620, 2700, 2810, 2760, 1990, 1840, 2950, 3080, 3270];

const DATA: OverlapPoint[] = VISITORS.map((v, i) => ({ label: `Dec ${4 + i}`, front: v, back: VIEWS[i] }));

/** Hero demo, Analytics tab: Umami metric strip (85%) over overlapping visitor/view bars. */
export function HeroAnalyticsScene() {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 text-[13px]">
        <Favicon domain="mrkt.example" size={18} />
        <span className="text-[15px] font-semibold">Company site</span>
        <span className="ml-1 inline-flex items-center gap-1.5 text-muted-foreground">
          <span className="relative inline-flex size-1.5">
            <span className="absolute inset-0 animate-ping rounded-full bg-[#00bb7f] opacity-70" />
            <span className="relative size-1.5 rounded-full bg-[#00bb7f]" />
          </span>
          <span className="tabular-nums">84</span> online
        </span>
        <span className="ml-auto inline-flex h-7 items-center gap-1.5 rounded-md border border-border/70 px-2.5 text-[12px] font-medium">
          <CalendarBlank size={13} /> Last 14 days <CaretDown size={10} weight="bold" />
        </span>
      </div>

      <div className="mt-4 max-sm:hidden" style={{ zoom: 0.85 }}>
        <MetricStrip cells={CELLS} />
      </div>
      <div className="mt-4 sm:hidden" style={{ zoom: 0.85 }}>
        <MetricStrip cells={[CELLS[0], CELLS[2]]} compact />
      </div>

      <div className="mt-5 rounded-[14px] bg-white px-3 pt-4 pb-3 shadow-[var(--sh-o-panel)]">
        <OverlapBars data={DATA} color="#12a594" heightClass="h-[150px] lg:h-[176px]" />
      </div>
    </div>
  );
}
