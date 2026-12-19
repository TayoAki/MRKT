import type { ReactNode } from "react";
import { CONTAINER, SECTION_H2, SectionLabel } from "./SectionLabel";
import { ScenePlayer } from "./ScenePlayer";
import { PublishScene } from "./scenes/PublishScene";
import { FunnelScene } from "./scenes/FunnelScene";
import { AutomationScene } from "./scenes/AutomationScene";
import { AuditScene } from "./scenes/AuditScene";

const PANELS: Array<{ title: string; copy: string; scene: ReactNode }> = [
  {
    title: "Write once, publish everywhere",
    copy: "Publish a post to your site, send it as a newsletter and queue it for social in one step.",
    scene: <PublishScene />,
  },
  {
    title: "See which channel pays",
    copy: "Follow a visitor from a search result or a social post all the way to a signed deal.",
    scene: <FunnelScene />,
  },
  {
    title: "Automations across modules",
    copy: "When someone fills in a form, add them to the CRM, wait two days, then send the right email.",
    scene: <AutomationScene />,
  },
  {
    title: "Audits that end in a fix",
    copy: "Find broken links and slow pages, then hand the fix to your AI agent with one copied prompt.",
    scene: <AuditScene />,
  },
];

/** SITE_SPEC 6.8 — Umami scene panels; each scene animates only while it is in view. */
export function Workflows() {
  return (
    <section id="workflows" className="scroll-mt-14 py-20 sm:py-28">
      <div className={CONTAINER}>
        <SectionLabel>Workflows</SectionLabel>
        <h2 className={`max-w-3xl ${SECTION_H2}`}>Built for the work between tools.</h2>
        <p className="mt-5 max-w-2xl text-[17px] leading-8 text-muted-foreground">
          The jobs that used to need three tabs and a spreadsheet are one flow in MRKT.
        </p>

        <div className="mt-12 grid gap-4 md:grid-cols-2">
          {PANELS.map((p) => (
            <article key={p.title} className="flex flex-col overflow-hidden rounded-[28px] bg-panel px-[30px] pt-[30px]">
              <h3 className="text-[26px] leading-[1.17] font-medium tracking-[-0.043em]">{p.title}</h3>
              <p className="mt-3 mb-9 max-w-[28em] text-base leading-[1.48] tracking-[-0.019em] text-ink-2">{p.copy}</p>
              <ScenePlayer className="mt-auto h-[282px] overflow-hidden">
                <div className="min-h-[310px] rounded-[15px] border border-[#1010100a] bg-white p-[21px_23px_24px] shadow-scene">
                  {p.scene}
                </div>
              </ScenePlayer>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
