"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Logo } from "@/components/ui/parts";
import type { AuthState } from "./actions";

type Field = { name: string; label: string; type?: string; autoComplete?: string; placeholder?: string; defaultKey?: keyof NonNullable<AuthState> };

/** Paper-surface auth card (MailCheap card + button styles). */
export function AuthForm({
  title,
  subtitle,
  fields,
  submitLabel,
  action,
  footer,
  next,
}: {
  title: string;
  subtitle: string;
  fields: Field[];
  submitLabel: string;
  action: (state: AuthState, formData: FormData) => Promise<AuthState>;
  footer?: React.ReactNode;
  next?: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <main className="relative isolate flex min-h-dvh flex-col items-center justify-center px-4 py-16">
      <div className="absolute inset-x-0 top-0 -z-10 h-[36rem] bg-dots" />
      <Link href="/" className="mb-8">
        <Logo />
      </Link>
      <div className="w-full max-w-sm animate-enter rounded-3xl bg-card p-7 shadow-float">
        <h1 className="font-display text-[2rem] leading-[1.05] font-[460] tracking-[-0.03em]">{title}</h1>
        <p className="mt-2 text-[15px] leading-6 text-muted-foreground">{subtitle}</p>
        <form action={formAction} className="mt-6 space-y-4">
          {next && <input type="hidden" name="next" value={next} />}
          {fields.map((f) => (
            <label key={f.name} className="block">
              <span className="text-sm font-medium">{f.label}</span>
              <input
                name={f.name}
                type={f.type ?? "text"}
                autoComplete={f.autoComplete}
                placeholder={f.placeholder}
                defaultValue={f.defaultKey ? (state?.[f.defaultKey] as string | undefined) : undefined}
                required
                className="mt-1.5 h-10 w-full rounded-lg bg-background px-3 text-[15px] shadow-border outline-none transition-shadow focus:shadow-[0_0_0_1px_#0a0a0a,0_0_0_4px_rgb(161_161_161/0.35)]"
              />
            </label>
          ))}
          {state?.error && (
            <p role="alert" className="rounded-lg bg-[#e40014]/[0.06] px-3 py-2 text-sm text-[#c0362c]">
              {state.error}
            </p>
          )}
          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary text-[15px] font-medium text-primary-foreground transition-[background-color,scale] duration-150 hover:bg-primary/80 active:scale-[0.98] disabled:opacity-60"
          >
            {pending ? "One moment…" : submitLabel}
          </button>
        </form>
      </div>
      {footer && <div className="mt-6 text-sm text-muted-foreground">{footer}</div>}
    </main>
  );
}
