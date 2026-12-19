"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

export type SettingsNavItem = { id: string; label: string };

/** Sticky in-page section nav; highlights the section in view (scroll root is the app canvas). */
export function SettingsNav({ items }: { items: SettingsNavItem[] }) {
  const [active, setActive] = useState(items[0]?.id);

  useEffect(() => {
    const root = document.getElementById("app-scroll");
    const els = items.map((i) => document.getElementById(i.id)).filter((el): el is HTMLElement => !!el);
    if (!els.length) return;
    const onScroll = () => {
      const top = (root?.getBoundingClientRect().top ?? 0) + 96;
      let current = els[0].id;
      for (const el of els) if (el.getBoundingClientRect().top <= top) current = el.id;
      // At the bottom of the page, the last section wins.
      if (root && root.scrollTop + root.clientHeight >= root.scrollHeight - 4) current = els[els.length - 1].id;
      setActive(current);
    };
    onScroll();
    (root ?? window).addEventListener("scroll", onScroll, { passive: true });
    return () => (root ?? window).removeEventListener("scroll", onScroll);
  }, [items]);

  return (
    <nav aria-label="Settings sections" className="sticky top-6 grid gap-0.5">
      {items.map((item) => (
        <a
          key={item.id}
          href={`#${item.id}`}
          onClick={(e) => {
            e.preventDefault();
            document.getElementById(item.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
            history.replaceState(null, "", `#${item.id}`);
            setActive(item.id);
          }}
          className={cn(
            "flex h-8 items-center rounded-[9px] px-2.5 text-[13px] transition-colors",
            active === item.id ? "bg-[var(--o-nav-on)] font-semibold text-[var(--o-ink)]" : "font-medium text-[var(--o-ink-2)] hover:bg-[var(--o-hover)]",
          )}
        >
          {item.label}
        </a>
      ))}
    </nav>
  );
}
