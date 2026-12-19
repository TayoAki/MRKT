import Link from "next/link";
import { ArrowRight, Check } from "@phosphor-icons/react/dist/ssr";
import { OneRecordCard } from "./OneRecordCard";
import { SECTION_H2 } from "./SectionLabel";

const POINTS = [
  "Page views and sources from Analytics",
  "Opens and clicks from Email",
  "Rankings that brought them in from SEO",
  "Deals and notes from the CRM",
];

/** SITE_SPEC 6.7 — MailCheap dark box + Ghost lime eyebrow + Twenty timeline. */
export function OneRecord() {
  return (
    <section className="px-2 sm:px-4">
      <div className="mx-auto max-w-[calc(72rem+2rem)] overflow-hidden rounded-[2rem] bg-night text-white ring-1 ring-white/10 ring-inset">
        <div className="relative isolate grid gap-12 px-5 py-16 sm:px-10 sm:py-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:px-14">
          <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-96 bg-dots-night opacity-60" />
          <div>
            <p className="font-mono text-[11px] tracking-[0.1em] text-signal uppercase">One customer record</p>
            <h2 className={`mt-4 text-white ${SECTION_H2}`}>Every touchpoint lands on the same timeline.</h2>
            <p className="mt-5 text-[17px] leading-8 text-white/70">
              When someone reads a post, opens a campaign or clicks a social link, MRKT adds it to their record. Sales
              sees what marketing did, and marketing sees what closed.
            </p>
            <ul className="mt-8 space-y-3 text-[15px] text-white/80">
              {POINTS.map((p) => (
                <li key={p} className="flex items-center gap-3">
                  <Check size={16} weight="bold" className="shrink-0 text-signal" />
                  {p}
                </li>
              ))}
            </ul>
            <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
              <Link href="/app/crm" className="group inline-flex items-center gap-1.5 hover:underline underline-offset-4">
                Open a sample record
                <ArrowRight size={14} className="text-white/50 transition-transform duration-150 group-hover:translate-x-0.5" />
              </Link>
              <Link href="#faq" className="group inline-flex items-center gap-1.5 hover:underline underline-offset-4">
                How tracking works
                <ArrowRight size={14} className="text-white/50 transition-transform duration-150 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
          <div className="lg:pt-2">
            <OneRecordCard />
          </div>
        </div>
      </div>
    </section>
  );
}
