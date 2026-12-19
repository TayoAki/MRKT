"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Lock } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";
import { Seg } from "@/components/ui/Seg";
import { ModuleIcon } from "@/components/ui/ModuleIcon";
import { Avatar, LogoMark } from "@/components/ui/parts";
import { MODULES, type ModuleId } from "@/lib/modules";
import { useInView, useReducedMotion } from "./useInView";
import { HeroCrmScene } from "./scenes/HeroCrmScene";
import { HeroEmailScene } from "./scenes/HeroEmailScene";
import { HeroSiteScene } from "./scenes/HeroSiteScene";
import { HeroAnalyticsScene } from "./scenes/HeroAnalyticsScene";
import { HeroSeoScene } from "./scenes/HeroSeoScene";
import { HeroSocialScene } from "./scenes/HeroSocialScene";

const ADVANCE_MS = 6000;
const USER_PAUSE_MS = 20000;

const TABS: Array<{ id: ModuleId; path: string; caption: string; scene: () => ReactNode }> = [
  {
    id: "crm",
    path: "/crm/people",
    caption: "Every contact, company and deal in one spreadsheet-fast table.",
    scene: () => <HeroCrmScene />,
  },
  {
    id: "email",
    path: "/email/campaigns",
    caption: "Write a campaign, check it, send it. Opens and clicks land on the contact.",
    scene: () => <HeroEmailScene />,
  },
  {
    id: "site",
    path: "/site/posts",
    caption: "Publish a post to your site and newsletter in one step.",
    scene: () => <HeroSiteScene />,
  },
  {
    id: "analytics",
    path: "/analytics",
    caption: "Cookie-free analytics, tied to the people who convert.",
    scene: () => <HeroAnalyticsScene />,
  },
  {
    id: "seo",
    path: "/seo/keywords",
    caption: "Keyword research, rank tracking and site audits without another login.",
    scene: () => <HeroSeoScene />,
  },
  {
    id: "social",
    path: "/social/calendar",
    caption: "Plan a week of posts across every network on one calendar.",
    scene: () => <HeroSocialScene />,
  },
];

/**
 * SITE_SPEC 6.2 — MailCheap tabbed browser frame on a Ghost floor, with an Umami caption.
 * Auto-advances every 6s while on screen; a click pauses autoplay for 20s.
 */
export function HeroDemo() {
  const [active, setActive] = useState(0);
  const [run, setRun] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const inView = useInView(frameRef, { threshold: 0.2 });
  const reduced = useReducedMotion();
  const autoplay = inView && !reduced && !userPaused;

  useEffect(() => {
    if (!autoplay) return;
    const t = window.setTimeout(() => {
      setActive((a) => (a + 1) % TABS.length);
      setRun((r) => r + 1);
    }, ADVANCE_MS);
    return () => window.clearTimeout(t);
  }, [autoplay, run]);

  useEffect(() => {
    if (!userPaused) return;
    const t = window.setTimeout(() => setUserPaused(false), USER_PAUSE_MS);
    return () => window.clearTimeout(t);
  }, [userPaused, run]);

  const select = (i: number) => {
    setActive(i);
    setRun((r) => r + 1);
    setUserPaused(true);
  };

  // On narrow screens the tab track scrolls: keep the active tab centered in it.
  const tabsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = tabsRef.current;
    if (!box || box.scrollWidth <= box.clientWidth) return;
    const btn = box.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!btn) return;
    box.scrollTo({ left: btn.offsetLeft - (box.clientWidth - btn.offsetWidth) / 2, behavior: "smooth" });
  }, [active]);

  const tab = TABS[active];

  return (
    <>
      <div className="relative mt-14 px-4 sm:mt-16 sm:px-6">
        <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-1/2 bg-[#efefee]" />

        <div className="flex animate-enter justify-center" style={{ "--stagger": 4 } as CSSProperties}>
          <div ref={tabsRef} className="no-scrollbar relative max-w-full overflow-x-auto p-px">
            <Seg
              variant="paper"
              ariaLabel="Product modules"
              value={tab.id}
              onChange={(id) => select(TABS.findIndex((t) => t.id === id))}
              className="max-sm:gap-0.5"
              itemClassName="max-sm:px-3 max-sm:text-[13px]"
              options={TABS.map((t, i) => {
                const on = i === active;
                return {
                  value: t.id,
                  icon: (
                    <span className="hidden sm:inline-flex">
                      <ModuleIcon module={t.id} size={14} variant={on ? "solid" : "soft"} />
                    </span>
                  ),
                  label: (
                    <>
                      {MODULES[t.id].name}
                      {on && autoplay && (
                        <span aria-hidden className="absolute inset-x-4 bottom-1 h-0.5 overflow-hidden rounded-full bg-foreground/20">
                          <span
                            key={`${active}-${run}`}
                            className="block h-full origin-left animate-progress rounded-full bg-foreground"
                            style={{ "--for": ADVANCE_MS } as CSSProperties}
                          />
                        </span>
                      )}
                    </>
                  ),
                };
              })}
            />
          </div>
        </div>

        <div
          ref={frameRef}
          role="tabpanel"
          aria-label={`${MODULES[tab.id].name} demo`}
          className="mx-auto mt-8 h-[30rem] max-w-[62rem] overflow-hidden rounded-2xl bg-card shadow-frame sm:h-[34rem] lg:h-[36rem]"
        >
          <div className="flex h-10 items-center border-b border-border/60 px-4">
            <span className="flex w-[42px] gap-1.5">
              <span className="size-2.5 rounded-full bg-border" />
              <span className="size-2.5 rounded-full bg-border" />
              <span className="size-2.5 rounded-full bg-border" />
            </span>
            <span className="mx-auto flex items-center gap-1.5 rounded-md bg-muted px-3 py-1 font-mono text-[11px] text-muted-foreground">
              <Lock size={11} weight="bold" />
              {tab.path}
            </span>
            <span className="w-[42px]" />
          </div>

          <div className="flex h-[calc(100%-2.5rem)]">
            <aside className="hidden w-48 shrink-0 flex-col gap-0.5 border-r border-border/60 bg-[#fafafa] p-3 sm:flex">
              <div className="mb-3 flex h-8 items-center gap-2 px-2">
                <LogoMark size={20} />
                <span className="text-[13px] font-semibold tracking-tight">MRKT</span>
              </div>
              {TABS.map((t, i) => (
                <button
                  key={t.id}
                  type="button"
                  tabIndex={-1}
                  onClick={() => select(i)}
                  className={cn(
                    "flex h-8 items-center gap-2 rounded-md px-2 text-left text-[12.5px] font-medium transition-colors",
                    i === active ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <ModuleIcon module={t.id} size={16} variant="soft" />
                  {MODULES[t.id].name}
                </button>
              ))}
              <div className="mt-auto flex items-center gap-2 px-2 text-[12.5px] font-medium text-muted-foreground">
                <Avatar name="Ana Ruiz" size={20} />
                Ana Ruiz
              </div>
            </aside>
            <div className="relative min-w-0 flex-1 overflow-hidden p-5">
              <div key={active} className="h-full animate-pop">
                {tab.scene()}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-[#efefee] px-4 pb-16">
        <p key={active} className="mx-auto max-w-[62rem] animate-fade-in pt-6 text-center text-[15px] text-muted-foreground">
          {tab.caption}
        </p>
      </div>
    </>
  );
}
