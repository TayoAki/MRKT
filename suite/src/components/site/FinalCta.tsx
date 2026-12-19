"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { Plus } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";
import { ArrowNudge, Button } from "@/components/ui/Button";
import { ModuleIcon } from "@/components/ui/ModuleIcon";
import { LogoMark } from "@/components/ui/parts";
import { MODULE_ORDER } from "@/lib/modules";
import { CONTAINER } from "./SectionLabel";

const FAQ = [
  {
    q: "Can I self-host MRKT?",
    a: "Yes. One Docker Compose file runs every module and its SQLite database. Point it at a hosted libSQL database instead if you prefer.",
  },
  {
    q: "Do I have to use all six modules?",
    a: "No. Turn modules on or off for each workspace. Contacts are shared, so a module you add later starts with your full history.",
  },
  {
    q: "How is MRKT priced?",
    a: "By the contacts you market to, not by seats. Every plan includes every module, and self-hosting is free.",
  },
  {
    q: "Can I bring my data from other tools?",
    a: "Yes. Import contacts and deals from CSV, subscribers from your newsletter tool and posts from RSS. Imported history shows up on each contact's timeline.",
  },
  {
    q: "Does analytics need a cookie banner?",
    a: "No. Page analytics don't use cookies and don't store personal data until a visitor identifies themselves, for example by signing up.",
  },
  {
    q: "Does it work with AI agents?",
    a: "Yes. Contacts, deals, campaigns, posts, social scheduling and analytics are available through the REST API and an MCP server, so an agent can draft, schedule and report for you.",
  },
];

/** SITE_SPEC 6.13 — MailCheap icon migration CTA + Twenty dark FAQ accordion (one open at a time). */
export function FinalCta() {
  const [open, setOpen] = useState<number | null>(0);
  const baseId = useId();

  return (
    <section id="faq" className="scroll-mt-14 bg-night-2 py-24 text-white sm:py-[120px]">
      <div className={CONTAINER}>
        <div className="text-center">
          <div className="flex items-center justify-center">
            <div className="flex -space-x-2">
              {MODULE_ORDER.map((id) => (
                <ModuleIcon
                  key={id}
                  module={id}
                  size={40}
                  className="ring-4 ring-night-2"
                  style={{ borderRadius: "0.6rem" }}
                />
              ))}
            </div>
            <span aria-hidden className="mx-3 h-px w-6 bg-white/20 sm:w-10" />
            <span className="grid size-14 place-items-center rounded-2xl bg-white shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_8px_24px_-8px_rgb(0_0_0/0.25)]">
              <LogoMark size={28} />
            </span>
          </div>
          <h2 className="mt-10 font-display text-[2.75rem] leading-[1] font-[430] tracking-[-0.03em] sm:text-6xl">
            Bring your stack.
            <br />
            Keep one login.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-white/60">
            Import contacts, subscribers and posts from the tools you use today. Every module is ready on day one.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button href="/app" variant="signal" size="lg" className="pr-4">
              Get started
              <ArrowNudge />
            </Button>
            {/* Outline-on-dark: own classes so they don't fight the paper outline variant. */}
            <Link
              href="#open-source"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-white/20 bg-transparent px-5 text-[15px] font-medium whitespace-nowrap text-white transition-[color,background-color,border-color,box-shadow,scale] duration-150 ease-out outline-none hover:bg-white/10 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.96]"
            >
              Self-host it
            </Link>
          </div>
        </div>

        <div className="mx-auto mt-20 md:w-2/3">
          {FAQ.map((item, i) => {
            const isOpen = open === i;
            const panelId = `${baseId}-a${i}`;
            const toggle = () => setOpen(isOpen ? null : i);
            return (
              <div
                key={item.q}
                className="group grid grid-cols-[14px_28px_1fr_36px] items-start gap-x-3 border-t border-white/20 py-6 last:border-b sm:grid-cols-[14px_44px_1fr_36px]"
              >
                <span
                  aria-hidden
                  className={cn(
                    "mt-3 h-[7px] w-[14px] rounded-[1px] border transition-colors duration-300",
                    isOpen ? "border-signal bg-signal" : "border-white/40",
                  )}
                />
                <span className="mt-1.5 font-mono text-[12px] text-white/40 tabular-nums">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={toggle}
                    className={cn(
                      "text-left text-[22px] leading-[1.25] transition-colors duration-300 outline-none group-hover:text-white focus-visible:text-white sm:text-[28px]",
                      isOpen ? "text-white" : "text-white/50",
                    )}
                  >
                    {item.q}
                  </button>
                </h3>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-hidden
                  onClick={toggle}
                  className="grid size-9 place-items-center rounded border border-white/30 transition-transform duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:scale-[1.08] active:scale-[0.96]"
                >
                  <Plus size={16} className={cn("transition-transform duration-200", isOpen && "rotate-45")} />
                </button>
                <div
                  id={panelId}
                  role="region"
                  aria-label={item.q}
                  className={cn(
                    "col-start-3 grid transition-[grid-template-rows] duration-[400ms] ease-[cubic-bezier(0.4,0,0.2,1)]",
                    isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                  )}
                >
                  <div className="overflow-hidden">
                    <p className="max-w-2xl pt-3 text-[16px] leading-7 text-white/60">{item.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
