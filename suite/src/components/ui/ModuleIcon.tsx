import {
  AddressBook,
  Browser,
  ChartBar,
  MagnifyingGlass,
  PaperPlaneTilt,
  ShareNetwork,
} from "@phosphor-icons/react/dist/ssr";
import type { Icon } from "@phosphor-icons/react";
import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { MODULES, type ModuleId } from "@/lib/modules";

const ICONS: Record<ModuleId, Icon> = {
  crm: AddressBook,
  email: PaperPlaneTilt,
  site: Browser,
  analytics: ChartBar,
  seo: MagnifyingGlass,
  social: ShareNetwork,
};

/** The bare Phosphor glyph for a module (no tile). */
export function moduleGlyph(id: ModuleId): Icon {
  return ICONS[id];
}

type Props = {
  module: ModuleId;
  /** Tile size in px. Pass `size="em"` + style to size relative to text. */
  size?: number;
  variant?: "solid" | "soft";
  round?: boolean;
  className?: string;
  style?: CSSProperties;
};

/**
 * Module tile (SITE_SPEC 2.1): tone background + white glyph at 62% (solid),
 * or tint background + ink glyph (soft). Works in server and client components.
 */
export function ModuleIcon({ module, size = 20, variant = "solid", round = false, className, style }: Props) {
  const m = MODULES[module];
  const Glyph = ICONS[module];
  const solid = variant === "solid";
  return (
    <span
      aria-hidden
      className={cn("inline-grid shrink-0 place-items-center", round ? "rounded-full" : "rounded-[0.3em]", className)}
      style={{
        width: size,
        height: size,
        fontSize: size,
        background: solid ? m.tone : m.tint,
        color: solid ? "#fff" : m.ink,
        ...style,
      }}
    >
      <Glyph weight="fill" style={{ width: "62%", height: "62%" }} />
    </span>
  );
}
