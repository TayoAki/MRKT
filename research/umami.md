# Umami: research file (analytics module of MRKT)

Tool slug: `umami`. All values below were read from the compiled CSS, the raw HTML, Playwright `getComputedStyle`, the local repo (`/home/user/MRKT/analytics-umami`, v3.5.1) and the `@umami/react-zen@0.255.0` package the repo depends on. Where a value is given as `lab()`/`oklch()` in the source, the hex shown is the fallback Tailwind itself compiled next to it (or an exact sRGB conversion, marked "conv.").

---

## 1. Overview

- **Product:** Umami, open-source (MIT), cookie-free web + product analytics. Pitch: "One platform for web and product analytics." Cloud plans: Hobby $0, Pro $20/mo, Business $200/mo, Enterprise custom.
- **Scraped:** `https://umami.is` (Firecrawl v2 scrape + raw HTML + 4 CSS chunks + Playwright), `https://umami.is/pricing` (Playwright), and the public live demo linked from the repo README: `https://cloud.umami.is/share/LGazGOecbDtaIwDr/umami.is` (redirects to `/analytics/eu/share/...`). This is the real product UI.
- **Crawl (limit 10):** `/`, `/blog`, `/blog/what-is-coming-in-umami-v3`, `/blog/category/guides`, `/privacy`, `/compare/plausible`, `/compare/google-analytics`, `/product/agencies`, `/product/creators`, `/?ref=alphasec.io`. Footer also lists `/platform`, `/product-analytics`, `/mcp`, `/integrations`, `/pricing`, `/product`, `/compare`, `/guides`, `/community`, `/contact`, `/terms`, `/dpa`, `/subprocessors`, `/security`, `/docs`, `/docs/api`.
- **Marketing stack:** Next.js App Router (`/_next/static/immutable/chunks/*.css`), Tailwind CSS v4 (`@layer properties`, `lab()` colors with hex fallbacks), shadcn/ui on Base UI for the nav menu (`data-slot="navigation-menu"`, `data-base-ui-*`), CSS Modules for every homepage section (`aDZlFa_*` page, `_04qp2G_*` product "scenes", `MSpd4W_*` report cards, `_8t05Rq_*` mini charts, `knQY7G_*` MCP, `Ys2ggq_*` pricing table), lucide icons, Inter + JetBrains Mono self-hosted (fontsource files). All product imagery on the homepage is **live HTML/SVG + CSS animation, not screenshots**.
- **Product stack (repo):** Next.js 16.4.6, React 19.3, `@umami/react-zen` 0.255 (Base UI + Tailwind v4 + tailwind-variants), Chart.js 4.6 + `chartjs-adapter-date-fns`, `react-simple-maps` (world map), `motion` (spring-animated numbers), `lucide-react`, TanStack Query, zustand, next-intl, react-window, rrweb (replays), Prisma (Postgres) / ClickHouse.
- **Live Cloud UI (newer than the repo):** shadcn tokens + Recharts. Same layout, refined details (share bars, segmented tabs). Both are documented in section 5.

---

## 2. Design tokens (marketing site), exact values

### 2.1 Colors

Page-level custom properties (`:root` in `3sx25dw6q6ia7.css`):

| Token | Value | Used for |
|---|---|---|
| `--paper` | `var(--color-neutral-50)` = `#fafafa` | `body` background, header background (91% mix) |
| `--ink` | `var(--color-neutral-950)` = `#0a0a0a` | headings, body text, primary button bg, `--primary` |
| `--muted-ink` | `var(--color-neutral-600)` = `#525252` | feature/section paragraphs, footer © text, stats `dt` |
| `--rule` | `var(--color-neutral-200)` = `#e5e5e5` | header bottom border once scrolled, section-label line, table borders |
| `--panel` | `var(--color-neutral-100)` = `#f5f5f5` | feature panels, hero stage, stat panels |
| `--surface` | `white` | mock windows, tooltips |
| `--panel-radius` | `28px` (≤800px: `22px`) | every big panel |
| `--panel-gap` | `24px` (≤1050px: `16px`) | grid gaps between panels |
| `--site-header-height` | `58px` | header, sticky table head offset |
| `--title-size` | `clamp(40px, 5vw, 70px)` (≤720px: `clamp(34px, 9vw, 55px)`) | page H1 |
| `--section-size` | `clamp(34px, 3.05vw, 45px)` | section H2 |
| `--card-size` | `clamp(22px, 1.84vw, 26px)` | panel H3 |

shadcn semantic tokens (light / `.dark`):

