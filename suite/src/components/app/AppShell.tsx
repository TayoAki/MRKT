"use client";

import { CaretUpDown, Gear, List, MagnifyingGlass, Question, X } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Avatar, Kbd, LogoMark } from "@/components/ui/parts";
import { CommandMenuProvider, useCommandMenu } from "./CommandMenu";
import { NavIcon } from "./NavIcon";
import { NAV, activeHref } from "./nav";
import { ToastProvider } from "./Toast";

/**
 * App shell (SITE_SPEC 7.0): OpenSEO "Optic" layout — a cool ground, a transparent 240px
 * sidebar and an inset canvas — with Twenty's ⌘K side panel.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <CommandMenuProvider>
        <ShellFrame>{children}</ShellFrame>
      </CommandMenuProvider>
    </ToastProvider>
  );
}

function ShellFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);
  const { open } = useCommandMenu();

  // Close the mobile drawer on navigation.
  useEffect(() => {
    setDrawer(false);
  }, [pathname]);

  return (
    <div className="flex h-dvh overflow-hidden bg-[var(--o-ground)] text-[13px] leading-5 text-[var(--o-ink)]">
      <aside className="hidden w-60 shrink-0 flex-col px-2 pt-3 pb-3 md:flex">
        <SidebarContent pathname={pathname} onSearch={() => open()} />
      </aside>

      {drawer && (
        <>
          <div className="fixed inset-0 z-40 bg-[var(--o-scrim)] backdrop-blur-[6px] md:hidden" onClick={() => setDrawer(false)} aria-hidden />
          <aside className="fixed inset-y-0 left-0 z-50 flex w-72 animate-pop flex-col bg-[var(--o-float-face)] p-2 shadow-[var(--sh-o-menu)] backdrop-blur-[24px] md:hidden">
            <button
              type="button"
              onClick={() => setDrawer(false)}
              className="absolute top-3 right-3 grid size-8 place-items-center rounded-[9px] hover:bg-[var(--o-hover)]"
              aria-label="Close menu"
            >
              <X size={16} />
            </button>
            <SidebarContent pathname={pathname} onSearch={() => open()} />
          </aside>
        </>
      )}

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[var(--o-canvas)] md:my-2 md:mr-2 md:rounded-[14px] md:shadow-[var(--sh-o-canvas)]">
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-[var(--o-line)] bg-white px-3 md:hidden">
          <button
            type="button"
            onClick={() => setDrawer(true)}
            className="grid size-8 place-items-center rounded-[9px] hover:bg-[var(--o-hover)]"
            aria-label="Open menu"
          >
            <List size={18} />
          </button>
          <LogoMark size={20} />
          <span className="text-[15px] font-semibold tracking-tight">MRKT</span>
          <button
            type="button"
            onClick={() => open()}
            className="ml-auto grid size-8 place-items-center rounded-[9px] hover:bg-[var(--o-hover)]"
            aria-label="Search"
          >
            <MagnifyingGlass size={18} />
          </button>
        </div>
        <div id="app-scroll" className="min-h-0 flex-1 overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  );
}

function SidebarContent({ pathname, onSearch }: { pathname: string; onSearch: () => void }) {
  const active = activeHref(pathname);
  return (
    <>
      <Link href="/" className="flex h-8 items-center gap-2 px-2" title="MRKT home">
        <LogoMark size={20} />
        <span className="text-[15px] font-semibold tracking-tight">MRKT</span>
      </Link>

      <button
        type="button"
        className="mt-2 flex min-h-12 items-center gap-2.5 rounded-[9px] bg-[var(--o-switcher-face)] px-2 py-1.5 text-left shadow-[var(--sh-o-switcher)] transition-colors hover:bg-white/[0.66]"
      >
        <span className="grid size-6 shrink-0 place-items-center rounded-[6px] bg-[#1b232c] text-[11px] font-semibold text-white uppercase">NS</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold">Northwind Studio</span>
          <span className="block truncate text-xs text-[var(--o-ink-3)]">northwind.studio</span>
        </span>
        <CaretUpDown size={14} className="shrink-0 text-[var(--o-ink-3)]" />
      </button>

      <button
        type="button"
        onClick={onSearch}
        className="mt-2 flex h-8 w-full items-center gap-2 rounded-[9px] bg-[var(--o-switcher-face)] px-2.5 text-[var(--o-ink-3)] shadow-[var(--sh-o-switcher)] transition-colors hover:bg-white/[0.66]"
      >
        <MagnifyingGlass size={14} />
        Search
        <span className="ml-auto flex gap-0.5">
          <Kbd>⌘</Kbd>
          <Kbd>K</Kbd>
        </span>
      </button>

      <nav className="no-scrollbar mt-3 min-h-0 flex-1 space-y-2.5 overflow-y-auto">
        {NAV.map((group, gi) => (
          <div key={gi}>
            {group.label && <div className="flex h-7 items-center px-2 text-xs font-medium text-[var(--o-ink-3)]">{group.label}</div>}
            {group.items.map((item) => {
              const isActive = active === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex h-8 items-center gap-2 rounded-[9px] px-2 text-[13px] transition-colors",
                    isActive
                      ? "bg-[var(--o-nav-on)] font-semibold text-[var(--o-ink)]"
                      : "font-medium text-[var(--o-ink-2)] hover:bg-[var(--o-hover)]",
                  )}
                >
                  <NavIcon item={item} weight={isActive ? "fill" : "duotone"} />
                  <span className="truncate">{item.label}</span>
                  {item.count && <span className="ml-auto text-xs font-normal text-[var(--o-ink-3)] tabular-nums">{item.count}</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="mt-2 flex h-11 items-center gap-2 px-2 pt-2 shadow-[inset_0_1px_0_var(--o-line)]">
        <Avatar name="Ana Ruiz" size={24} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium">Ana Ruiz</span>
          <span className="block truncate text-[11px] leading-3 text-[var(--o-ink-3)]">Owner</span>
        </span>
        <a href="#" title="Help & docs" className="grid size-7 place-items-center rounded-[8px] text-[var(--o-ink-3)] hover:bg-[var(--o-hover)]">
          <Question size={16} />
        </a>
        <a href="#" title="Settings" className="grid size-7 place-items-center rounded-[8px] text-[var(--o-ink-3)] hover:bg-[var(--o-hover)]">
          <Gear size={16} />
        </a>
      </div>
    </>
  );
}
