"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CaretDown, List, X } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Logo } from "@/components/ui/parts";
import { ModuleIcon } from "@/components/ui/ModuleIcon";
import { MODULES, MODULE_ORDER, type ModuleId } from "@/lib/modules";

const GROUPS: Array<{ label: string; items: ModuleId[] }> = [
  { label: "Win customers", items: ["crm", "email"] },
  { label: "Get found", items: ["site", "seo"] },
  { label: "Measure and grow", items: ["analytics", "social"] },
];

const LINKS = [
  { label: "Workflows", href: "#workflows" },
  { label: "Open source", href: "#open-source" },
  { label: "Pricing", href: "#pricing" },
  { label: "Docs", href: "#faq" },
];

const MENU_SHADOW = "shadow-[0_0_0_1px_rgb(0_0_0/.06),0_16px_40px_-12px_rgb(0_0_0/.3)]";

/** SITE_SPEC 6.0 — MailCheap header with an OpenSEO-style mega menu. */
export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const productRef = useRef<HTMLDivElement>(null);
  const mobileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen && !mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setMobileOpen(false);
      }
    };
    const onPointer = (e: PointerEvent) => {
      const t = e.target as Node;
      if (menuOpen && productRef.current && !productRef.current.contains(t)) setMenuOpen(false);
      if (mobileOpen && mobileRef.current && !mobileRef.current.contains(t)) setMobileOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [menuOpen, mobileOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-site/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[72rem] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="MRKT home" className="rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <Logo />
        </Link>

        <div className="flex items-center gap-1">
          <nav aria-label="Main" className="hidden gap-1 md:flex">
            <div
              ref={productRef}
              className="relative"
              onMouseEnter={() => setMenuOpen(true)}
              onMouseLeave={() => setMenuOpen(false)}
              onFocus={() => setMenuOpen(true)}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setMenuOpen(false);
              }}
            >
              <button
                type="button"
                aria-expanded={menuOpen}
                aria-controls="product-menu"
                onClick={() => setMenuOpen((o) => !o)}
                className={cn(buttonClasses("ghost", "sm"), "aria-expanded:bg-muted aria-expanded:text-foreground")}
              >
                Product
                <CaretDown
                  weight="bold"
                  className={cn("size-3! transition-transform duration-150", menuOpen && "rotate-180")}
                />
              </button>
              <div
                className={cn(
                  "absolute top-full left-1/2 -translate-x-[30%] pt-2 transition-[opacity,translate,visibility] duration-200 ease-out",
                  menuOpen ? "visible opacity-100" : "invisible -translate-y-1 opacity-0",
                )}
              >
                <div id="product-menu" className={cn("mt-2 w-[560px] rounded-2xl bg-card p-5", MENU_SHADOW)}>
                  <div className="grid grid-cols-2 gap-x-8 gap-y-5">
                    {GROUPS.map((g) => (
                      <div key={g.label}>
                        <p className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">{g.label}</p>
                        <ul className="mt-2 flex flex-col gap-1">
                          {g.items.map((id) => {
                            const m = MODULES[id];
                            return (
                              <li key={id}>
                                <Link
                                  href={m.href}
                                  onClick={() => setMenuOpen(false)}
                                  className="-mx-2 flex gap-3 rounded-lg px-2 py-1.5 outline-none hover:bg-muted focus-visible:bg-muted"
                                >
                                  <ModuleIcon module={id} size={28} className="mt-0.5" />
                                  <span>
                                    <span className="block text-sm font-semibold">{m.name}</span>
                                    <span className="block text-xs text-muted-foreground">{m.description}</span>
                                  </span>
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                  <Link
                    href="/app"
                    onClick={() => setMenuOpen(false)}
                    className="group mt-4 inline-flex h-8 items-center gap-1 rounded-full bg-muted px-3 text-xs font-medium transition-colors hover:bg-[#ebebeb]"
                  >
                    Open the app
                    <span aria-hidden className="transition-transform duration-150 group-hover:translate-x-0.5">
                      →
                    </span>
                  </Link>
                </div>
              </div>
            </div>
            {LINKS.map((l) => (
              <Button key={l.label} href={l.href} variant="ghost" size="sm">
                {l.label}
              </Button>
            ))}
          </nav>
          <div className="hidden md:block">
            <Button href="/app" variant="ghost" size="sm">
              Sign in
            </Button>
          </div>
          <Button href="/app" variant="primary" size="sm" className="ml-1.5">
            Get started
          </Button>

          <div ref={mobileRef} className="md:hidden">
            <button
              type="button"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((o) => !o)}
              className="grid size-8 place-items-center rounded-[8px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:scale-[0.96]"
            >
              {mobileOpen ? <X size={18} weight="bold" /> : <List size={18} weight="bold" />}
            </button>
            {mobileOpen && (
              <div className={cn("fixed inset-x-3 top-16 z-50 animate-pop rounded-2xl bg-card p-2", MENU_SHADOW)}>
                <ul className="grid grid-cols-2 gap-0.5 border-b border-border/70 pb-2">
                  {MODULE_ORDER.map((id) => (
                    <li key={id}>
                      <Link
                        href={MODULES[id].href}
                        onClick={() => setMobileOpen(false)}
                        className="flex h-11 items-center gap-2.5 rounded-lg px-3 text-[15px] font-medium hover:bg-muted"
                      >
                        <ModuleIcon module={id} size={20} />
                        {MODULES[id].name}
                      </Link>
                    </li>
                  ))}
                </ul>
                <ul className="pt-2">
                  {[...LINKS, { label: "Sign in", href: "/app" }].map((l) => (
                    <li key={l.label}>
                      <Link
                        href={l.href}
                        onClick={() => setMobileOpen(false)}
                        className="flex h-11 items-center rounded-lg px-3 text-[15px] font-medium hover:bg-muted"
                      >
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
