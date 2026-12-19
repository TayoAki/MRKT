import type { CSSProperties, ReactNode } from "react";
import { Browser, EnvelopeSimple, ShareNetwork } from "@phosphor-icons/react/dist/ssr";

const ROWS: Array<{ icon: ReactNode; label: ReactNode }> = [
  { icon: <Browser size={16} />, label: <><b className="font-semibold">Website</b> · Public</> },
  {
    icon: <EnvelopeSimple size={16} />,
    label: <><b className="font-semibold">Newsletter</b> · Weekly · 4,312 subscribers</>,
  },
  { icon: <ShareNetwork size={16} />, label: <><b className="font-semibold">Social</b> · LinkedIn, X, Threads</> },
];

/** Workflow scene: Ghost's publish summary; the three channels switch on, then the button is pressed. */
export function PublishScene() {
  return (
    <div className="text-[13px]">
      <p className="text-[20px] leading-[1.25] font-bold tracking-[-0.02em]">
        <span className="text-[#009554]">Ready, set, publish.</span>
        <br />
        Share it with the world.
      </p>
      <ul className="mt-5 divide-y divide-border/70 border-y border-border/70">
        {ROWS.map((r, i) => (
          <li key={i} className="flex h-11 items-center gap-3">
            <span className="text-muted-foreground">{r.icon}</span>
            <span className="min-w-0 flex-1 truncate">{r.label}</span>
            <span
              aria-hidden
              className="relative h-[18px] w-8 shrink-0 animate-[site-toggle-track_260ms_ease_both] rounded-full bg-[#009554]"
              style={{ animationDelay: `${400 + i * 350}ms` } as CSSProperties}
            >
              <span
                className="absolute top-[2px] left-[2px] size-[14px] translate-x-[14px] animate-[site-toggle-knob_260ms_cubic-bezier(.23,1,.32,1)_both] rounded-full bg-white shadow-[0_1px_2px_rgb(0_0_0/.2)]"
                style={{ animationDelay: `${400 + i * 350}ms` } as CSSProperties}
              />
            </span>
          </li>
        ))}
      </ul>
      <span
        className="mt-5 inline-flex h-9 animate-press items-center rounded-full bg-[#009554] px-4 text-sm font-semibold text-white"
        style={{ "--delay": "1700ms" } as CSSProperties}
      >
        Publish &amp; send, right now
      </span>
    </div>
  );
}
