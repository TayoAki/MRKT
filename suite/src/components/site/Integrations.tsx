import type { Icon } from "@phosphor-icons/react";
import {
  ArrowSquareIn,
  Code,
  DiscordLogo,
  FacebookLogo,
  FigmaLogo,
  GithubLogo,
  GoogleLogo,
  InstagramLogo,
  Lightning,
  LinkedinLogo,
  MastodonLogo,
  NotionLogo,
  PinterestLogo,
  RedditLogo,
  SlackLogo,
  Storefront,
  StripeLogo,
  TelegramLogo,
  Terminal,
  ThreadsLogo,
  TiktokLogo,
  TwitchLogo,
  WebhooksLogo,
  XLogo,
  YoutubeLogo,
} from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";
import { MonoLabel } from "./SectionLabel";

type Tile = { icon: Icon; label: string };

// 11 columns; the three middle columns hold three tiles (Ghost dome).
// Phosphor has no Shopify or WordPress glyph: Storefront and ArrowSquareIn stand in.
const COLUMNS: Tile[][] = [
  [{ icon: TwitchLogo, label: "Twitch" }, { icon: TelegramLogo, label: "Telegram" }],
  [{ icon: PinterestLogo, label: "Pinterest" }, { icon: RedditLogo, label: "Reddit" }],
  [{ icon: DiscordLogo, label: "Discord" }, { icon: FigmaLogo, label: "Figma" }],
  [{ icon: YoutubeLogo, label: "YouTube" }, { icon: NotionLogo, label: "Notion" }],
  [
    { icon: InstagramLogo, label: "Instagram" },
    { icon: SlackLogo, label: "Slack" },
    { icon: WebhooksLogo, label: "Webhooks" },
  ],
  [
    { icon: LinkedinLogo, label: "LinkedIn" },
    { icon: GoogleLogo, label: "Search Console" },
    { icon: Terminal, label: "MCP server" },
  ],
  [
    { icon: XLogo, label: "X" },
    { icon: StripeLogo, label: "Stripe" },
    { icon: Code, label: "REST API" },
  ],
  [{ icon: TiktokLogo, label: "TikTok" }, { icon: GithubLogo, label: "GitHub" }],
  [{ icon: FacebookLogo, label: "Facebook" }, { icon: Lightning, label: "Automations" }],
  [{ icon: ThreadsLogo, label: "Threads" }, { icon: Storefront, label: "Shopify" }],
  [{ icon: MastodonLogo, label: "Mastodon" }, { icon: ArrowSquareIn, label: "WordPress import" }],
];

const OFFSETS = ["mt-10", "-mt-10", "mt-10", "mt-20", "mt-10", "mt-20", "mt-10", "mt-0", "mt-0", "mt-10", "mt-20"];
const SHADOWS = ["shadow-sm", "shadow-md", "shadow-lg", "shadow-xl", "shadow-2xl"];

/** SITE_SPEC 6.10 — Ghost integrations dome: tile shadows deepen toward the center column. */
export function Integrations() {
  return (
    <section id="integrations" className="flex flex-col items-center overflow-hidden pt-24 pb-[10vmin]">
      <ul
        aria-label="Integrations"
        className="-mb-56 flex origin-top scale-[.6] justify-center gap-6 sm:scale-75 sm:gap-12 lg:-mb-80 lg:scale-100"
      >
        {COLUMNS.map((col, c) => {
          const shadow = SHADOWS[Math.min(4, 5 - Math.abs(c - 5))];
          return (
            <li key={c} className={cn("flex flex-col gap-6 sm:gap-12", OFFSETS[c])}>
              {col.map(({ icon: Glyph, label }) => (
                <div
                  key={label}
                  className={cn(
                    "group relative grid size-24 place-items-center rounded-3xl border border-[#e5e5e5] bg-white",
                    shadow,
                  )}
                >
                  <Glyph size={44} weight="fill" className="text-foreground" aria-hidden />
                  <span className="sr-only">{label}</span>
                  <span
                    aria-hidden
                    className="pointer-events-none absolute bottom-full mb-0 rounded-lg bg-[#18181b] px-3 py-2 text-xs leading-none whitespace-nowrap text-white opacity-0 shadow-sm transition-all group-hover:mb-2 group-hover:opacity-100"
                  >
                    {label}
                  </span>
                </div>
              ))}
            </li>
          );
        })}
      </ul>

      {/*
        Ghost: the copy sits over the lower tiles (negative margin above). Its backdrop fades in from the
        top and is only as wide as the five middle columns, so the outer columns keep their lower tiles.
      */}
      <div className="relative z-10 w-full px-4 pt-24 pb-10 text-center">
        <div
          aria-hidden
          className="absolute top-0 -bottom-28 left-1/2 -z-10 w-[min(100%,47rem)] -translate-x-1/2 bg-[linear-gradient(to_bottom,transparent,color-mix(in_oklab,var(--site)_90%,transparent)_3rem,var(--site)_5rem)] [mask-image:linear-gradient(90deg,transparent,#000_7%,#000_93%,transparent)]"
        />
        <MonoLabel>Integrations</MonoLabel>
        <h2 className="mt-4 font-display text-4xl leading-[1] font-[420] tracking-[-0.02em] sm:text-5xl">
          Works with what you already use.
        </h2>
        <p className="mx-auto mt-5 max-w-2xl text-xl leading-tight text-ink-2">
          Social networks, payments, chat, search, webhooks, a REST API and an MCP server. Bring your list from
          anywhere. <b className="font-semibold text-foreground">Yes, really.</b>
        </p>
      </div>
    </section>
  );
}