| Token | Light | Dark |
|---|---|---|
| `--background` | `#fff` | `#0a0a0a` |
| `--foreground` | `#0a0a0a` | `#fafafa` |
| `--card` / `--popover` | `#fff` | `#171717` |
| `--primary` | `var(--ink)` (#0a0a0a) | `#3080ff` |
| `--primary-foreground` | `#fafafa` | `#fafafa` |
| `--secondary` / `--muted` / `--accent` | `#f5f5f5` | `#262626` |
| `--secondary-foreground` / `--accent-foreground` | `#171717` | `#fafafa` |
| `--muted-foreground` | `#737373` | `#a1a1a1` |
| `--destructive` | `#e40014` | `#ff6568` |
| `--border` / `--input` | `#e5e5e5` / `#e5e5e5` | `#ffffff1a` / `#ffffff26` |
| `--ring` | `#a1a1a1` | `#737373` |
| `--chart-1..5` | `#90c5ff` `#3080ff` `#155dfc` `#1447e6` `#193cb8` | same |
| `--radius` | `.375rem` | |
| `--sidebar` | `#fafafa` | `#171717` |

Neutral base scale (`--base-color-1..12`): `#fcfcfc #f9f9f9 #f0f0f0 #e8e8e8 #e0e0e0 #d9d9d9 #cecece #bbb #8d8d8d #838383 #646464 #202020`. Tailwind neutral used: 50 `#fafafa`, 100 `#f5f5f5`, 200 `#e5e5e5`, 300 `#d4d4d4`, 400 `#a1a1a1`, 500 `#737373`, 600 `#525252`, 800 `#262626`, 900 `#171717`, 950 `#0a0a0a`. Blues: 300 `#90c5ff`, 600 `#155dfc`, 700 `#1447e6`.

Product-scene accent colors (module `_04qp2G_scene` and friends):

| Value | Where |
|---|---|
| `--blue: #4184fa` | every mock chart line, bar, progress fill, ring, focus ripple |
| `--hint: #737373`, `--edge: #e5e5e5` | mock labels / mock borders |
| `#2ab684` dot + `box-shadow: 0 0 0 3px #36c89319` | "84 online" live dot (blink 2.2s) |
| `#0d875b` on `#edf9f3` | `+18.6%` change badge in mocks |
| `#078655` on `color-mix(in srgb, currentColor 8%, transparent)` | report-card total badge |
| `#235ec9` on `#ebf3ff` | highlighted table row (animation) |
| `#235ec9` on `#eff5ff`, border `#b4d2ff` | selected filter chip / chosen result tile |
| `#eff1f5` | small bar tracks (Google Ads costs) |
| `#edf3ff` / `#dce9ff` / `#eef1f7` | funnel track / MCP drop track / goal ring track |
| `#c5dcff` (bars) + `var(--blue)` (12th bar) | MCP sparkline |
| `#d4e3ff` (previous) / `var(--blue)` (current) | grouped device bars + legend squares |
| `#5793ff #96baff #bfd5ff #e0ebff` (flex 40/27/19/14) | channel share bar in MCP answer |
| `rgb(59 130 246 / <pct>)` | retention cohort cells (alpha = the percentage) |
| `#347bfc` | "Try Pro" button in heatmap/replay mock; selected card ring `#cfe0ff`, border `#acc7ff` |
| `--tone: #326ef6` / `#8854e9` / `#089674` | breakdown rows (Acquisition) / Behavior report (journey flow) / Revenue |
| `#ff5715` | Reddit badge in referrer row |
| `#05df72` (green-400) | privacy principle icons |
| `#1447e6` on `#edf4ff`, JetBrains Mono 12px/1.6 | MCP request block; response "ok" `#078655` |
| icon tiles `hsl(calc(160 + i*31) 66% 44%)` text, bg `color-mix(in srgb, currentColor 11%, white)` | live-events feed icons |
| `#f6f7f9` bg, `#e9eaf0` border, `#343539` icon; active `#eef5ff`/`#d9e6ff`/blue | path-diagram nodes |

Dark "Privacy" panel: bg `#0a0a0a`, inner cards bg `#171717` + `1px solid #262626`, paragraph `#d4d4d4`, heading `#fff`.

Gradients (verbatim):
- Mock area chart fill: `<linearGradient x1=0 y1=0 x2=0 y2=1><stop stop-color=currentColor stop-opacity=.24/><stop offset=1 stop-color=currentColor stop-opacity=.015/>`; line `stroke-width 2.2`, `vector-effect: non-scaling-stroke`, `stroke-linejoin: round`.
- Mock gridlines: `background: repeating-linear-gradient(to bottom, var(--edge) 0px 1px, transparent 1px 25%); border-bottom: 1px solid var(--edge)` (4 horizontal lines, no axes).
- Path connector: `linear-gradient(90deg, #e8eaf0 35%, var(--blue) 50%, #e8eaf0 65%) 100% / 300% 100%`, animated `background-position` 100%→0% 3.6s linear infinite.
- Heatmap legend: `linear-gradient(90deg,#84b8ff,#43e2c2,#edec6a,#ffac39,#ff563b)`; hot spot: `radial-gradient(39% 27% at 53% 74%,#ff3c28,#ffad12eb 32%,#eeff47c4 48%,#3beba9a8 64%,#1584fe66 80%,#0000), radial-gradient(25% 21% at 35% 48%,#ffdf00cc,#17d8bf99 48%,#3388fd55 73%,#0000)`.
- Feed fade: `mask-image: linear-gradient(#000 85%, #0000)`.

Shadows (verbatim):
- Mock window: `box-shadow: 0 10px 28px -6px #1112180d, 0 2px 6px #00000005; border: 1px solid #1010100a; border-radius: 15px`.
- Chart tooltip chip: `0 3px 10px #101b3912` (report) / `0 3px 10px #0001` (mock), `border: 1px solid #0001`, radius 7px.
- Hover point: 11px dot, `border: 2px solid #fff`, `box-shadow: 0 0 0 4px #3e86fe24`; guide line `border-left: 1px dashed #3a84ff99`.
- Plan cards in mock: `0 2px 8px #0000000c`. Flow labels: `0 4px 10px #0001`.

### 2.2 Typography

- **Inter**, self-hosted woff2 from fontsource (`/_next/static/media/inter-{subset}-{400|500|600|700}-normal.<hash>.woff2`, `font-display: swap`, 7 subsets each). Stack: `Inter, -apple-system, BlinkMacSystemFont, sans-serif`. No Google Fonts URL. MRKT equivalent: `next/font/google` Inter with `variable: '--font-sans'` (use the variable font so the 450/550/650 weights below render as written; with static files they snap to 500/600/700).
- **JetBrains Mono 400** (`--typeset-font-mono`): MCP request/response blocks, docs code.
- Global: `body { letter-spacing: -.021em }` (-0.336px at 16px). `main h1-h4 { text-wrap: balance; letter-spacing: -.04em; font-weight: 500; line-height: 1.15 }`, `p { text-wrap: pretty }`. Headings are **weight 500, never bold**; tight negative tracking is the signature.

| Element | Desktop (1440) | Mobile (390) | Line-height | Letter-spacing | Weight |
|---|---|---|---|---|---|
| Hero h1 | `clamp(48px,5vw,70px)` = 70px | `clamp(31px,8.9vw,55px)` = 34.7px | 1.02 (1.065 mobile) | -.061em (-4.27px) | 500 |
| Hero lead p | `clamp(17px,1.36vw,19px)` = 19px | 17px | 1.52 | -.025em | 400, `#737373`; lead-in `<strong>` 450 `#0a0a0a` |
| Eyebrow | 14px `#737373`, `<b>` 600 `#0a0a0a` | 13px | 1.5 | -.01em (b: +.01em) | 400/600 |
| Section label | 14px `#737373` | 14px | 1.4 | -.021em | 400 |
| Section h2 | `clamp(34px,3.05vw,45px)` = 43.92px | 34px | 1.1 | -.051em | 500 |
| Panel h3 | `clamp(22px,1.84vw,26px)` = 26px | 22px | 1.17 | -.043em | 500 |
| Panel p | 16px `#525252`, max-width 28em | 15px | 1.48 | -.019em | 400 |
| Principle h3 / p | 21px / 15px | same | 1.17 / 1.48 | -.034em / -.019em | 500 / 400 |
| Stat `dd` / `dt` | `clamp(26px,3vw,46px)` = 43.2px / `clamp(12px,1.12vw,15px)` | | 1.15 | -.055em | 500 / 400 |
| CTA banner | 60px (`md:text-6xl`), 36px mobile | | 1 | -0.05em | 800 |
| Caption | 15px `#737373` | 14px | 1.56 | | 400 |
| Button text | 14px | 14px (13px ≤365px) | 20px | -.025em | 500 |
| Nav link | 14px | | 20px | -.021em | 500 |
| Logo wordmark | 22px "umami" | | | -.055em | 700 |
| Pricing price | 40px, `leading-none` | | 1 | -.055em | 500 |
| Mock big number | 32px (window), 27px (metric row) | | | -.05em / -.04em | 500 |

### 2.3 Layout

- `main`: `mx-auto w-full max-w-[1200px] px-4 md:px-6` (content 1152px), `margin-top: 58px` on home (other pages `mt-[120px] mb-[70px]`).
- Header inner: `mx-auto w-full max-w-[1600px] px-4 md:px-6`.
- Hero: `display:grid; grid-template-columns: minmax(0,1.8fr) minmax(0,1fr); column-gap: 6%; padding: clamp(58px,5.2vw,86px) 0 74px`. Eyebrow spans both columns; h1 left, lead p right (top-aligned, `padding-top: 6px`); CTA row under h1 (`margin-top: 33px`). ≤1050: `1.6fr 1fr`, gap 4%. ≤720: single column, `padding: 50px 0 64px`.
- Hero stage: `background: #f5f5f5; border-radius: 28px; padding: 2.6% 2.6% 0; max-height: 615px; overflow: hidden` (the window is cropped at the bottom on purpose).
- Logo strip: `max-width: 910px; margin: 88px auto`; 6 logos `96×66`, `object-fit: contain; filter: brightness(0); opacity: .67`; `justify-content: space-between`. Mobile: 3-col grid, 78×48.
- Section block: `margin-bottom: clamp(82px,8.6vw,125px)` (66px mobile); h2 `margin: 2px 0 42px` (26px mobile).
- Feature grid: `grid-template-columns: repeat(2, minmax(0,1fr)); gap: 24px`. Panel: `padding: 30px 30px 0` (22px ≤1050, `23px 20px 0` ≤720), preview pinned to bottom `margin-top:auto; height: 282px` (266px ≤1050, 265px ≤720), `overflow:hidden` so the mock is cropped by the panel edge.
- Wide feature: `grid-template-columns: .94fr 1.06fr; gap: 8%; padding: 5%` (58px at 1152).
- Principles: `repeat(3, minmax(0,1fr))`, gap 24, card padding 30px (22 ≤1050, 18 ≤800, 24 ≤720).
- Radii: panels 28px, mock windows 15px, inner mock cards 10px, chips 7px, badges 5px, buttons fully round (`rounded-full` / 30px), pricing cards `var(--panel-radius)`.
- `.aDZlFa_bottom { border-bottom: 1px solid var(--rule); padding-bottom: clamp(64px,8vw,120px) }`, then CTA band `py-20 gap-6 md:gap-10`.

### 2.4 Motion

- Default transition `.15s cubic-bezier(.4,0,.2,1)`. Hero CTA: `transition: transform .18s; :hover { transform: translateY(-2px) }` (only under `prefers-reduced-motion: no-preference`). `a.surface-card` bg `.2s` to `#e5e5e5`.
- Scenes only animate when `[data-playing]` is set on `._04qp2G_scene` (in view); `data-playing=false` pauses (`animation-play-state: paused`); no attribute = static frame. All keyframes wrapped in `prefers-reduced-motion: no-preference`.
- Keyframes: `draw` (line chart reveal) `clip-path: inset(-5% 100% -5% 0)` → `inset(-5% 0)` 1s ease-out; `rise` bars `scaleY(0)` → 1, 0.6s with `animation-delay: i*14ms`; `grow` share rows `scaleX(0)` 0.7s ease-out; `progress` goal rings `stroke-dashoffset 34px→0`; `step` funnel bars 8s loop `scaleX(.01)↔1`; `feed` live-event rows slide down every 3s over a 15s loop; `blink` live dot `opacity .48` at 50%, 2.2s; `float` chat bubbles `opacity 0, translate 0 10px` 0.6s (answer delayed .85s); `highlight` table row 6.4s; `transmit` path connector 3.6s; heatmap `accumulate` 6s (`opacity .28 scale .78` → 1); fake cursor `move` 7s + click ripple `scale .3→1.45, opacity 1→0` .65s.
- Header: `html[data-scroll]` holds `scrollY`; `html:not([data-scroll="0"]) .site-header { border-bottom-color: var(--rule) }`.
- Nav menu: popup `animate-in fade-in-0 zoom-in-95`, chevron `rotate-180` 300ms.
- FAQ: panel `transition-[height] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]`.

---

## 3. Homepage section inventory (in order)

Whole page is light: `#fafafa` page, `#f5f5f5` panels, white mock windows, one black panel (Privacy). No glows, no noise, no background grids. Decoration is entirely the live product mocks.

0. **Header**: see components.
1. **Hero**. Eyebrow `UMAMI | Web and product analytics` (bold word, 1px `#e5e5e5` divider, 16px gap). H1 "The complete picture<br/>of your website." Lead (right column): **"One platform for web and product analytics."** "See which campaigns work, how people use your product, and what drives sales. All without cookies." CTA: black pill "Get started for free →" (38px tall, `lucide-arrow-right` 14px). No secondary CTA.
2. **Product stage** (`section#reports`). Gray 28px panel holding a fake app window: grid `19% / 1fr`; sidebar `#f5f5f5`, `border-right: 1px solid #0000000a`, `padding: 18px 12px`, gap 3px: logo "umami" 18px/650, group labels "Traffic"/"Behavior" 12px `#737373` (`margin: 18px 10px 5px`), items 13px `padding: 8px 10px; gap: 10px` (Overview, Events, Sessions, Locations, Funnels, Replays, Heatmaps), active item bg `#e5e5e5` radius 7px. Board `padding: 25px 30px`, bg `#fafafa`: header "Northstar" 21px/550 + right "● 84 online"; filter row: chip "All visitors" ↔ "google.com" (blue selected state) and "Last 30 days" date chip (34px tall, white, `1px solid #0001`, radius 7px); 5-up metric strip (white, 1px `#e5e5e5`, radius 10px, cells `padding: 15px`, 1px dividers, label 13px `#525252`, value 27px/500 `#171717`): Visitors 24,892 · Visits 32,640 · Views 78,236 · Bounce rate 41% · Visit duration 3m 16s; chart card (white, radius 10px, `padding: 34px 22px 15px`) with blue area line and "Jun 1 … Jun 30" axis; two result tiles "🔍 google.com 10,254" / "🌐 Direct 6,842" (48px tall, radius 8px). An animated cursor clicks the google.com tile, the chip becomes "× google.com", and the metrics change to 10,254 / 13,420 / 32,812 / 36% / 4m 02s. Caption below: "Filter by referrer to see how visitors from Google use your site."
3. **Logo strip**: "Trusted by thousands of companies" (14px `#525252`), AMD, Accenture, VSP, Siemens, Intel, Hulu in black at 67% opacity.
4. **Acquisition**: label "Acquisition"; H2 "See where your audience comes from."; 2×2 panels:
   - *Traffic trends*: "Compare visitors, pageviews, and time on site. Narrow the report by country, device, or campaign." Mock: "Visitors · June 1 – 30", 24,892 + `↗ 18.6%` badge, area chart with hover tooltip "Jun 12 **1,040**".
   - *Referrers and campaigns*: "Find the sites that send you the most traffic. Use UTM tags to tell one newsletter or social post from another." Mock "Top referrers": share-bar rows Google 10,254 41.2% · Direct 6,842 27.5% · GitHub 4,206 16.9% · X 2,150 8.6% · Reddit 1,440 5.8% (row recipe in §6).
   - *Organic search*: "See which Google searches bring people to your site. Look for queries that rank well but get few clicks." Mock "Search Console" table: Query/Position/Clicks; northstar 1.0 3,106 (highlighted blue row) · project planner 3.4 954 · team calendar 5.7 608 · planning app 2.1 142. Table: 13px, th 12px `#737373` weight 400, cells `padding: 11px 8px`, `border-bottom: 1px solid #e5e5e5`, right-aligned numbers.
   - *Ad performance*: "Compare the cost of a conversion across Google Ads campaigns to see where your budget goes furthest." Mock "Google Ads · Cost per conversion": Brand $12, Product search $18, Retargeting $29, Display $36, each with an 8px bar (track `#eff1f5`, radius 4px, blue fill).
5. **Behavior**: H2 "Find out how people use your site."
   - *Session replay*: "Watch a visit unfold. See where someone paused, changed plans, or clicked a button more than once." Mock browser page with 3 pricing cards ($0/$19/$49), cursor path, playback bar (4px, blue progress) and `0:08`.
   - *Live events*: "Follow actions as they happen, from a demo play to a trial signup. See which page or product each event involved." Feed rows 53px: Click / View pricing · Play video / Product demo · Sign up / Free trial · Purchase / Pro plan · Pageview / /features; "● Realtime".
   - *Heatmaps*: "See where clicks cluster on a page. Find out which plan draws the most interest and which buttons go unnoticed." Same pricing mock with radial-gradient blobs; legend "Fewer clicks ▬ More clicks".
   - *User journeys*: "Follow the paths people take through your site. See how often visitors read the docs before signing up." Purple (`#8854e9`) sankey: /home → /pricing, /docs → Sign up; header "Sessions 32,640 ↗12.8% · Jun 1 – 30".
6. **Conversion**: H2 "See which steps cost you customers."
   - *Funnels*: "Choose the pages or events that lead to a purchase. Measure the share of visitors who complete each step." Checkout funnel: Landing page 10,000 100% · View product 7,420 74.2% · Checkout 4,510 45.1% · Purchase 2,480 24.8%; bars 12px, track `#edf3ff`, radius 5px.
   - *Retention*: "Group visitors by their first visit. Compare how often each group comes back in the days after a launch." Cohort grid `1.3fr repeat(6,1fr)`, gap 4px, cells min-height 30px, radius 4px, 12px text, D1–D6 × Jun 1–6.
   - *Conversion goals*: "Choose a page or event as a goal. See what share of visitors start a trial, subscribe, or place an order." Three rings (stroke 8px, track `#eef1f7`, round caps, rotated -90°): Start trial 32.9% · Subscribe 18.5% · Purchase 10%.
   - *Visitor segments*: "Compare checkout completion across devices. A gap between desktop and mobile can tell you where to investigate." Grouped bars May (`#d4e3ff`) vs June (blue), Desktop 58% · Mobile 42% · Tablet 45%, bars radius `5px 5px 0 0`, plot 162px.
7. **Revenue** (green tone `#089674`): H2 "Know what your traffic is worth."
   - *Revenue trends*: "Attach a value to a purchase event. Follow daily sales and see how this month compares with last month." "Total revenue $48,510 ↗22.4%", 30 bars (`rx 3`, opacity .62, hovered bar full), dashed gridlines `stroke: var(--rule); stroke-dasharray: 4 4`, y-axis $0–$3k, tooltip "Jun 20 **$1,990**".
   - *Payment integrations*: "Sync payments and refunds from Stripe, Paddle, and other providers with Umami Cloud every hour." Rows: Stripe "Pro plan · Google · +$19", Paddle "Team plan · Direct · +$49", "✓ Synced".
   - *Sales by channel*: "Compare each channel's share of sales…" Organic search $19,405 40.0% · Direct $13,228 27.3% · Referral $8,970 18.5% · Email $4,762 9.8% · Social $2,145 4.4%.
   - *Landing page value*: "Compare visits with sales by entry page. A page with less traffic can bring in more revenue." Entry pages: / 12,025 $16,820 · /blog 8,572 $5,306 · /pricing 5,137 $14,412 · /teams 4,082 $8,235.
8. **Umami MCP** (wide panel, mock left, copy right): H2 "Ask your AI agent." "Connect Umami to Claude, ChatGPT, or Cursor. Ask what changed on your site and get answers from your own analytics." Link "Explore Umami MCP ↗". Chat: user bubble (bg `#e5e5e5`, radius `20px 20px 5px`, `padding: 12px 17px`, right-aligned) "Which channel earned the most in June?"; answer card (white window) "✦ Umami MCP / Organic search brought in **$19,405**, about 40% of your revenue." + 4-segment share bar. Two panels below: "Investigate a traffic spike" (GitHub sent **842 visitors**… + sparkline) and "Find a drop in a funnel" (**2,910 shoppers** left… + drop bar 60.8%).
9. **Privacy** (black panel, centered, `padding: 5% 4% 4%`): H2 "Privacy by default." sub "Understand your audience while respecting their privacy." (18px `#d4d4d4`); 3 cards left-aligned with green lucide icons (cookie, shield-check, lock; `stroke-width 1.5`, `margin-bottom: 50px`): No tracking cookies / Anonymous by design / Your data stays yours; link "Privacy policy ↗" (white).
10. **Open source**: wide panel: H2 "Built in the open." "Explore the code, contribute a feature, or run Umami yourself. Join the community building Umami on GitHub." "View on GitHub ↗"; stats `dl` 3 columns with `1px #d4d4d4` dividers: 35M+ Downloads · 40K+ GitHub stars · 450+ Contributors. Then 2 panels "Umami Cloud" / "Self-hosted", each a 3-node path diagram (56px icon tiles radius 15px, animated connectors): Your website → Umami Cloud → Managed database / Your website → Umami app → Your database.
11. **CTA band**: centered row, "Try Umami now." (60px/800) + black pill "Get started for free" (38px).
12. **Footer**.

---

## 4. Components (marketing)

- **Navbar**: `<header class="site-header fixed top-0 inset-x-0 z-[1000] flex items-center border-b border-transparent backdrop-blur-xl backdrop-saturate-[180%]">`, height 58px, bg `color-mix(in srgb, #fafafa 91%, transparent)` (computed `blur(24px) saturate(1.8)`), border turns `#e5e5e5` after scroll. Left: 25px logo mark (black half-filled circle) + "umami" 22px/700/-.055em. Center (`md:flex`): triggers "Product ⌄", "Use Cases ⌄", "Resources ⌄", links "Docs", "Pricing": `h-9 px-2.5 py-1.5 rounded-lg text-sm font-medium hover:bg-muted`, chevron 12px. Right: GitHub icon + "**40K**" (`lg:inline-flex`, ghost), "Log in" (ghost pill, `h-10 px-4`), "Sign up" (black pill, forced `height: 35px; padding-inline: 16px`). Mobile: 40px `rounded-xl` hamburger opens a dialog.
- **Mega menu** (Product): popup 800px wide, `rounded-lg bg-popover` (computed radius 6px, white), `box-shadow: 0 0 0 1px color-mix(#0a0a0a 10%), 0 1px 3px 0 #0000001a, 0 1px 2px -1px #0000001a` (ring-1 foreground/10 + shadow), content `p-1` → `flex gap-2 p-2`; positioner animates `top/left` 0.35s. Left `grid-cols-2 w-[560px] gap-0.5` items (`p-2 gap-2 rounded-md`, hover `bg-muted`) = 16px lucide icon + title 14px/500 + description `text-[13px] text-font-muted` (#525252) (Platform "Explore everything Umami can do.", Product analytics "Events, funnels, journeys, and retention.", MCP "Query your analytics from AI tools.", Integrations "Search, ads, and payments in Umami Cloud.", Cloud "Managed hosting with zero maintenance."); right column (`min-w-52`) "COMPARE" eyebrow (`px-2 pt-1.5 pb-1 text-[12px] font-semibold uppercase tracking-wide text-font-muted` = 12px/600, +0.3px, `#525252`) with "vs Google Analytics / Plausible / Matomo / Mixpanel / PostHog / Amplitude" and "All comparisons →".
- **Buttons** (base: `inline-flex items-center justify-center gap-2 rounded-full font-medium tracking-[-0.025em] transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-primary/30`):
  - Primary: `bg-primary text-primary-foreground hover:bg-primary/90` → `#0a0a0a` / `#fafafa`, `h-10 px-4 text-sm` (header 35px, hero/CTA 38px with `border: 1px solid #0a0a0a`, `gap: 6px`).
  - Secondary (pricing): `border border-border bg-white text-font hover:bg-base-2` → white, 1px `#e5e5e5`, hover `#f9f9f9`.
  - Ghost: `bg-transparent hover:bg-base-2`.
  - Text link with arrow: 14px/500, `gap: 5px`, `lucide-arrow-up-right`, hover underline offset 4px.
- **Cards**: flat, no shadow, no border: `bg #f5f5f5; border-radius: 28px`. Hoverable variant goes `#e5e5e5`. Depth only comes from the white mock windows inside (15px radius + soft shadow).
- **Section label** (signature divider): `display:grid; grid-template-columns: fit-content(100%) 1fr; row-gap: 21px; padding-bottom: 24px; 14px #737373`, `::before` 1px `#0a0a0a` line exactly as wide as the label text, `::after` 1px `#e5e5e5` line filling the rest, both on row 1; the text sits under them.
- **Badges/pills**: "Most popular": `absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-600 px-3 py-1 text-xs leading-[14px] font-semibold text-white` (`#155dfc`). Change badge: 12px, `padding: 2px 5px`, radius 5px, `#0d875b` on `#edf9f3`, `↗` 14px icon.
- **Pricing**: H1 "Pricing"; `grid gap-4 md:grid-cols-2 xl:grid-cols-4`; card `flex flex-col rounded-[var(--panel-radius)] bg-neutral-100 p-6`; featured Pro `bg-white ring-1 ring-blue-300`. Inside: `.card-title` name, price `$20` 40px + "/ month" 14px muted, full-width CTA `h-10 text-base` (Hobby "Get started" white, Pro/Business "Try 14-day free trial" black, Enterprise "Contact us" white), then `mt-8 border-t pt-6` "Everything in Hobby, plus:" 14px/500 and `ul gap-2 text-sm` with check icons. Compare table: `table-layout: fixed`, sticky `thead` at `top: 58px` bg `#fafafa`, group rows ("Data", "Analytics") `bg-neutral-100 px-6 py-4 text-sm font-medium`, rows `py-3`, Pro column `bg-neutral-50`, row hover `bg-neutral-100`, outer border `#e5e5e5` with 28px top/bottom corners, ✓ `size-[18px]` stroke 2.5, "–" `text-neutral-400`.
- **FAQ**: "Frequently asked questions" (section-title). Rows `border-b border-border`, trigger `py-4 md:py-5 text-base font-medium tracking-tight leading-[1.4]` + `chevron-right` 16px; answer `pb-5 leading-[1.6] max-w-[72ch] text-font-muted`, height animates.
- **Testimonials**: none on the homepage (social proof = logo strip + GitHub stats).
- **Footer**: `py-8 border-t text-sm`, container 1200px; grid `md:grid-cols-[1fr_minmax(auto,200px)_minmax(auto,200px)_auto]` gap-x 32 gap-y 24 pt-6: logo | Product (Platform, Product analytics, MCP, Integrations, Pricing, Use Cases, Compare, Cloud) | Resources (Blog, Documentation, Guides, API Reference, Release Notes, Community) | Company (Contact, Privacy, Terms, DPA, Subprocessors, Security); headings 14px/500, links `gap-3` `hover:text-primary`. Bottom row: social icons 20px muted (GitHub, Discord, X, LinkedIn) + "© 2026 Umami Software, Inc." `#525252`.

---

## 5. Product app UI

### 5.1 Styling system and token files
- `src/app/layout.tsx`: Inter via `next/font/google` (`subsets: ['latin'], display: 'swap', variable: '--font-inter'`); imports `@umami/react-zen/styles.full.css` then `src/app/global.css`. `theme-color` `#fafafa` light / `#2f2f2f` dark.
- `src/app/global.css`: `--zen-font-family: var(--font-inter)`; **primary overridden to `oklch(62.3% 0.214 259.815)`** (Tailwind blue-500; conv. `#2b7fff`, Tailwind hex fallback `#3080ff`), `--zen-primary-fg: oklch(98.5% 0 0)` (#fafafa); `body { font-size: .875rem; background: var(--zen-surface-raised); color: var(--zen-fg) }`.
- `@umami/react-zen/styles.css` (theme.css), light → dark:

| Token | Light | Dark |
|---|---|---|
| `--zen-surface` | `#ffffff` | palette-900 `#171717` |
| `--zen-surface-raised` (page bg) | palette-50 `#fafafa` | palette-800 `#262626` |
| `--zen-surface-sunken` (hover/selected) | palette-100 `#f5f5f5` | `#262626` |
| `--zen-surface-inverted` | `#171717` | `#f5f5f5` |
| `--zen-fg` / `-muted` / `-disabled` | `#171717` / `#737373` / `#a1a1a1` | `#f5f5f5` / `#a1a1a1` / `#737373` |
| `--zen-border` / `-muted` / `-strong` | `#d4d4d4` / `#e5e5e5` / `#a1a1a1` | `#404040` / oklch(.309 0 0) conv. `#303030` / `#525252` |
| `--zen-interactive-bg` / `-hover` / `-pressed` | `#f5f5f5` / `#e5e5e5` / `#d4d4d4` | `#262626` / `#404040` / `#525252` |
| `--zen-focus-ring` | `#a1a1a1` | `#737373` |
| `--zen-status-success` / `-bg` / `-fg` | oklch(.723 .219 149.579) conv. `#00c950` / `#f0fdf4` / `#0d542b` | bg = success @ 20% |
| `--zen-status-error` / `-bg` / `-fg` | oklch(.637 .237 25.331) conv. `#fb2c36` / `#fef2f2` / `#82181a` | bg = error @ 20% |
| `--zen-status-warning` / `-info` | conv. `#f0b100` / `#2b7fff` (info-bg `#eff6ff`) | |
| `--zen-radius` | `.375rem` (6px), used by every `borderRadius` prop | |
| `--zen-shadow` | `0 4px 6px -1px rgb(0 0 0 / .1), 0 2px 4px -2px rgb(0 0 0 / .1)` | |
| `--zen-padding-x/-y`, `--zen-gap` | `.75rem` / `.5rem`, `.75rem` (prop `gap` = 12px) | |

Palettes switchable via `[data-palette=neutral|slate|gray|zinc|stone]`; dark via `[data-theme=dark]`.
- Chart colors (`src/lib/constants.ts`): `THEME_COLORS.light = { primary: '#2680eb', text: '#838383', line: '#d9d9d9', fill: '#f9f9f9' }`, dark `{ primary: '#2680eb', text: '#7b7b7b', line: '#3a3a3a', fill: '#191919' }`. `CHART_COLORS = ['#2680eb','#9256d9','#44b556','#e68619','#e34850','#f7bd12','#01bad7','#6734bc','#89c541','#ffc301','#ec1562','#ffec16']`. Compare lines `#8601B0` (views prev) and `#f15bb5` (visitors prev).
- Zen components (Tailwind classes): Button base `inline-flex h-9 px-4 py-2 text-sm font-medium rounded border border-transparent gap-2`, `[&_svg]:size-4`; variants default `bg-interactive hover:bg-interactive-hover`, primary `bg-primary text-primary-fg hover:opacity-90`, outline `bg-surface border-edge shadow-xs hover:border-edge-strong`, quiet `bg-transparent hover:bg-interactive`, danger `bg-status-error text-white`; sizes xs h-6, sm h-8, md h-9, lg h-10, xl h-11. Inputs `h-9 rounded border border-edge bg-surface shadow-xs`, focus `ring-[3px] ring-focus-ring/50`. Heading default `text-2xl font-semibold tracking-tight`. Tabs (line variant) `TabList gap-6 border-b border-edge`, Tab `py-2 text-sm text-fg-muted hover:text-fg data-active:text-fg`, indicator `h-0.5 bg-primary` sliding 200ms. StatusLight = 8px round dot in a 12px box + `gap-2 text-sm`. ProgressBar track `h-2 rounded-full bg-interactive`, indicator `bg-primary`.

**Live Cloud tokens** (newer shadcn build): `--background #fff`, `--foreground #0a0a0a`, `--card #fff`, `--primary #171717`, `--muted #f5f5f5`, `--muted-foreground #737373`, `--border/--input #e5e5e5`, `--ring #a1a1a1`, `--radius .625rem` (cards `rounded-lg` = 10px), `--success #00a544`, `--warning #dd7400`, `--info #155dfc`, `--destructive #e40014`; page bg `#f5f5f5`; data blue `rgba(43,127,255,α)` (= #2b7fff).

### 5.2 App shell (`src/app/(main)/App.tsx`, `SideNav.tsx`, `TopNav.tsx`)
- Grid `columns: { base: '1fr', lg: 'auto 1fr' }`, `height: screen`. Mobile (<lg): top row with `MobileNav` (hamburger → drawer).
- **SideNav (repo)**: floating card, `bg surface (#fff), border 1px #d4d4d4, radius 6px, padding 8px, margin 8px`, `width: 240px` / collapsed `60px`, `transition: width .2s ease-in-out`. Header row: logo + "umami" bold + `PanelLeft` toggle (state in `useGlobalState('sidenav-collapsed')`). Items: `minHeight 36px, radius 6px, hover + selected bg #f5f5f5, selected label bold`, icon+label with `--zen-padding`. Collapsed: icon only, `Tooltip placement="right"`. Scroll area with fade indicators; `UserButton` pinned bottom.
- **SideNav (live Cloud)**: fixed full-height column `width 240px, border-right 1px #e5e5e5, padding 12px`, same bg as page; items `h-40px rounded-lg(10px)`, inner `px-3 py-2 gap-2 text-sm`, `hover:bg-muted`; section labels 14px/700 (Traffic, Behavior, Growth, Monitoring); Events/Sessions have a `›` chevron for sub-pages; footer icon buttons: theme, language, settings.
- Website nav groups (`useWebsiteNavItems.tsx`): ← Back; **Traffic**: Overview (Eye), Events (Lightning), Sessions (User), Compare, Breakdown (Sheet), Search console*; **Behavior**: Goals (Target), Funnels, Journeys (Path), Retention (Magnet), Replays (Video), Heatmaps (Flame); **Audience**: Segments (ChartPie), Cohorts (UserPlus); **Growth**: Ads*, UTM (Tag), Revenue (Money), Attribution (Network); **Monitoring**: Realtime (Clock), Performance (Gauge), Errors (Bug). (*cloud only)
- **TopNav**: `position: sticky; top: 0; z-index: 100; padding: 8px 20px 8px 12px; bg: surface-raised`; content = TeamsButton │ WebsiteSelect (200px); a 16px `linear-gradient(to bottom, var(--zen-surface-raised), transparent)` fade hangs below it.
- **PageBody**: `max-width: 1320px; margin: 0 auto; padding-inline: 12px (md 24px); padding-bottom: 24px; min-height: 100vh`.
- **PageHeader**: `grid md:1fr 1fr; padding-block: 24px; margin-bottom: 24px; border-bottom: 1px`; left: favicon (muted md icon) + title `text-3xl` (30px/36px) semibold, tracking -0.025em (`lg`/`2xl` at smaller breakpoints); right: `● 31 Online` (8px green dot, 14px/500, links to realtime) + Edit button.
- **Controls row** (`WebsiteControls.tsx`): grid `md: auto 1fr`; left "≡ Filter" outline button (36px, radius 6px, white, 1px border, `padding: 0 10px`); right: ‹ › outline icon buttons (offset by one period, › disabled at present) + date Select (200px) + optional "VS" compare select. Active filters render below as a `FilterBar` (bg surface-sunken) of chips: `field` bold in primary color + operator muted + value, with ✕, plus "Save segment" and "Clear all".

### 5.3 Signature screens

**A. Website overview** (`websites/[websiteId]/WebsitePage.tsx`). Column gap 12px: Controls → MetricsBar → chart Panel → WebsitePanels.
- *MetricsBar* (`components/metrics/MetricsBar.tsx`, `MetricCard.tsx`, `ChangeLabel.tsx`): one bordered white box (radius 6px live 10px, overflow hidden), `grid-template-columns: repeat(auto-fit, minmax(160px, 1fr))`, cells joined by `border-right + border-bottom 1px` with grid `margin: 0 -1px -1px 0` so outer edges clip. Cell: `padding: 16px 24px; gap: 8px`; label 14px (repo bold; live 500 `#737373`); value `text-4xl` 36px/40px **700**, numbers animate with `motion` springs (`stiffness 170, damping 26`) and short format (8.36k); change pill: repo `padding 4px 8px`, color/bg `--zen-status-success`/`-success-bg` or error, arrow rotated -90° (up) / 90° (down); live `h-5 rounded-4xl px-2 py-0.5 text-xs font-medium gap-1`, bg `color-mix(in oklab, var(--success) 10%, transparent)`, text `#00a544` (red equivalents for drops). `reverseColors` on Bounce rate (down = green). Cards: Visitors, Visits, Views, Bounce rate, Visit duration (`57s`, `4m 02s`). Clickable variant: `inset 0 -2px 0 var(--zen-primary)` when selected.
- *Chart Panel*: `Panel` = `padding: 24px (x 12px mobile); border; radius; bg surface; min-height 520px`; top-right `UnitFilter` (hour/day/month) in repo, bar/line toggle in live; `PageviewsChart` 400px tall; centered legend "● Visitors ● Views" (8px dots, 14px text, click to hide); "Notes" outline button (annotations) right of legend.
- *WebsitePanels*: `Grid gap 12px`; `GridRow layout="two"` = `md: repeat(auto-fill, minmax(560px, 1fr))`, rows `min-height 570px`: Pages (tabs Path / URL / Entry page / Exit page) | Sources (Referrers / Channels); Environment (Browsers / OS / Devices) | Location (Countries / Regions / Cities); `two-one`: World map (span 2) | Traffic (weekly heatmap, toggle Visitors/Views). Panel heading `text-2xl` repo; live 16px/600 with segmented tabs on the right of the same row.
- *Metric table rows*: repo `ListTable.tsx`: header grid `1fr 100px` (title bold, metric bold centered); rows grid `1fr 50px 50px`, height 30px, `padding-left: 8px`, radius 6px, hover `#f5f5f5`, count bold, percent cell `border-left: 1px #a1a1a1` muted `padding-left: 12px`; top 10 + centered "More ⤢" link that opens an expanded modal table. Live: shadcn `<table>` `rounded-lg border bg-card`, head row 40px `bg-muted/50` with "Path … Visitors", body rows 37px `border-b hover:bg-muted/50`, columns `1fr 136px 88px`; cell 2 = 68px share bar (`h-1.5 rounded-full bg-muted`, fill `bg-primary` = `lab(54.17 13.34 -74.68)` #3080ff, width = pct) + `gap 12px` + pct 14px `#737373 tabular-nums min-w-40`; cell 3 = `border-l border-input pl-3` count 14px **700** tabular-nums. Labels carry favicons (referrers), browser/OS logos, flag icons (countries), and are filter links. Footer "More →".
- *World map*: `react-simple-maps`; countries with data `colord('#2680eb').lighten(0.4 * (1 - pct/100))`, no data `#f9f9f9`, stroke `#2680eb`, hover fill primary; tooltip `rgba(0,0,0,.8)` white. Live: stroke `#2b7fff`, no-data `#fafafa`, low `#f7faff`.
- *Weekly traffic*: 7 rows (Sun–Sat) × 24 hour columns; repo = 16px circles (track surface-raised, fill primary with `opacity: pct; transform: scale(pct)`); live = rounded rectangles + bold row total right, x labels 12am/6am/12pm/6pm/11pm.

**B. Realtime** (`realtime/RealtimePage.tsx`, refetch every 10s, last 30 min): MetricsBar (Views, Visitors, Events, Countries; no change pills) → Panel with per-minute PageviewsChart → Panel "Activity": search field + segmented filter All / Views / Visitors / Events; virtualized rows 50px (max list 500px): 32px dicebear avatar seeded by sessionId with green StatusLight if active in last 5 min, time (`pp`), icon (Eye/User/Lightning) and rich text ("**get-started-button** on /", "Visitor from **Germany** using **Chrome** on **macOS** **desktop**") → two-col Paths | Referrers → one-two Countries | World map.

**C. Events** (`events/EventsPage.tsx`): MetricsBar (Visitors, Visits, Events, Unique events) → stacked bar chart, one dataset per event name, color picked from `CHART_COLORS` by a hash of the name (bg alpha .6, border alpha .7), wrapping legend of colored dots → events table + event properties.

**D. Funnels / Goals / Journeys / Retention** (`(reports)/*`):
- List view (live): search + table/grid view toggle; table columns Name (underlined link) | Steps (count badge 24px circle + chips `rounded-full bg-muted px-2` with 👁 path or ⚡ event icon, separated by →) | Visitors `x / y` | Conversion rate (80px progress bar + %). "Strict order" outline badge. "N records" footer.
- Funnel detail (`funnels/Funnel.tsx`): per step `grid auto 1fr gap 24px`: 40px circle `bg #f5f5f5` with step number bold + 2px vertical connector; row 1 muted "Viewed page"/"Triggered event" + "Conversion rate"; row 2 icon + value, right: red ChangeLabel `-dropped` + User icon + "7,420 visitors"; row 3 ProgressBar (8px, track `#f5f5f5`, primary fill) + `text-4xl` bold % (min-width 90px). Plus `ConversionChart` line (`CHART_COLORS[0]` alpha .8, width 2, tension .3, point radius 2, 320px).
- Goal: name 18px bold + Maximize/Edit; value = converted / total with progress.
- Journey (`journeys/Journey.module.css`): controls Steps (3–7) / Start step / End step selects; columns `gap: 100px`; column header 50px circle `bg #171717 color #fff 16px/700` + "9.21k visitors" 16px/600 lowercase; nodes `300×60px, padding 10px 20px, radius 5px, bg #f5f5f5`, hover `#e5e5e5`, selected inverted (#171717), on-path primary; connectors `3px solid var(--zen-border-strong)` with rounded elbows, 14px end dots; segmented filter All / Views / Events + fullscreen.
- Retention (`retention/Retention.tsx`): grid `120px repeat(10, 100px)`, gap 4px; date + visitors in first col; cells `100×100px radius 6px bg surface-raised`, filled `color-mix(in srgb, var(--zen-primary) ${round(sqrt(pct/max)*60)}%, var(--zen-surface-raised))`, text "45.00%".

**E. Date-range picker** (`components/input/DateFilter.tsx`, `WebsiteDateFilter.tsx`, `metrics/DatePickerForm.tsx`): Select trigger 200px, 36px, white, 1px `#e5e5e5`, radius 6px, `padding: 8px 8px 8px 10px`, chevron-down. Menu (live: width = trigger 200px, `rounded-md` 8px, white, `p-1`, `box-shadow: 0 0 0 1px color-mix(#0a0a0a 10%), 0 4px 6px -1px #0000001a, 0 2px 4px -2px #0000001a`): Today · Last 24 hours ─ This week · Last 7 days ─ This month · Last 30 days · Last 90 days · This year ─ Last 6 months · Last 12 months ─ All time ─ Custom range (12 options, 1px separators); items `h-8 py-1.5 pl-2 pr-8 text-sm rounded-[6px]`, selected/focused `bg #f5f5f5` text `#171717` + ✓ at right. URL values: `0day, 24hour, 0week, 7day, 0month, 30day, 90day, 0year, 6month, 12month, all, range:<startMs>:<endMs>`, `offset` param for ‹ ›, `compare=prev|yoy`. Custom range opens a modal: ToggleGroup "Single day / Date range" + Calendar(s), min 2000-01-01, buttons "Cancel" / "Apply" (Apply disabled for invalid or out-of-range dates). Fullscreen sheet on mobile.

### 5.4 Charts (exact styling)
- **Repo: Chart.js 4** (`components/charts/Chart.tsx`, `BarChart.tsx`, `metrics/PageviewsChart.tsx`, `lib/colors.ts`). `ChartJS.defaults.font.family = 'Inter'`; `responsive, maintainAspectRatio: false`; animation 300ms (`DEFAULT_ANIMATION_DURATION`), resize/active 0; built-in legend and tooltip disabled. Datasets: **Visitors** `type bar, order 3, bg rgba(38,128,235,.6), border rgba(38,128,235,.9), hoverBg .9, hoverBorder 1.0`; **Views** `order 4, bg .4, border .7, hoverBg .7, hoverBorder 1.0`; both `borderWidth 1, barPercentage .9, categoryPercentage .9`. X: `type timeseries, stacked: true` (so the two bars overlap in one slot: Views behind, Visitors in front), `offset true`, `grid.display false`, border `#d9d9d9`, ticks `#838383`, `maxRotation 0`. Y: `beginAtZero, stacked false`, grid + border `#d9d9d9`, ticks `#838383` with short-number labels. Tooltip = custom floating div: `bg rgba(0,0,0,.8); color #fff; border-radius 5.25px; padding 14px; gap 10.5px`; title 12.25px/17.5px (e.g. "Thursday, June 12, 2026"); value row = StatusLight dot in dataset color + "1,040 Visitors". Bars are clickable to drill into that bucket (`useBarDrillDown`); annotation markers sit on the x-axis. Dark: line `#3a3a3a`, text `#7b7b7b`.
- **Live Cloud: Recharts** `recharts-surface`, height 400: bars Views `fill rgba(43,127,255,.4) stroke rgba(43,127,255,.7)`, Visitors `fill .6 stroke .9`, stroke-width 1, radius 0 (34px wide at 24 buckets); horizontal grid only, `stroke: color-mix(var(--border) 50%)` (#e5e5e5 @50%); axis ticks 12px `#666`; hovered bucket gets a light-gray full-height band and darker bars. Tooltip: `grid min-w-32 gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl` (shadow `0 20px 25px -5px rgb(0 0 0/.1), 0 8px 10px -6px rgb(0 0 0/.1)`), title `font-medium` "1:00 PM - Dec 18, 2026", rows: 10×10 swatch radius 2px + muted label + `font-mono font-medium tabular-nums` value. Bar/line toggle (segmented, top-right). Legend dots 8px `rgba(43,127,255,.8)` / `.6`.

### 5.5 Core data objects (`prisma/schema.prisma`) for mock data
- **Website** `{ id, name ("umami.is"), domain, teamId, userId, createdAt, recorderEnabled }`
- **Session** `{ id, websiteId, browser ("chrome"), os ("Mac OS"), device ("desktop|mobile|tablet|laptop"), screen ("1920x1080"), language ("en-US"), country ("US"), region ("US-CA"), city, distinctId, createdAt }`
- **WebsiteEvent** `{ id, websiteId, sessionId, visitId, createdAt, urlPath, urlQuery, pageTitle, hostname, referrerDomain, referrerPath, utmSource/Medium/Campaign/Content/Term, gclid/fbclid/msclkid/ttclid/li_fat_id/twclid, eventType (1 pageview, 2 custom), eventName, tag, lcp, inp, cls, fcp, ttfb }`
- **EventData / SessionData** `{ dataKey, stringValue | numberValue | dateValue, dataType }` (event properties / identify traits)
- **Revenue** `{ websiteId, sessionId, eventId, eventName, currency, revenue, createdAt }`
- **Report** `{ id, websiteId, type ("funnel"|"goal"|"journey"|"retention"|"utm"|"revenue"|"attribution"|"breakdown"), name, description, parameters: Json }` e.g. funnel `{ steps: [{type:'path',value:'/'},{type:'event',value:'signup-button-header'}], window: 60, strict }`, goal `{ type: 'path'|'event', value }`.
- **Segment** `{ type ("segment"|"cohort"), name, parameters }`, **Annotation** `{ date, allDay, note }`, **Board** (custom dashboards), **Link** `{ name, url, slug }`, **Pixel**, **Team/TeamUser**, **User** `{ username, role, displayName }`.
- API shapes: stats `{ pageviews, visitors, visits, bounces, totaltime, comparison:{…same} }`; pageviews `{ pageviews:[{x: date, y}], sessions:[{x, y}] }`; metrics `[{ x: label, y: count }]` → `percentFilter` adds `z` (percent); realtime `{ countries, urls, referrers, events[], series:{views, visitors}, totals:{views, visitors, events, countries}, timestamp }`.

### 5.6 UX patterns worth noting
- Everything is a URL param (`date`, `unit`, `compare`, `offset`, filters `path=eq./pricing`, `view=<type>` for expanded tables), so every view is shareable; public share links render the same dashboard read-only.
- Click any table label to add it as a filter; filters stack as chips and can be saved as a Segment.
- Bar drill-down: click a day bar to zoom to that day (touch: first tap shows tooltip, second drills).
- Animated numbers (spring) on every metric and table count; `useReducedMotion` jumps instead.
- Collapsible sidebar with tooltips, `OverlayScrollArea` with scroll-fade indicators, sticky blurred top bar.
- Empty state: centered muted "No data available" (min-height 70px). Loading: `LoadingPanel` with min-heights (136px metrics, 400px tables) to avoid layout shift.
- No command palette and no global keyboard shortcuts (only Escape handling and replay player keys).
- Annotations: notes pinned to chart dates; "Notes" button lists them.

---

## 6. Best elements to borrow

### Marketing site

1. **Live HTML product "scenes" instead of screenshots.** Every feature panel holds a real-DOM mock (charts in inline SVG, tables, chips) that animates only when in view and freezes under reduced motion. It reads as the real product, stays crisp at any size, and can share components with the MRKT app. Recipe: panel `rounded-[28px] bg-neutral-100 pt-[30px] px-[30px] flex flex-col overflow-hidden` → title `text-[26px] font-medium tracking-[-0.043em] leading-[1.17]` → copy `mt-3 mb-9 max-w-[28em] text-base leading-[1.48] tracking-[-0.019em] text-neutral-600` → preview `mt-auto h-[282px]` containing a window `bg-white rounded-[15px] border border-[#1010100a] p-[21px_23px_24px] shadow-[0_10px_28px_-6px_#1112180d,0_2px_6px_#00000005]` that is cut off by the panel's bottom edge. Toggle `data-playing` with an IntersectionObserver; CSS: `[data-playing=false] * {animation-play-state: paused}`.
2. **Monochrome brand + one data blue.** All chrome is neutral (`#fafafa` page, `#f5f5f5` panels, `#0a0a0a` ink and buttons); color only appears inside data (`#4184fa`, green `#089674` for revenue, purple `#8854e9` for journeys). It makes the product mocks pop and is easy to theme per MRKT module (give each module one `--tone`).
3. **Section label with a two-tone rule.** `grid grid-cols-[fit-content(100%)_1fr] gap-y-[21px] pb-6 text-sm text-neutral-500` with `before:content-[''] before:h-px before:bg-neutral-950 before:row-start-1` and `after:content-[''] after:h-px after:bg-neutral-200 after:row-start-1`; the text sits under the black segment. Follow with H2 `text-[clamp(34px,3.05vw,45px)] font-medium tracking-[-0.051em] leading-[1.1] mt-0.5 mb-[42px]`.
4. **Split hero with a demo directly under it.** Grid `grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)] gap-x-[6%] pt-[clamp(58px,5.2vw,86px)] pb-[74px]`; eyebrow row (`<b>` + 1px divider + descriptor), H1 70px/500/-0.061em/1.02, lead on the right with a darker 450-weight first sentence, single black pill CTA (`h-[38px] px-4 rounded-full bg-neutral-950 text-neutral-50 text-sm font-medium tracking-[-0.025em] hover:-translate-y-0.5 transition-transform duration-[180ms]`). Then a `rounded-[28px] bg-neutral-100 p-[2.6%] pb-0 max-h-[615px] overflow-hidden` stage with the dashboard mock and a one-line centered caption (15px `#737373`, `mt-[22px]`).
5. **Animated filter demo in the hero mock.** A fake cursor (lucide `mouse-pointer-2`, `fill #151515`, drop-shadow) moves from the chart to the "google.com" result tile, a 38px ripple (`border 2px #4184fa; bg #4184fa33`) fires, the tile and the filter chip turn blue (`bg #eff5ff; border #b4d2ff; text #235ec9`) and the 5 metrics swap. It shows the core interaction (click to filter) in 4.5 seconds without video.
6. **Dark "principles" panel as the one contrast break.** `rounded-[28px] bg-neutral-950 text-white text-center px-[4%] pt-[5%] pb-[4%]`, sub 18px `#d4d4d4`, three left-aligned cards `rounded-[28px] bg-neutral-900 border border-neutral-800 p-[30px]` with a 24px green-400 icon (`stroke-width 1.5`, `mb-[50px]`), 21px titles, 15px copy. Use for MRKT's privacy/ownership message.

### Product app

7. **Joined metric strip with change pills.** One card, cells separated by hairlines, no per-card shadows. Recipe: `rounded-[10px] border border-neutral-200 bg-white overflow-hidden` > `grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] -mr-px -mb-px` > cell `flex flex-col gap-2 px-6 py-4 border-r border-b border-neutral-200`: label `text-sm font-medium text-neutral-500`, value `text-4xl font-bold leading-10` (short format, spring-animated `stiffness 170, damping 26`), pill `inline-flex h-5 items-center gap-1 rounded-full px-2 text-xs font-medium` green `text-[#00a544] bg-[#00a544]/10` with ↑ or red `text-[#e40014] bg-[#e40014]/10` with ↓; invert colors for "lower is better" metrics (bounce rate, cost).
8. **Overlapping two-series bar chart.** Views and Visitors share one bar slot (x stacked, y not): Views `rgba(43,127,255,.4)` fill / `.7` stroke behind, Visitors `.6` / `.9` in front, stroke 1px, `barPercentage .9`, no vertical gridlines, horizontal grid `#e5e5e5` at 50%, ticks 12px `#666`, height 400px. It shows both totals and the ratio in one glance. Tooltip: white `rounded-[10px] border border-neutral-200/50 px-2.5 py-1.5 text-xs shadow-xl`, bold date title, rows with 10px swatches and mono tabular values. Add bar click to drill into that period and a bar/line toggle.
9. **Metric table with share bars.** Panel heading (16px/600, tracking -0.4px) and a segmented tab group on one row (`inline-flex rounded-[10px] bg-[#eaeaea] p-px`, items `h-[30px] px-2 text-xs font-medium rounded-lg text-neutral-950/60`, active text `#0a0a0a` over a sliding indicator span `absolute rounded-lg border border-neutral-200 bg-white shadow-[0_1px_2px_0_#0000000d]` that transitions `translate,width`). Table `rounded-[10px] border bg-white`, head `h-10 bg-neutral-100/50 border-b text-sm font-medium` ("Path … Visitors"), rows `h-[37px] grid grid-cols-[1fr_136px_88px] border-b hover:bg-neutral-100/50 pl-4 pr-4`: label (favicon/flag/logo 16px + text, clickable to filter) | `w-[68px] h-1.5 rounded-full bg-neutral-100` with `bg-[#3080ff]` fill + `min-w-10 text-right text-sm text-neutral-500 tabular-nums` % | `border-l border-neutral-200 pl-3 text-right text-sm font-bold tabular-nums` count. Top 10 rows, "More →" opens the full table. Reuse for every MRKT breakdown (campaign sources, email links, SEO pages, social posts).
10. **URL-driven date-range picker and filter chips.** Select (200px, 36px, 6px radius) with grouped presets and separators (Today, Last 24 hours │ This week, Last 7 days │ This month, Last 30/90 days, This year │ Last 6/12 months │ All time │ Custom range), ‹ › period stepper buttons beside it, optional "VS previous period / previous year", custom range in a modal with "Single day / Date range" toggle, calendar, and "Cancel" / "Apply" buttons. Encode as `?date=30day&offset=-1&compare=prev`, so every dashboard state is a shareable link. Filters added by clicking any table value show as chips (`field` in blue bold + muted operator + value + ✕) and can be saved as segments.

---

## 7. Screenshots (all in `/tmp/claude-0/s/732377128023/scratchpad/sites/umami/shots/`)

- `desktop_00_y0.png`: header + split hero + top of the dashboard stage.
- `desktop_01_y850.png`: stage bottom (google.com filter tiles, cursor), caption, logo strip, Acquisition label/H2, first panels.
- `desktop_02_y1700.png`: Traffic trends chart tooltip, Top referrers share rows, Search Console table, Google Ads cost bars.
- `desktop_03_y2550.png`: Behavior: Session replay, Live events feed, Heatmaps, User journeys header.
- `desktop_04_y3400.png`: heatmap blobs, purple journey sankey, Conversion H2, Funnels, Retention grid.
- `desktop_05_y4250.png`: Conversion goals rings, Visitor segments grouped bars, Revenue H2.
- `desktop_06_y5100.png`: green Revenue trends bar chart, Payment integrations, Sales by channel, Landing page value table.
- `desktop_07_y5950.png`: MCP wide panel with chat bubbles, traffic-spike / funnel-drop panels.
- `desktop_08_y6800.png`: MCP answer cards, black Privacy panel with 3 principle cards.
- `desktop_09_y7650.png`: Open source panel with 35M+/40K+/450+ stats, Cloud vs Self-hosted path diagrams.
- `desktop_10_y8500.png`: "Try Umami now." CTA band and footer columns. `desktop_11_y9350.png`: footer bottom row. `desktop_full.png`: full page.
- `desktop_nav_product_menu.png`: Product mega menu (2-col items + Compare column).
- `mobile_00_top.png`, `mobile_01_y900.png`: 390px hero and stacked mock.
- `pricing_0_y0.png` … `pricing_4_y3400.png`: 4 pricing cards (Pro highlighted), compare-plans table, FAQ.
- `app_demo_00_top.png`: live product overview: sidebar, page header, filter + date controls, joined metric strip with change pills, overlapping Visitors/Views bars.
- `app_demo_01_y850.png`, `app_demo_02_y1700.png`: Pages / Sources / Environment / Location tables with share bars, world map, weekly traffic heatmap.
- `app_demo_tooltip.png`: chart hover tooltip and hover band. `app_demo_datepicker.png`: open date-range menu.
- `app_demo_realtime.png`: realtime metrics, per-minute bars, Activity log header.
- `app_demo_events.png`: events stacked bar chart with multi-color legend. `app_demo_funnels.png`, `app_demo_goals.png`: report list tables with step chips and conversion bars. `app_demo_journeys.png`: journey columns with numbered circles and nodes. `app_demo_retention.png`: retention page.

Raw files: `/tmp/claude-0/s/732377128023/scratchpad/sites/umami/` (`raw.html`, `fc.md`, `css/*.css` + `*.pretty.txt`, `main_outline.txt`, `pricing.html`, `computed_home.json`, `computed_app_demo*.json`, `appcss/`, `zen/package/` = react-zen tokens).
