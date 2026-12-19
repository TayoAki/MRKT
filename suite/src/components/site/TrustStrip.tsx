import { cn } from "@/lib/cn";

const STATS = [
  { value: "6", label: "Tools in one app" },
  { value: "1", label: "Customer record" },
  { value: "$0", label: "Per-seat fees" },
  { value: "100%", label: "Open source" },
];

/** SITE_SPEC 6.4 — MailCheap stats card with honest, product-fact numbers (no usage claims). */
export function TrustStrip() {
  return (
    <section aria-label="MRKT in numbers" className="px-4 pb-16 sm:pb-24">
      <dl className="mx-auto grid max-w-4xl grid-cols-2 rounded-3xl bg-card py-7 shadow-float sm:grid-cols-4 sm:py-10">
        {STATS.map((s, i) => (
          <div
            key={s.label}
            className={cn(
              "flex flex-col items-center gap-2 border-border/70 px-2 sm:gap-3 [&:not(:first-child)]:border-l",
              i >= 2 && "max-sm:mt-6 max-sm:border-t max-sm:pt-6",
              i === 2 && "max-sm:[&:not(:first-child)]:border-l-0",
            )}
          >
            <dt className="text-xs text-muted-foreground sm:text-[15px]">{s.label}</dt>
            <dd className="order-first font-display text-[1.75rem] leading-none font-[440] tracking-[-0.04em] tabular-nums sm:text-5xl lg:text-6xl">
              {s.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
