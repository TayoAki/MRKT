"use client";

import { CheckCircle, CircleNotch } from "@phosphor-icons/react";
import { useId, useState, type FormEvent } from "react";
import { cn } from "@/lib/cn";

type Mrkt = { track?: (name: string, props?: Record<string, unknown>) => void };

const ERRORS: Record<string, string> = {
  invalid: "Enter a valid email address.",
  rate: "Too many signups from this network. Try again in a few minutes.",
  server: "Something went wrong. Try again.",
};

/**
 * Newsletter signup. Works as a plain form post (redirects back with ?subscribed=1); with
 * JavaScript it posts JSON, shows the thank-you state in place and fires `mrkt.track("signup")`.
 */
export function SignupForm({
  path,
  initialDone,
  initialError,
  tone = "light",
  className,
}: {
  path: string;
  initialDone?: boolean;
  initialError?: string | null;
  tone?: "light" | "tint";
  className?: string;
}) {
  const [done, setDone] = useState(Boolean(initialDone));
  const [error, setError] = useState<string | null>(initialError ? (ERRORS[initialError] ?? ERRORS.server) : null);
  const [pending, setPending] = useState(false);
  const inputId = useId();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    let visitorId: string | undefined;
    try {
      visitorId = window.localStorage.getItem("mrkt_vid") ?? undefined;
    } catch {}
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: String(data.get("email") ?? ""),
          name: String(data.get("name") ?? "") || undefined,
          website: String(data.get("website") ?? "") || undefined,
          path,
          visitorId,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !body.ok) {
        setError(body.error ?? ERRORS.server);
        return;
      }
      setDone(true);
      const mrkt = (window as unknown as { mrkt?: Mrkt }).mrkt;
      if (mrkt && typeof mrkt.track === "function") mrkt.track("signup", { path });
    } catch {
      setError(ERRORS.server);
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return (
      <div role="status" className={cn("flex items-center justify-center gap-2.5 text-[15px] font-medium", className)}>
        <CheckCircle size={22} weight="fill" className="shrink-0 text-[#009767]" />
        You’re subscribed. New posts will land in your inbox.
      </div>
    );
  }

  return (
    <form action="/api/subscribe" method="post" onSubmit={onSubmit} className={cn("w-full", className)}>
      <input type="hidden" name="path" value={path} />
      {/* Honeypot for bots; hidden from people and assistive tech. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div
        className={cn(
          "mx-auto flex max-w-md items-center gap-1 rounded-xl p-1 shadow-border focus-within:ring-3 focus-within:ring-ring/50",
          tone === "tint" ? "bg-background" : "bg-card",
        )}
      >
        <label htmlFor={inputId} className="sr-only">
          Email address
        </label>
        <input
          id={inputId}
          type="email"
          name="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          className="h-10 min-w-0 flex-1 bg-transparent px-3 text-[15px] outline-none placeholder:text-muted-foreground/70"
        />
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-[background-color,scale] duration-150 hover:bg-primary/80 active:scale-[0.96] disabled:opacity-70"
        >
          {pending && <CircleNotch size={14} className="animate-spin" />}
          Subscribe
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-center text-[13px] text-[#e40014]">
          {error}
        </p>
      )}
    </form>
  );
}
