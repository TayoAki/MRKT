import { Star } from "@phosphor-icons/react/dist/ssr";
import type { ReactNode } from "react";
import { Avatar, Favicon, Tag } from "@/components/ui/parts";
import { cn } from "@/lib/cn";
import { MODULES, type ModuleId, type TagColor } from "@/lib/modules";
import { STAGES, type CompanyRef, type Stage } from "./model";

/* Twenty field renderers (SITE_SPEC 7.2). Server-safe: used by the table, the side panel and Home. */

/** Module → Twenty tag pair of the same hue as the module tone. */
export const MODULE_TAG: Record<ModuleId, TagColor> = {
  crm: "blue",
  email: "green",
  site: "pink",
  analytics: "turquoise",
  seo: "orange",
  social: "purple",
};

export function ModuleTag({ module, className }: { module: ModuleId; className?: string }) {
  return (
    <Tag color={MODULE_TAG[module]} className={className}>
      {MODULES[module].name}
    </Tag>
  );
}

export function StageTag({ stage }: { stage: Stage }) {
  const s = STAGES[stage];
  return <Tag color={s.color}>{s.label}</Tag>;
}

/** Link pill: 20px, 1px #d6d6d6, rounded-full, 2% black wash. */
export function LinkPill({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex h-5 max-w-full items-center truncate rounded-full border border-[#d6d6d6] bg-black/[0.02] px-2 text-[12px] text-[#333]", className)}>
      <span className="truncate">{children}</span>
    </span>
  );
}

/** Record chip: 14px favicon/avatar + name on a faint gray chip. */
export function Chip({ icon, children, className }: { icon: ReactNode; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex h-5 max-w-full items-center gap-1 rounded-[4px] bg-black/[0.04] pr-1.5 pl-1 text-[13px] text-[#333]", className)}>
      {icon}
      <span className="truncate">{children}</span>
    </span>
  );
}

export function CompanyChip({ company }: { company: Pick<CompanyRef, "name" | "domain"> }) {
  return <Chip icon={<Favicon domain={company.domain || company.name} size={14} />}>{company.name}</Chip>;
}

export function PersonChip({ name, label }: { name: string; label?: string }) {
  return <Chip icon={<Avatar name={name} size={14} />}>{label ?? name}</Chip>;
}

/** Score as five 12px stars, filled #ffb224. Pass `onPick` to make them clickable. */
export function Stars({ value, size = 12, onPick }: { value: number; size?: number; onPick?: (n: number) => void }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} of 5`}>
      {[1, 2, 3, 4, 5].map((n) =>
        onPick ? (
          <button
            key={n}
            type="button"
            tabIndex={-1}
            aria-label={`Score ${n}`}
            onClick={(e) => {
              e.stopPropagation();
              onPick(n);
            }}
            className="grid place-items-center transition-transform hover:scale-125"
          >
            <Star size={size} weight="fill" color={n <= value ? "#ffb224" : "#e0e0e0"} />
          </button>
        ) : (
          <Star key={n} size={size} weight="fill" color={n <= value ? "#ffb224" : "#e0e0e0"} />
        ),
      )}
    </span>
  );
}
