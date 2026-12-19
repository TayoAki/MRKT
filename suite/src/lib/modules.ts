/**
 * Module registry (SITE_SPEC 2.1). Every module owns one tone from Twenty's Radix palette:
 * `tone` = step 9 (fills, charts), `ink` = step 11 (text on tint), `tint` = step 3.
 * Icon names are Phosphor v2 component names; resolve them with <ModuleIcon />.
 */
export type ModuleId = "crm" | "email" | "site" | "analytics" | "seo" | "social";

export type ModuleDef = {
  id: ModuleId;
  name: string;
  /** Lowercase noun used in running copy, e.g. the hero's rotating word. */
  noun: string;
  icon: "AddressBook" | "PaperPlaneTilt" | "Browser" | "ChartBar" | "MagnifyingGlass" | "ShareNetwork";
  tone: string;
  ink: string;
  tint: string;
  href: string;
  description: string;
};

export const MODULES: Record<ModuleId, ModuleDef> = {
  crm: {
    id: "crm",
    name: "CRM",
    noun: "CRM",
    icon: "AddressBook",
    tone: "#3e63dd",
    ink: "#3a5bc7",
    tint: "#edf2fe",
    href: "/app/crm",
    description: "Contacts, companies and a deal pipeline",
  },
  email: {
    id: "email",
    name: "Email",
    noun: "newsletter",
    icon: "PaperPlaneTilt",
    tone: "#30a46c",
    ink: "#00824d",
    tint: "#e6f6eb",
    href: "/app/email",
    description: "Campaigns, sequences and audiences",
  },
  site: {
    id: "site",
    name: "Website",
    noun: "website",
    icon: "Browser",
    tone: "#d6409f",
    ink: "#c2298a",
    tint: "#fee9f6",
    href: "/app/site",
    description: "Posts, pages and a newsletter archive",
  },
  analytics: {
    id: "analytics",
    name: "Analytics",
    noun: "analytics",
    icon: "ChartBar",
    tone: "#12a594",
    ink: "#00826d",
    tint: "#e0f8f3",
    href: "/app/analytics",
    description: "Cookie-free traffic and conversions",
  },
  seo: {
    id: "seo",
    name: "SEO",
    noun: "SEO",
    icon: "MagnifyingGlass",
    tone: "#f76a15",
    ink: "#d14e00",
    tint: "#ffefd6",
    href: "/app/seo",
    description: "Keywords, rankings and site audits",
  },
  social: {
    id: "social",
    name: "Social",
    noun: "social calendar",
    icon: "ShareNetwork",
    tone: "#8e4ec6",
    ink: "#8145b5",
    tint: "#f7edfd",
    href: "/app/social",
    description: "One calendar for every network",
  },
};

export const MODULE_ORDER: ModuleId[] = ["crm", "email", "site", "analytics", "seo", "social"];

/** Twenty tag pairs (Radix 11 on 3), SITE_SPEC 2.1. */
export const TAG_COLORS = {
  blue: { color: "#3a5bc7", background: "#edf2fe" },
  purple: { color: "#8145b5", background: "#f7edfd" },
  turquoise: { color: "#00826d", background: "#e0f8f3" },
  sky: { color: "#00749e", background: "#e1f6fd" },
  green: { color: "#00824d", background: "#e6f6eb" },
  red: { color: "#ce2c31", background: "#feebec" },
  orange: { color: "#d14e00", background: "#ffefd6" },
  yellow: { color: "#a06e00", background: "#fffab8" },
  pink: { color: "#c2298a", background: "#fee9f6" },
  gray: { color: "#666666", background: "#f1f1f1" },
  amber: { color: "#ad6200", background: "#fff7c2" },
} as const;

export type TagColor = keyof typeof TAG_COLORS;
