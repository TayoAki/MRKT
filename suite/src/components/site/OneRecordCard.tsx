import type { CSSProperties } from "react";
import { Avatar, RichText } from "@/components/ui/parts";
import { ModuleIcon } from "@/components/ui/ModuleIcon";
import { MODULES } from "@/lib/modules";
import { MAYA_TIMELINE } from "@/lib/mock/activity";
import { ScenePlayer } from "./ScenePlayer";

const ITEMS = MAYA_TIMELINE.slice(0, 6);

/**
 * SITE_SPEC 6.7 right column: Maya Chen's record on night. Timeline items pop in 350ms apart
 * once the card is in view (the ScenePlayer pauses the animations until then).
 */
export function OneRecordCard() {
  return (
    <ScenePlayer threshold={0.3} className="rounded-2xl bg-night-card p-5 ring-1 ring-white/10 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <Avatar name="Maya Chen" size={40} />
        <div className="min-w-0">
          <p className="text-[15px] font-semibold">Maya Chen</p>
          <p className="text-[13px] text-white/60">Head of Growth · Lumen Labs</p>
        </div>
        <span className="ml-auto rounded-full bg-white/[0.06] px-2.5 py-1 font-mono text-[11px] text-white/80 ring-1 ring-white/10">
          Proposal · $24,000
        </span>
      </div>
      <div className="my-5 h-px bg-white/10" />
      <ol className="relative space-y-4">
        <span aria-hidden className="absolute top-3 bottom-3 left-[11px] w-px bg-white/10" />
        {ITEMS.map((item, i) => (
          <li
            key={item.id}
            className="relative grid animate-pop grid-cols-[24px_1fr_auto] items-start gap-3"
            style={{ "--i": i, "--gap": "350ms" } as CSSProperties}
          >
            <ModuleIcon module={item.module} size={24} round className="ring-4 ring-night-card" />
            <div className="min-w-0 pt-0.5">
              <p className="text-[14px] leading-5 text-white/90">
                <RichText text={item.text} boldClassName="font-semibold text-white" />
              </p>
              <p className="mt-0.5 text-[12px] text-white/50">{MODULES[item.module].name}</p>
            </div>
            <span className="pt-1 font-mono text-[11px] text-white/40 tabular-nums">{item.when}</span>
          </li>
        ))}
      </ol>
    </ScenePlayer>
  );
}
