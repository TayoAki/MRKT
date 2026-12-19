"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Check, Copy } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";
import { buttonClasses } from "@/components/ui/Button";

async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Clipboard can be blocked (insecure origin, permissions); fall back to a hidden textarea.
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } catch {
      /* nothing else to try */
    }
    ta.remove();
  }
}

/** SITE_SPEC 6.9 — primary "Copy setup prompt" button with a bottom-center toast for 1.6s. */
export function CopySetupButton({ text, children }: { text: string; children: ReactNode }) {
  const [toast, setToast] = useState(0);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(0), 1600);
    return () => window.clearTimeout(t);
  }, [toast]);
  return (
    <>
      <button
        type="button"
        onClick={async () => {
          await copyText(text);
          setToast((n) => n + 1);
        }}
        className={buttonClasses("primary", "lg")}
      >
        <Copy />
        {children}
      </button>
      {toast > 0 && (
        <div
          key={toast}
          role="status"
          className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 animate-pop rounded-[10px] bg-foreground px-[18px] py-3 text-sm font-medium text-background shadow-lg"
        >
          Copied
        </div>
      )}
    </>
  );
}

/** Small icon button that copies a command and flips to a check for 1.6s. */
export function CopyIconButton({ text, label, className }: { text: string; label: string; className?: string }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const t = window.setTimeout(() => setDone(false), 1600);
    return () => window.clearTimeout(t);
  }, [done]);
  return (
    <button
      type="button"
      aria-label={done ? "Copied" : label}
      onClick={async () => {
        await copyText(text);
        setDone(true);
      }}
      className={cn(
        "grid size-7 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white active:scale-[0.96]",
        className,
      )}
    >
      {done ? <Check size={14} weight="bold" className="text-signal" /> : <Copy size={14} />}
    </button>
  );
}
