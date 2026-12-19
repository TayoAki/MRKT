"use client";

import Link from "next/link";
import { useId, useState, type CSSProperties } from "react";
import { Check } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";
import { ArrowNudge, Button } from "@/components/ui/Button";
import { formatNumber } from "@/lib/format";
import { CONTAINER, MonoLabel, SECTION_H2 } from "./SectionLabel";

// Placeholder pricing — replace before launch
const PLANS = [
  { name: "Starter", contacts: 1_000, monthly: 19, tick: "1K", height: 28 },
  { name: "Growth", contacts: 5_000, monthly: 49, tick: "5K", height: 35 },
  { name: "Scale", contacts: 10_000, monthly: 79, tick: "10K", height: 44.7 },
  { name: "Pro", contacts: 25_000, monthly: 149, tick: "25K", height: 56.2 },
  { name: "Business", contacts: 50_000, monthly: 249, tick: "50K", height: 79.5 },
  { name: "Enterprise", contacts: 100_000, monthly: 449, tick: "100K", height: 100 },
];

const INCLUDED = [
  "CRM and pipeline",
  "Campaigns",
  "Automations",
  "Website and blog",
  "Analytics",
  "Keyword research",
  "Rank tracking",
  "Site audits",
  "Social scheduling",
  "AI agents and API",
  "Unlimited seats",
  "Chat support",
];

const BAR_W = 13.33;

/** SITE_SPEC 6.12 — MailCheap volume-slider pricing card. */
export function Pricing() {
  const [index, setIndex] = useState(1);
  const [yearly, setYearly] = useState(false);
  const sliderId = useId();
  const plan = PLANS[index];
  const priceOf = (monthly: number) => (yearly ? Math.round((monthly * 10) / 12) : monthly);
  const price = priceOf(plan.monthly);
  const rate = ((price / plan.contacts) * 1000).toFixed(2);

  return (
    <section id="pricing" className="scroll-mt-14 py-20 sm:py-28">
      <div className={CONTAINER}>
        <div className="mx-auto max-w-2xl text-center">
          <MonoLabel>Pricing</MonoLabel>
          <h2 className={`mt-4 ${SECTION_H2}`}>Every module, on every plan.</h2>
          <p className="mt-5 text-[17px] leading-8 text-muted-foreground">
            Plans grow with the contacts you market to, not the seats on your team. Self-hosting is free.
          </p>
        </div>

        <div className="mx-auto mt-12 grid max-w-5xl overflow-hidden rounded-3xl bg-card shadow-pricing lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
          <div className="p-6 sm:p-9">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label htmlFor={sliderId} className="text-sm font-medium text-muted-foreground">
                Contacts
              </label>
              <div role="radiogroup" aria-label="Billing period" className="flex rounded-xl bg-muted/70 p-1">
                {[
                  { v: false, label: "Monthly" },
                  { v: true, label: "Yearly" },
                ].map((o) => (
                  <button
                    key={o.label}
                    type="button"
                    role="radio"
                    aria-checked={yearly === o.v}
                    onClick={() => setYearly(o.v)}
                    className={cn(
                      "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm transition-[color,background-color,box-shadow] duration-150",
                      yearly === o.v ? "bg-background text-foreground shadow-border" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {o.label}
                    {o.v && <span className="text-xs text-[#009767]">2 months free</span>}
                  </button>
                ))}
              </div>
            </div>

            <p className="mt-6 font-display text-6xl leading-none font-[440] tracking-[-0.03em] tabular-nums sm:text-7xl">
              {formatNumber(plan.contacts)}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Up to <b className="font-semibold text-foreground tabular-nums">{formatNumber(plan.contacts * 10)}</b> emails a
              month
            </p>

            <div className="relative mt-8 h-32 sm:h-36">
              {PLANS.map((p, i) => (
                <button
                  key={p.name}
                  type="button"
                  aria-label={`${p.name}: ${formatNumber(p.contacts)} contacts, $${priceOf(p.monthly)} a month`}
                  onClick={() => setIndex(i)}
                  className={cn(
                    "absolute bottom-0 rounded-t-xl pt-2 text-center text-[10px] font-semibold tabular-nums transition-colors duration-150 sm:text-xs",
                    i === index
                      ? "bg-foreground text-background"
                      : "bg-foreground/[0.07] text-muted-foreground hover:bg-foreground/[0.12]",
                  )}
                  style={{ width: `${BAR_W}%`, left: `${(i * (100 - BAR_W)) / 5}%`, height: `${p.height}%` }}
                >
                  ${priceOf(p.monthly)}
                </button>
              ))}
            </div>

            <input
              id={sliderId}
              type="range"
              min={0}
              max={PLANS.length - 1}
              step={1}
              value={index}
              onChange={(e) => setIndex(Number(e.target.value))}
              aria-valuetext={`${formatNumber(plan.contacts)} contacts`}
              className="slider-plans mt-4 w-full"
              style={{ "--ratio": index / (PLANS.length - 1) } as CSSProperties}
            />
            <div className="mt-3 flex justify-between text-xs font-medium text-muted-foreground">
              {PLANS.map((p, i) => (
                <button
                  key={p.tick}
                  type="button"
                  onClick={() => setIndex(i)}
                  className={cn("w-[13.33%] text-center tabular-nums transition-colors", i === index && "text-foreground")}
                >
                  {p.tick}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-border/70 bg-muted/40 p-6 sm:p-9 lg:border-t-0 lg:border-l">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium">{plan.name}</span>
              <span className="rounded-full bg-foreground/[0.06] px-2.5 py-0.5 text-xs text-muted-foreground tabular-nums">
                ${rate} per 1,000 contacts
              </span>
            </div>
            <p className="mt-4 flex items-baseline gap-1">
              <span className="text-5xl font-semibold tracking-tight tabular-nums">${price}</span>
              <span className="text-muted-foreground">/month</span>
            </p>
            <p className="text-sm text-muted-foreground">{yearly ? "Billed yearly" : "Billed monthly"}</p>
            <hr className="my-6 border-border/70" />
            <p className="text-sm font-medium">Every plan includes</p>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[13px]">
              {INCLUDED.map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <Check size={14} className="shrink-0 text-muted-foreground" />
                  {item}
                </li>
              ))}
            </ul>
            <Button href="/app" size="lg" className="mt-8 w-full">
              Start free trial
              <ArrowNudge />
            </Button>
            <p className="mt-4 text-xs text-muted-foreground">
              Self-hosting is free forever.{" "}
              <Link href="#open-source" className="font-semibold text-foreground underline underline-offset-4">
                Read the guide
              </Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
