import type { Icon } from "@phosphor-icons/react";
import { Database, TerminalWindow, UsersThree } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";
import { CopyIconButton } from "./CopyButton";
import { SECTION_H2 } from "./SectionLabel";

const CARDS: Array<{ icon: Icon; title: string; copy: string }> = [
  {
    icon: TerminalWindow,
    title: "Self-host in one command",
    copy: "One Docker Compose file runs every module and the database. The hosted version runs the same code.",
  },
  {
    icon: Database,
    title: "Your data stays yours",
    copy: "Contacts, events and content live in your own SQLite or libSQL database. Export anything, any time.",
  },
  {
    icon: UsersThree,
    title: "No per-seat pricing",
    copy: "Invite the whole team. Pay for usage on the hosted plan, or nothing when you self-host.",
  },
];

// The one place other products are named: an honest credit to the projects MRKT learned from.
const CREDITS = [
  { name: "Twenty", role: "CRM", license: "AGPL-3.0" },
  { name: "MailCheap", role: "Email", license: "AGPL-3.0" },
  { name: "Ghost", role: "Publishing", license: "MIT" },
  { name: "Umami", role: "Analytics", license: "MIT" },
  { name: "OpenSEO", role: "SEO", license: "MIT" },
  { name: "Postiz", role: "Social", license: "AGPL-3.0" },
];

/** Borders for a 2 / 3 / 6 column strip, so wrapped rows get hairlines too. */
function cellBorders(i: number): string {
  return cn(
    i % 2 === 0 && "border-r",
    i >= 2 && "border-t",
    i % 3 !== 2 ? "sm:border-r" : "sm:border-r-0",
    i >= 3 ? "sm:border-t" : "sm:border-t-0",
    i !== 5 ? "lg:border-r" : "lg:border-r-0",
    "lg:border-t-0",
  );
}

function Plus({ className }: { className: string }) {
  return (
    <svg aria-hidden viewBox="0 0 15 15" className={cn("absolute size-[14px]", className)} fill="none">
      <path d="M1.5 7.5H13.5M7.5 13.5V1.5" stroke="#d1ff19" strokeWidth="1.25" strokeLinecap="round" />
    </svg>
  );
}

/** SITE_SPEC 6.11 — Umami dark principles panel + Twenty plus-corner credit strip. */
export function OpenSource() {
  return (
    <section id="open-source" className="scroll-mt-14 px-4 py-20 sm:py-28">
      <div className="mx-auto max-w-[72rem] rounded-[28px] bg-[#0a0a0a] px-[4%] pt-16 pb-12 text-center text-white sm:pt-20">
        <p className="font-mono text-[11px] tracking-[0.1em] text-signal uppercase">Open source</p>
        <h2 className={`mt-4 text-white ${SECTION_H2}`}>Own your marketing stack.</h2>
        <p className="mx-auto mt-5 max-w-xl text-lg text-[#d4d4d4]">
          MRKT is open source. Run it on your own server, keep the data in your own database and change anything you
          like.
        </p>

        <div className="mt-12 grid gap-4 text-left md:grid-cols-3">
          {CARDS.map(({ icon: Glyph, title, copy }) => (
            <div key={title} className="rounded-[28px] border border-[#262626] bg-[#171717] p-[30px]">
              <Glyph size={24} className="mb-[50px] text-[#05df72]" />
              <h3 className="text-[21px] font-medium tracking-[-0.02em]">{title}</h3>
              <p className="mt-2 text-[15px] leading-6 text-[#a3a3a3]">{copy}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 inline-flex items-center gap-3 rounded-full bg-white/[0.06] py-1 pr-1 pl-4 font-mono text-[13px] text-white/80 ring-1 ring-white/10">
          <span>
            <span className="text-white/40">$</span> docker compose up -d
          </span>
          <CopyIconButton text="docker compose up -d" label="Copy command" />
        </div>

        <div className="mt-14 text-left">
          <p className="font-mono text-[11px] tracking-wider text-white/50 uppercase">Inspired by great open source</p>
          <div className="relative mt-4 grid grid-cols-2 rounded border border-white/10 sm:grid-cols-3 lg:grid-cols-6">
            <Plus className="-top-[7.5px] -left-[7.5px]" />
            <Plus className="-top-[7.5px] -right-[7.5px]" />
            <Plus className="-bottom-[7.5px] -left-[7.5px]" />
            <Plus className="-right-[7.5px] -bottom-[7.5px]" />
            {CREDITS.map((c, i) => (
              <div key={c.name} className={cn("border-white/10 px-4 py-4", cellBorders(i))}>
                <p className="text-[15px] font-medium">{c.name}</p>
                <p className="text-[13px] text-white/50">{c.role}</p>
                <span className="mt-2 inline-flex rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10.5px] text-white/60">
                  {c.license}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[13px] text-white/50">
            MRKT is its own code base; its design learns from these projects. Thank you to their maintainers.
          </p>
        </div>
      </div>
    </section>
  );
}
