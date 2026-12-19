import Link from "next/link";
import type { CSSProperties } from "react";
import { ArrowRight, GithubLogo } from "@phosphor-icons/react/dist/ssr";
import { ArrowNudge, Button } from "@/components/ui/Button";
import { HeroDemo } from "./HeroDemo";
import { RotatingWord } from "./RotatingWord";

const stagger = (n: number) => ({ "--stagger": n }) as CSSProperties;

/** SITE_SPEC 6.1 — MailCheap hero + Postiz rotating slot + Ghost pill, with the 6.2 demo below. */
export function Hero() {
  return (
    <section className="relative isolate overflow-hidden">
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[44rem] bg-dots" />
      <div className="mx-auto max-w-[72rem] px-4 pt-12 pb-10 text-center sm:px-6 sm:pt-16 lg:px-8 lg:pt-20">
        <Link
          href="#open-source"
          className="inline-flex animate-enter rounded-full bg-foreground/[0.045] p-[3px] ring-1 ring-foreground/[0.06] outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="inline-flex h-8 items-center gap-2 rounded-full bg-card px-3.5 text-[13px] font-medium shadow-border">
            <span className="size-1.5 rounded-full bg-[#00bb7f]" />
            Open source · Self-host in one command
            <ArrowRight size={14} className="text-muted-foreground" />
          </span>
        </Link>

        <h1
          className="mt-6 animate-enter font-display text-[2.1rem] leading-[1.05] font-[520] tracking-[-0.035em] sm:text-5xl lg:text-[3.6rem] xl:text-[4rem]"
          style={stagger(1)}
        >
          <span className="sr-only">
            Run your CRM, newsletter, website, analytics, SEO and social calendar from one open-source suite.
          </span>
          <span aria-hidden>
            Run your <RotatingWord />
            <br className="hidden sm:block" /> from one <span className="whitespace-nowrap">open-source</span> suite.
          </span>
        </h1>

        <p
          className="mx-auto mt-6 max-w-md animate-enter text-lg leading-8 text-muted-foreground sm:max-w-2xl"
          style={stagger(2)}
        >
          MRKT puts contacts, email, publishing, analytics, SEO and social scheduling in one app with one customer
          record. Self-host it for free, or let us run it for you.
        </p>

        <div className="mt-8 flex animate-enter flex-wrap items-center justify-center gap-3" style={stagger(3)}>
          <Button href="/app" size="lg" className="pr-4">
            Get started
            <ArrowNudge />
          </Button>
          <Button href="#open-source" variant="outline" size="lg">
            <GithubLogo weight="fill" />
            Self-host it
          </Button>
        </div>
        <p className="mt-3 animate-enter text-[13px] text-muted-foreground" style={stagger(3)}>
          No credit card. Every module on every plan.
        </p>
      </div>

      <HeroDemo />
    </section>
  );
}
