"use client";

import { Info, X } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useWorkspace } from "./AppShell";

const DISMISS_KEY = "mrkt:demo-banner-dismissed";

/**
 * Slim notice at the top of the app canvas while the workspace still holds the seeded demo
 * content (`workspace.demoData`). Hidden on Settings (which has the removal card) and, once
 * dismissed, for the rest of the browser session.
 */
export function DemoBanner() {
  const { workspace } = useWorkspace();
  const pathname = usePathname();
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      // Read after mount so server and client render the same markup.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (sessionStorage.getItem(DISMISS_KEY) === "1") setDismissed(true);
    } catch {
      /* storage unavailable */
    }
  }, []);

  if (!workspace.demoData || dismissed || pathname === "/app/settings") return null;

  return (
    <div
      role="status"
      className="flex min-h-9 shrink-0 items-center gap-2 bg-[var(--o-accent-tint)] px-4 py-1.5 text-[13px] text-[var(--o-ink-2)] shadow-[inset_0_-1px_0_var(--o-line)] md:px-6"
    >
      <Info size={16} weight="fill" className="shrink-0 text-[var(--o-accent)]" />
      <p className="min-w-0 flex-1">
        You&apos;re exploring demo data. Remove it in{" "}
        <Link href="/app/settings#demo-data" className="font-medium text-[var(--o-accent)] hover:underline">
          Settings
        </Link>{" "}
        when you&apos;re ready.
      </p>
      <button
        type="button"
        aria-label="Hide this notice"
        onClick={() => {
          setDismissed(true);
          try {
            sessionStorage.setItem(DISMISS_KEY, "1");
          } catch {
            /* storage unavailable */
          }
        }}
        className="grid size-6 shrink-0 place-items-center rounded-[6px] text-[var(--o-ink-3)] transition-colors hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]"
      >
        <X size={14} />
      </button>
    </div>
  );
}
