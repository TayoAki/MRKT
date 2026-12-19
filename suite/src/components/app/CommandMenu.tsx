"use client";

import {
  ArrowRight,
  CalendarPlus,
  MagnifyingGlass,
  NotePencil,
  PaperPlaneTilt,
  UserPlus,
  type Icon,
} from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { PEOPLE, companyById, fullName } from "@/lib/mock/crm";
import { Avatar, Kbd } from "@/components/ui/parts";
import { NAV_ITEMS } from "./nav";
import { NavIcon } from "./NavIcon";

type MenuCtx = { open: (group?: "create") => void; close: () => void; isOpen: boolean };
const Ctx = createContext<MenuCtx>({ open: () => {}, close: () => {}, isOpen: false });
export const useCommandMenu = () => useContext(Ctx);

type Command = {
  id: string;
  group: "Navigate" | "Create" | "Recent records";
  label: string;
  hint?: ReactNode;
  icon: ReactNode;
  href: string;
};

function isTyping(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
}

function IconSquare({ children }: { children: ReactNode }) {
  return <span className="grid size-6 shrink-0 place-items-center rounded-md bg-[#f1f1f1] text-[#666] [&_svg]:size-4">{children}</span>;
}

const CREATE: Array<{ label: string; href: string; icon: Icon }> = [
  { label: "New contact", href: "/app/crm?new=1", icon: UserPlus },
  { label: "New campaign", href: "/app/email/compose", icon: PaperPlaneTilt },
  { label: "New post", href: "/app/site/editor", icon: NotePencil },
  { label: "Schedule a social post", href: "/app/social?compose=1", icon: CalendarPlus },
];

/**
 * Twenty-style ⌘K side panel (SITE_SPEC 7.0). Also handles global "G then letter"
 * go-to shortcuts.
 */
export function CommandMenuProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const commands = useMemo<Command[]>(() => {
    const nav: Command[] = NAV_ITEMS.map((item) => ({
      id: `nav-${item.href}`,
      group: "Navigate",
      label: item.module === "home" ? "Go to Home" : `Go to ${item.label === "Overview" ? "Analytics" : item.label}`,
      hint: item.keys ? (
        <>
          <Kbd>{item.keys[0]}</Kbd>
          <Kbd>{item.keys[1]}</Kbd>
        </>
      ) : undefined,
      icon: (
        <IconSquare>
          <NavIcon item={item} weight="regular" />
        </IconSquare>
      ),
      href: item.href,
    }));
    const create: Command[] = CREATE.map((c) => ({
      id: `create-${c.href}`,
      group: "Create",
      label: c.label,
      icon: (
        <IconSquare>
          <c.icon />
        </IconSquare>
      ),
      href: c.href,
    }));
    const recent: Command[] = PEOPLE.slice(0, 5).map((p) => ({
      id: `person-${p.id}`,
      group: "Recent records",
      label: `${fullName(p)} · ${companyById(p.companyId).name}`,
      icon: <Avatar name={fullName(p)} size={24} square />,
      href: `/app/crm?person=${p.id}`,
    }));
    return [...nav, ...create, ...recent];
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((c) => c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q));
  }, [commands, query]);

  const open = useCallback((group?: "create") => {
    setIsOpen(true);
    setQuery(group === "create" ? "new" : "");
    setIndex(0);
  }, []);
  const close = useCallback(() => setIsOpen(false), []);

  const run = useCallback(
    (c: Command | undefined) => {
      if (!c) return;
      setIsOpen(false);
      router.push(c.href);
    },
    [router],
  );

  // Global shortcuts: ⌘K / Ctrl+K toggles; G then letter navigates.
  useEffect(() => {
    let pendingG = 0;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsOpen((v) => !v);
        setQuery("");
        setIndex(0);
        return;
      }
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toUpperCase();
      if (key === "G") {
        pendingG = e.timeStamp;
        return;
      }
      if (pendingG && e.timeStamp - pendingG < 800) {
        const item = NAV_ITEMS.find((i) => i.keys?.[1] === key);
        pendingG = 0;
        if (item) {
          e.preventDefault();
          router.push(item.href);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  useEffect(() => {
    if (isOpen) requestAnimationFrame(() => inputRef.current?.focus());
  }, [isOpen]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${index}"]`)?.scrollIntoView({ block: "nearest" });
  }, [index]);

  const groups = ["Navigate", "Create", "Recent records"] as const;
  let flatIndex = -1;

  return (
    <Ctx.Provider value={{ open, close, isOpen }}>
      {children}
      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40 animate-fade-in bg-[var(--o-scrim)] backdrop-blur-[6px] backdrop-saturate-[1.2]"
            onClick={close}
            aria-hidden
          />
          <div
            role="dialog"
            aria-label="Command menu"
            className="fixed inset-y-2 right-2 z-50 flex w-[400px] max-w-[calc(100vw-16px)] animate-slide-in-right flex-col overflow-hidden rounded-[14px] bg-white shadow-[var(--sh-side)]"
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                close();
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                setIndex((i) => Math.min(i + 1, filtered.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setIndex((i) => Math.max(i - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                run(filtered[index]);
              }
            }}
          >
            <div className="flex h-12 shrink-0 items-center gap-2 border-b border-[#ebebeb] bg-[#fcfcfc] px-3">
              <MagnifyingGlass size={16} className="text-[#999]" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setIndex(0);
                }}
                placeholder="Type anything…"
                className="min-w-0 flex-1 bg-transparent text-[13px] text-[#333] outline-none placeholder:text-[#b3b3b3]"
              />
              <Kbd>Esc</Kbd>
            </div>
            <div ref={listRef} className="flex-1 overflow-y-auto p-2">
              {filtered.length === 0 && <p className="px-2 py-6 text-center text-[13px] text-[#999]">No results for “{query}”</p>}
              {groups.map((g) => {
                const items = filtered.filter((c) => c.group === g);
                if (!items.length) return null;
                return (
                  <div key={g} className="mb-1">
                    <div className="px-2 pt-2 pb-1 text-[11px] font-semibold text-[#b3b3b3]">{g}</div>
                    <div className="flex flex-col gap-0.5">
                      {items.map((c) => {
                        flatIndex += 1;
                        const i = flatIndex;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            data-index={i}
                            onMouseMove={() => setIndex(i)}
                            onClick={() => run(c)}
                            className={cn(
                              "flex h-8 items-center gap-2 rounded-lg px-2 text-left text-[13px] text-[#333]",
                              index === i && "bg-black/[0.04]",
                            )}
                          >
                            {c.icon}
                            <span className="truncate">{c.label}</span>
                            <span className="ml-auto flex shrink-0 gap-1">
                              {c.hint ?? (index === i ? <ArrowRight size={14} className="text-[#999]" /> : null)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex h-9 shrink-0 items-center gap-3 border-t border-[#ebebeb] bg-[#fcfcfc] px-3 text-[11px] text-[#999]">
              <span className="flex items-center gap-1">
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd> to move
              </span>
              <span className="flex items-center gap-1">
                <Kbd>↵</Kbd> to open
              </span>
              <span className="ml-auto flex items-center gap-1">
                <Kbd>G</Kbd> then a letter to jump
              </span>
            </div>
          </div>
        </>
      )}
    </Ctx.Provider>
  );
}
