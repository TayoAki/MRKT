import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { ModuleIcon } from "@/components/ui/ModuleIcon";
import { MODULES, type ModuleId } from "@/lib/modules";

/* SITE_SPEC 5.3 — Optic app primitives. Server-safe. */

export function Panel({ children, className, as: As = "section" }: { children: ReactNode; className?: string; as?: "section" | "div" | "article" }) {
  return <As className={cn("rounded-[14px] bg-white shadow-[var(--sh-o-panel)]", className)}>{children}</As>;
}

export function PanelHead({
  title,
  count,
  children,
  className,
}: {
  title: ReactNode;
  count?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex h-14 items-center gap-3 px-5 shadow-[inset_0_-1px_0_var(--o-line)]", className)}>
      <h2 className="text-[15px] font-semibold text-[var(--o-ink)]">
        {title}
        {count !== undefined && <span className="ml-1.5 font-normal text-[var(--o-ink-3)] tabular-nums">{count}</span>}
      </h2>
      {children && <div className="ml-auto flex items-center gap-2">{children}</div>}
    </div>
  );
}

export function PageHead({
  title,
  description,
  module,
  count,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  module?: ModuleId;
  count?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-wrap items-end gap-4 pt-8 pb-5", className)}>
      <div className="min-w-0">
        {module && (
          <div className="mb-2 flex items-center gap-1.5">
            <ModuleIcon module={module} size={16} variant="soft" />
            <span className="text-xs font-medium text-[var(--o-ink-3)]">{MODULES[module].name}</span>
          </div>
        )}
        <h1 className="text-2xl/8 font-semibold tracking-[-0.02em] text-[var(--o-ink)]">
          {title}
          {count !== undefined && <span className="ml-2 font-normal text-[var(--o-ink-3)] tabular-nums">{count}</span>}
        </h1>
        {description && <p className="mt-1 text-[15px]/[22px] text-[var(--o-ink-2)]">{description}</p>}
      </div>
      {actions && <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export type MetricItem = {
  label: string;
  value: ReactNode;
  unit?: ReactNode;
  /** Band word with a 6px dot, e.g. "Medium" in the KD band color. */
  band?: { label: string; color: string };
  delta?: { text: string; good: boolean };
};

/** Optic `dl.o-metrics`: big numbers with unit/band word and delta. */
export function Metrics({ items, className }: { items: MetricItem[]; className?: string }) {
  return (
    <dl className={cn("flex flex-wrap gap-x-12 gap-y-4", className)}>
      {items.map((m) => (
        <div key={m.label}>
          <dt className="text-xs text-[var(--o-ink-2)]">{m.label}</dt>
          <dd className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl/8 font-semibold tracking-[-0.02em] text-[var(--o-ink)] tabular-nums">{m.value}</span>
            {m.unit && <span className="text-[13px] text-[var(--o-ink-3)]">{m.unit}</span>}
            {m.band && (
              <span className="inline-flex items-center gap-1.5 text-[13px]" style={{ color: m.band.color }}>
                <span className="size-1.5 rounded-full" style={{ background: m.band.color }} />
                {m.band.label}
              </span>
            )}
            {m.delta && (
              <span className={cn("text-xs font-medium tabular-nums", m.delta.good ? "text-[#23794a]" : "text-[#c0362c]")}>{m.delta.text}</span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Left-aligned empty/error state (Optic SectionMessage). */
export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="p-5">
      <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--o-ink)] [&_svg]:size-5 [&_svg]:text-[var(--o-ink-3)]">
        {icon}
        {title}
      </div>
      {children && <p className="mt-1 max-w-[520px] text-[13px] text-[var(--o-ink-2)]">{children}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

/** Optic toolbar separator. */
export function Sep({ className }: { className?: string }) {
  return <span aria-hidden className={cn("mx-1.5 h-6 w-px shrink-0 bg-[var(--o-line-2)]", className)} />;
}
