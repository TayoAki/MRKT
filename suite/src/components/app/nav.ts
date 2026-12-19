import type { ModuleId } from "@/lib/modules";

/** Sidebar + command menu navigation (SITE_SPEC 7.0). */
export type NavItem = {
  label: string;
  href: string;
  module: ModuleId | "home";
  icon:
    | "House"
    | "UsersThree"
    | "Kanban"
    | "PaperPlaneTilt"
    | "PencilSimpleLine"
    | "FlowArrow"
    | "Article"
    | "TextT"
    | "ChartBar"
    | "MagnifyingGlass"
    | "Stethoscope"
    | "CalendarDots"
    | "Tray";
  count?: string;
  /** Two-key "go to" shortcut, e.g. ["G", "P"]. */
  keys?: [string, string];
};

export type NavGroup = { label?: string; module?: ModuleId; items: NavItem[] };

export const NAV: NavGroup[] = [
  { items: [{ label: "Home", href: "/app", module: "home", icon: "House", keys: ["G", "H"] }] },
  {
    label: "CRM",
    module: "crm",
    items: [
      { label: "People", href: "/app/crm", module: "crm", icon: "UsersThree", count: "2,184", keys: ["G", "P"] },
      { label: "Pipeline", href: "/app/crm/pipeline", module: "crm", icon: "Kanban", keys: ["G", "D"] },
    ],
  },
  {
    label: "Email",
    module: "email",
    items: [
      { label: "Campaigns", href: "/app/email", module: "email", icon: "PaperPlaneTilt", keys: ["G", "E"] },
      { label: "Compose", href: "/app/email/compose", module: "email", icon: "PencilSimpleLine" },
      { label: "Automations", href: "/app/email/automations", module: "email", icon: "FlowArrow" },
      { label: "Outbox", href: "/app/email/outbox", module: "email", icon: "Tray" },
    ],
  },
  {
    label: "Website",
    module: "site",
    items: [
      { label: "Posts", href: "/app/site", module: "site", icon: "Article", count: "48", keys: ["G", "W"] },
      { label: "Editor", href: "/app/site/editor", module: "site", icon: "TextT" },
    ],
  },
  {
    label: "Analytics",
    module: "analytics",
    items: [{ label: "Overview", href: "/app/analytics", module: "analytics", icon: "ChartBar", keys: ["G", "A"] }],
  },
  {
    label: "SEO",
    module: "seo",
    items: [
      { label: "Keywords", href: "/app/seo", module: "seo", icon: "MagnifyingGlass", keys: ["G", "S"] },
      { label: "Site audit", href: "/app/seo/audit", module: "seo", icon: "Stethoscope" },
    ],
  },
  {
    label: "Social",
    module: "social",
    items: [{ label: "Calendar", href: "/app/social", module: "social", icon: "CalendarDots", keys: ["G", "C"] }],
  },
];

export const NAV_ITEMS: NavItem[] = NAV.flatMap((g) => g.items);

/** The most specific nav item whose href matches the pathname. */
export function activeHref(pathname: string): string | null {
  let best: string | null = null;
  for (const item of NAV_ITEMS) {
    const match = item.href === "/app" ? pathname === "/app" : pathname === item.href || pathname.startsWith(item.href + "/");
    if (match && (!best || item.href.length > best.length)) best = item.href;
  }
  return best;
}
