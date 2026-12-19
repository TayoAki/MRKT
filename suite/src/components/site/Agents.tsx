import type { CSSProperties, ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { CopySetupButton } from "./CopyButton";
import { ScenePlayer } from "./ScenePlayer";
import { CONTAINER, SECTION_H2, SectionLabel } from "./SectionLabel";

const SKILLS = [
  { cmd: "/weekly-report", blurb: "Sum up traffic, pipeline and campaigns." },
  { cmd: "/draft-campaign", blurb: "Write next week's newsletter from your latest posts." },
  { cmd: "/keyword-gaps", blurb: "Find keywords your competitors rank for and you don't." },
  { cmd: "/plan-social", blurb: "Turn one post into a week of social updates." },
];

const SETUP_PROMPT =
  "Connect to my MRKT workspace through the MRKT MCP server. List the tools you can use, then run /weekly-report for the last 7 days.";

/** Glyph (signal), value (white) and comment (dim) tokens for the terminal. */
const G = ({ children }: { children: ReactNode }) => <span className="text-signal">{children}</span>;
const W = ({ children }: { children: ReactNode }) => <span className="text-white">{children}</span>;
const D = ({ children }: { children: ReactNode }) => <span className="text-[var(--terminal-dim)]">{children}</span>;

const LINES: ReactNode[] = [
  <>
    <G>›</G> <W>Plan social posts for this week&apos;s blog post</W>
  </>,
  <>
    <G>✓</G> mrkt.site.get_post(<W>&quot;six-tools-one-record&quot;</W>)
  </>,
  <>
    <G>✓</G> mrkt.social.list_channels(){"        "}
    <D># 4 channels</D>
  </>,
  <>
    <G>↳</G> Drafted <W>5 posts</W> for LinkedIn, X, Threads, Bluesky
  </>,
  <>
    <G>✓</G> mrkt.social.schedule(posts=<W>5</W>, days=<W>&quot;Mon–Fri&quot;</W>, at=<W>&quot;09:00&quot;</W>)
  </>,
  <>
    <G>↳</G> Queued. Preview: <W>/app/social</W>
  </>,
  <>
    <G>›</G> <W>How did last week&apos;s campaign do?</W>
  </>,
  <>
    <G>✓</G> mrkt.email.get_report(<W>&quot;spring-launch&quot;</W>)
  </>,
  <>
    <G>↳</G> <W>4,312</W> sent · <W>52.4%</W> opened · <W>7.9%</W> clicked · <W>3</W> deals touched
  </>,
];

/** SITE_SPEC 6.9 — OpenSEO skill chips + terminal on a panel band. */
export function Agents() {
  return (
    <section id="agents" className="scroll-mt-14 border-y border-border/70 bg-panel py-20 sm:py-24">
      <div className={`${CONTAINER} grid items-center gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16`}>
        <div>
          <SectionLabel>AI agents</SectionLabel>
          <h2 className={SECTION_H2}>Your AI agent can run it too.</h2>
          <p className="mt-5 text-[17px] leading-8 text-muted-foreground">
            Contacts, deals, campaigns, posts, social scheduling and analytics are available through the REST API and an MCP server. Ask your agent for a report, a campaign
            draft or a week of posts.
          </p>
          <ul className="mt-8 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-3">
            {SKILLS.map((s) => (
              <li key={s.cmd} className="col-span-2 grid grid-cols-subgrid items-center">
                <code className="justify-self-start rounded-md border border-border bg-[#ebebeb] px-2 py-[3px] font-mono text-[14px]">
                  {s.cmd}
                </code>
                <span className="text-[15px] text-muted-foreground">{s.blurb}</span>
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap gap-3">
            <CopySetupButton text={SETUP_PROMPT}>Copy setup prompt</CopySetupButton>
            <Button href="#faq" variant="outline" size="lg">
              Read the API docs
            </Button>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl bg-terminal shadow-[0_24px_48px_-24px_rgb(0_0_0/.45)]">
          <div className="flex items-center gap-2 border-b border-[#2a2a29] px-4 py-3">
            <span className="size-2.5 rounded-full bg-[#313130]" />
            <span className="size-2.5 rounded-full bg-[#313130]" />
            <span className="size-2.5 rounded-full bg-[#313130]" />
            <span className="ml-2 font-mono text-[12px] text-[var(--terminal-dim)]">agent · mrkt mcp</span>
          </div>
          <ScenePlayer
            as="pre"
            threshold={0.4}
            className="p-5 pb-6 font-mono text-[12px] leading-[1.7] whitespace-pre-wrap text-[var(--terminal-text)] sm:text-[13px]"
          >
            {LINES.map((line, i) => (
              <span
                key={i}
                className={`block animate-fade-in ${i === 6 ? "mt-[1.7em]" : ""}`}
                style={{ animationDelay: `${i * 180}ms` } as CSSProperties}
              >
                {line}
              </span>
            ))}
          </ScenePlayer>
        </div>
      </div>
    </section>
  );
}
