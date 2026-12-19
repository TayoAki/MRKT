import type { CSSProperties } from "react";
import type { Icon } from "@phosphor-icons/react";
import { InstagramLogo, LinkedinLogo, ThreadsLogo, XLogo } from "@phosphor-icons/react/dist/ssr";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

const POSTS: Array<{ day: number; net: Icon; tag: string; color: string; text: string }> = [
  { day: 0, net: LinkedinLogo, tag: "Launch", color: "#8e4ec6", text: "Six tools, one record" },
  { day: 1, net: InstagramLogo, tag: "Brand", color: "#d6409f", text: "Behind the scenes" },
  { day: 3, net: XLogo, tag: "Webinar", color: "#d6409f", text: "Own your data" },
  { day: 4, net: ThreadsLogo, tag: "Blog", color: "#8e4ec6", text: "Field notes" },
];

/** Bento Social visual: a Mon–Fri mini week where four posts drop into place on hover. */
export function SocialTile() {
  return (
    <div className="w-full rounded-xl bg-card p-3 shadow-border">
      <div className="grid grid-cols-5 gap-1.5">
        {DAYS.map((d, day) => (
          <div key={d} className="min-w-0">
            <div className="flex h-6 items-center justify-center text-[11px] font-medium text-muted-foreground">{d}</div>
            <div className="flex min-h-[112px] flex-col gap-1 rounded-md bg-muted/70 p-1">
              {POSTS.filter((p) => p.day === day).map((p) => {
                const Net = p.net;
                return (
                  <div
                    key={p.text}
                    className="overflow-hidden rounded-[6px] bg-white shadow-border tile-hover:animate-pop"
                    style={{ "--i": POSTS.indexOf(p), "--gap": "120ms" } as CSSProperties}
                  >
                    <div className="truncate px-1 text-[9px] leading-[14px] font-medium text-white" style={{ background: p.color }}>
                      {p.tag}
                    </div>
                    <div className="flex items-center gap-1 p-1">
                      <Net size={11} weight="fill" className="shrink-0" />
                      <span className="truncate text-[10.5px] leading-4">{p.text}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
