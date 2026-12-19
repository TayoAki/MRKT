"use client";

import {
  Article,
  CalendarDots,
  ChartBar,
  FlowArrow,
  House,
  Kanban,
  MagnifyingGlass,
  PaperPlaneTilt,
  PencilSimpleLine,
  Stethoscope,
  TextT,
  Tray,
  UsersThree,
  type Icon,
  type IconWeight,
} from "@phosphor-icons/react";
import { MODULES } from "@/lib/modules";
import type { NavItem } from "./nav";

const ICONS: Record<NavItem["icon"], Icon> = {
  House,
  UsersThree,
  Kanban,
  PaperPlaneTilt,
  PencilSimpleLine,
  FlowArrow,
  Article,
  TextT,
  ChartBar,
  MagnifyingGlass,
  Stethoscope,
  CalendarDots,
  Tray,
};

/** Nav row icon in its module tone (Twenty colors object icons). */
export function NavIcon({ item, weight = "duotone", size = 16 }: { item: NavItem; weight?: IconWeight; size?: number }) {
  const Glyph = ICONS[item.icon];
  const color = item.module === "home" ? "var(--o-ink-2)" : MODULES[item.module].tone;
  return <Glyph size={size} weight={weight} style={{ color }} className="shrink-0" />;
}
