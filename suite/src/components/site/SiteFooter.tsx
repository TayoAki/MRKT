import Link from "next/link";
import { GithubLogo } from "@phosphor-icons/react/dist/ssr";
import { Logo } from "@/components/ui/parts";
import { MODULES, MODULE_ORDER } from "@/lib/modules";
import { CONTAINER } from "./SectionLabel";

const COLUMNS: Array<{ head: string; links: Array<{ label: string; href: string }> }> = [
  { head: "Product", links: MODULE_ORDER.map((id) => ({ label: MODULES[id].name, href: MODULES[id].href })) },
  {
    head: "Resources",
    links: [
      { label: "Docs", href: "#faq" },
      { label: "API", href: "#agents" },
      { label: "MCP server", href: "#agents" },
      { label: "Self-hosting", href: "#open-source" },
      { label: "Changelog", href: "#" },
    ],
  },
  {
    head: "Company",
    links: [
      { label: "About", href: "#modules" },
      { label: "Open source", href: "#open-source" },
      { label: "Pricing", href: "#pricing" },
      { label: "Contact", href: "#" },
    ],
  },
  {
    head: "Legal",
    links: [
      { label: "Terms", href: "#" },
      { label: "Privacy", href: "#" },
      { label: "Licenses", href: "#open-source" },
    ],
  },
];

/** SITE_SPEC 6.14 — MailCheap columns on night, ending in a Postiz-style giant wordmark. */
export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-night-2 text-white">
      <div className={`${CONTAINER} border-t border-white/10 pt-12 pb-8`}>
        <div className="grid gap-10 md:grid-cols-[minmax(0,1fr)_auto]">
          <div className="flex flex-col items-start gap-4">
            <Logo light />
            <p className="max-w-xs text-sm text-white/60">The open-source marketing suite.</p>
            <Link
              href="#open-source"
              className="inline-flex h-8 items-center gap-2 rounded-full bg-white/[0.06] pr-3 pl-1 text-sm ring-1 ring-white/10 transition-colors hover:bg-white/10"
            >
              <span className="grid size-6 place-items-center rounded-full bg-white text-black">
                <GithubLogo size={14} weight="fill" />
              </span>
              Star on GitHub
            </Link>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-12 gap-y-8 sm:grid-cols-4">
            {COLUMNS.map((col) => (
              <div key={col.head}>
                <p className="font-mono text-[11px] tracking-wider text-white/50 uppercase">{col.head}</p>
                <ul className="mt-3 flex flex-col gap-2">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <Link href={l.href} className="text-sm text-white/75 transition-colors hover:text-white">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-white/50">
          <span>© 2026 MRKT</span>
          <span>Inspired by six open-source projects</span>
        </div>
      </div>
      <div
        aria-hidden
        className="pointer-events-none mt-6 -mb-[4vw] pt-[3vw] text-center font-display text-[29vw] leading-[0.75] font-[520] tracking-[-0.05em] text-white/[0.06] select-none"
      >
        MRKT
      </div>
    </footer>
  );
}
