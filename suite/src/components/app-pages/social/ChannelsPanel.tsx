"use client";

import { DotsThreeVertical, Plus, Sparkle } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { CHANNEL_GROUPS, NETWORKS, type Channel } from "@/lib/mock/social";
import { ChannelAvatar, NetworkGlyph } from "./network";

/* Postiz channels panel, light (SITE_SPEC 7.12). */

function ChannelMenu({
  channel,
  hidden,
  onToggleDisabled,
  onToggleHidden,
}: {
  channel: Channel;
  hidden: boolean;
  onToggleDisabled: () => void;
  onToggleHidden: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const item = "flex h-8 w-full items-center rounded-[9px] px-2.5 text-left text-[13px] font-medium hover:bg-[var(--o-hover)] hover:shadow-[inset_0_0_0_1px_var(--o-line)]";
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={`${channel.name} options`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "grid size-7 place-items-center rounded-[6px] text-[var(--o-ink-3)] transition-opacity hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]",
          open ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100",
        )}
      >
        <DotsThreeVertical size={18} weight="bold" />
      </button>
      {open && (
        <div role="menu" className="absolute top-8 right-0 z-30 w-48 animate-pop rounded-[14px] bg-[var(--o-menu-face)] p-1 shadow-[var(--sh-o-menu)] backdrop-blur-[24px] backdrop-saturate-[1.8]">
          <button type="button" role="menuitem" className={item} onClick={() => (setOpen(false), onToggleHidden())}>
            {hidden ? "Show in calendar" : "Hide in calendar"}
          </button>
          <button type="button" role="menuitem" className={item} onClick={() => (setOpen(false), onToggleDisabled())}>
            {channel.status === "disabled" ? "Enable channel" : "Disable channel"}
          </button>
        </div>
      )}
    </div>
  );
}

export function ChannelsPanel({
  channels,
  hidden,
  onCreate,
  onAi,
  onAddChannel,
  onReconnect,
  onToggleDisabled,
  onToggleHidden,
}: {
  channels: Channel[];
  hidden: Set<string>;
  onCreate: () => void;
  onAi: () => void;
  onAddChannel: () => void;
  onReconnect: (c: Channel) => void;
  onToggleDisabled: (c: Channel) => void;
  onToggleHidden: (c: Channel) => void;
}) {
  return (
    <aside className="hidden w-[260px] shrink-0 flex-col gap-5 overflow-y-auto bg-white p-5 xl:flex">
      <h2 className="text-[20px] leading-7 font-medium text-[var(--o-ink)]">Channels</h2>
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={onAddChannel}
          className="flex h-11 items-center justify-center gap-2 rounded-[8px] bg-[var(--o-fill)] text-[14px] font-medium text-[var(--o-ink)] transition-[background-color,scale] duration-150 hover:bg-[rgba(20,36,52,.08)] active:scale-[0.98]"
        >
          <Plus size={16} />
          Add channel
        </button>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCreate}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-[8px] bg-[#171717] text-[14px] font-medium text-white transition-[background-color,scale] duration-150 hover:bg-[#171717]/85 active:scale-[0.98]"
          >
            <Plus size={16} weight="bold" />
            Create post
          </button>
          <button
            type="button"
            onClick={onAi}
            aria-label="Draft a post with AI"
            title="Draft a post with AI"
            className="grid size-11 shrink-0 place-items-center rounded-[8px] bg-[#d6409f] text-white transition-[background-color,scale] duration-150 hover:bg-[#c2298a] active:scale-[0.96]"
          >
            <Sparkle size={18} weight="fill" />
          </button>
        </div>
      </div>

      {CHANNEL_GROUPS.map((group) => (
        <div key={group} className="flex flex-col gap-1">
          <div className="mb-1 text-xs text-[var(--o-ink-3)]">{group}</div>
          {channels
            .filter((c) => c.group === group)
            .map((c) => (
              <div
                key={c.id}
                className={cn(
                  "group relative -ml-5 flex items-center gap-3 rounded-e-[8px] py-1.5 pr-1 pl-5 transition-colors hover:bg-[var(--o-hover)]",
                  c.status === "disabled" && "opacity-50",
                )}
              >
                <span
                  aria-hidden
                  className="absolute top-1/2 left-0 h-9 w-1 -translate-y-1/2 rounded-e bg-gradient-to-b from-[#9b6bdc] to-[#8e4ec6] opacity-0 transition-opacity group-hover:opacity-100"
                />
                <span className="relative">
                  <ChannelAvatar channel={c} size={36} radius={8} badge={18} />
                  {c.status === "reconnect" && (
                    <button
                      type="button"
                      onClick={() => onReconnect(c)}
                      title="Needs reconnect · click to reconnect"
                      aria-label={`Reconnect ${c.name}`}
                      className="absolute -top-1 -left-1 z-10 grid size-[15px] place-items-center rounded-full bg-[#e5484d] text-[10px] font-bold text-white ring-2 ring-white"
                    >
                      !
                    </button>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] text-[var(--o-ink)]">{c.name}</span>
                  <span className="flex items-center gap-1 truncate text-xs text-[var(--o-ink-3)]">
                    {c.status === "reconnect" ? (
                      <span className="text-[#c0362c]">Needs reconnect</span>
                    ) : c.status === "disabled" ? (
                      "Disabled"
                    ) : hidden.has(c.id) ? (
                      "Hidden in calendar"
                    ) : (
                      <>
                        <NetworkGlyph network={c.network} size={11} />
                        {NETWORKS[c.network].label}
                      </>
                    )}
                  </span>
                </span>
                <ChannelMenu
                  channel={c}
                  hidden={hidden.has(c.id)}
                  onToggleDisabled={() => onToggleDisabled(c)}
                  onToggleHidden={() => onToggleHidden(c)}
                />
              </div>
            ))}
        </div>
      ))}
    </aside>
  );
}
