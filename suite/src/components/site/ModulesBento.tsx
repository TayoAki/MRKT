import Link from "next/link";
import type { ReactNode } from "react";
import { Command, Cookie, Funnel, Kanban, PencilSimple, Target } from "@phosphor-icons/react/dist/ssr";
import { ArrowNudge } from "@/components/ui/Button";
import { Chip } from "@/components/ui/parts";
import { ModuleIcon } from "@/components/ui/ModuleIcon";
import { MODULES, type ModuleId } from "@/lib/modules";
import { BentoTile } from "./BentoTile";
import { CONTAINER, SECTION_H2, SectionLabel } from "./SectionLabel";
import { CrmTile } from "./tiles/CrmTile";
import { EmailTile } from "./tiles/EmailTile";
import { WebsiteTile } from "./tiles/WebsiteTile";
import { AnalyticsTile } from "./tiles/AnalyticsTile";
import { SeoTile } from "./tiles/SeoTile";
import { SocialTile } from "./tiles/SocialTile";

type TileDef = {
  module: ModuleId;
  span: string;
  title: string;
  body: string;
  chips?: Array<{ label: string; icon?: ReactNode }>;
  visual: ReactNode;
};

const TILES: TileDef[] = [
  {
    module: "crm",
    span: "lg:col-span-4",
    title: "Contacts, companies and deals",
    body: "A spreadsheet-fast table with inline editing, saved views and a drag-and-drop pipeline.",
    chips: [
      { label: "Inline editing", icon: <PencilSimple /> },
      { label: "Kanban", icon: <Kanban /> },
      { label: "⌘K", icon: <Command /> },
    ],
    visual: <CrmTile />,
  },
  {
    module: "email",
    span: "lg:col-span-2",
    title: "Campaigns and automations",
    body: "Write with a slash menu, check before you send, and follow up on autopilot.",
    visual: <EmailTile />,
  },
  {
    module: "site",
    span: "lg:col-span-2",
    title: "Website and blog",
    body: "A calm editor that publishes to your site and your newsletter at once.",
    visual: <WebsiteTile />,
  },
  {
    module: "analytics",
    span: "lg:col-span-4",
    title: "Privacy-first analytics",
    body: "Visitors, sources and conversions without cookie banners, tied to real contacts.",
    chips: [
      { label: "No cookies", icon: <Cookie /> },
      { label: "Funnels", icon: <Funnel /> },
      { label: "Goals", icon: <Target /> },
    ],
    visual: <AnalyticsTile />,
  },
  {
    module: "seo",
    span: "lg:col-span-3",
    title: "SEO research and audits",
    body: "Find keywords worth writing about, track rankings and fix site issues with a copyable prompt.",
    visual: <SeoTile />,
  },
  {
    module: "social",
    span: "lg:col-span-3",
    title: "Social scheduling",
    body: "Plan posts across every network on one calendar, with previews and limits per channel.",
    visual: <SocialTile />,
  },
];

/** SITE_SPEC 6.5 — Umami section label + MailCheap bento with hover micro-demos. */
export function ModulesBento() {
  return (
    <section id="modules" className="scroll-mt-14 py-20 sm:py-28">
      <div className={CONTAINER}>
        <SectionLabel>Modules</SectionLabel>
        <h2 className={`max-w-3xl ${SECTION_H2}`}>Six tools. One customer record.</h2>
        <p className="mt-5 max-w-2xl text-[17px] leading-8 text-muted-foreground">
          Each module is good enough to replace a tool you pay for today. Together they share contacts, events and
          content.
        </p>

        <div className="mt-12 grid gap-4 sm:mt-16 lg:grid-cols-6">
          {TILES.map((t) => {
            const m = MODULES[t.module];
            return (
              <BentoTile key={t.module} className={t.span}>
                <div className="px-6 pt-6 sm:px-8 sm:pt-8">
                  <div className="flex items-center gap-2">
                    <ModuleIcon module={t.module} size={20} />
                    <span className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">{m.name}</span>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold tracking-tight">
                    <Link href={m.href} className="group inline-flex items-center gap-1.5 outline-none focus-visible:underline">
                      {t.title}
                      <ArrowNudge className="text-muted-foreground" />
                    </Link>
                  </h3>
                  <p className="mt-1 text-[15px] leading-6 text-muted-foreground">{t.body}</p>
                  {t.chips && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {t.chips.map((c) => (
                        <Chip key={c.label} icon={c.icon}>
                          {c.label}
                        </Chip>
                      ))}
                    </div>
                  )}
                </div>
                <div className="mt-7 flex flex-1 items-center justify-center px-6 pb-6 sm:px-8 sm:pb-8">{t.visual}</div>
              </BentoTile>
            );
          })}
        </div>
      </div>
    </section>
  );
}
