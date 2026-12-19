# Postiz — research file (social module of MRKT)

## 1. Overview

- **Product:** Postiz, an open-source (AGPL-3.0) social media scheduler for 30+ networks. It is now pitched as "agentic": AI agents (Claude, ChatGPT, Cursor, OpenClaw…) plan, generate and schedule posts through an MCP server, a CLI and a public API, and a human reviews everything in one visual calendar. Hosted plans: Standard $29, Team $39, Pro $49, Ultimate $99 per month, 7-day trial for $0.
- **Scraped:** https://postiz.com (Firecrawl v2 scrape + raw HTML + CSS + JS chunks + Playwright computed styles), https://postiz.com/pricing (Playwright).
- **Pages found by the crawl (limit 10):** `/`, `/blog`, `/blog/reddit-scheduling-tools-compared`, `/compare/buffer/typefully`, `/data-processor`, `/hiring`, `/blog/grok-bot-ai-team-tiktok-app-marketing`, `/agent`, `/?ref=trustmrr`, `/blog/meta-muse-ai-agent-app-marketing`. Nav also links to Dev Docs, Channels (mega menu), News, Blog, Pricing. The app lives at `platform.postiz.com` (Log In → `/auth/login`, Start → `/auth`).
- **Marketing site stack:** Next.js **pages router** (`/_next/static/chunks/pages/index-*.js`, `next-head-count` meta), Tailwind CSS 3 compiled into one file `/_next/static/css/3193bb0f112d0906.css`, fonts through `next/font/google` (DM Sans + Plus Jakarta Sans, self-hosted woff2), `react-fast-marquee` (classes `rfm-*`), headless WordPress CMS at `cms.postiz.com` (Yoast meta, `wp-block-paragraph` in FAQ answers), JSON-LD FAQPage + SoftwareApplication.
- **Product app stack (local repo `/home/user/MRKT/social-postiz`):** pnpm monorepo. `apps/frontend` = Next.js 16.4.6 app router + React 19.2.4 + Tailwind 3.4.17 (`darkMode: 'class'`) + SCSS token files. NestJS backend, Temporal orchestrator, Prisma/Postgres.

---

## 2. Design tokens (marketing site), exact values

The site is **dark only**. `:root{background-color:rgb(14 14 14);color:rgb(255 255 255)}` and `body,html{color:#fff!important}`. The Tailwind theme overrides `black` to `#0E0E0E` (`.bg-black`, `.text-black`, `.from-black` all resolve to `#0e0e0e`).

### 2.1 Colors

| Token / class | Value | Where it is used |
|---|---|---|
| `black` (Tailwind override) | `#0E0E0E` | page bg, header bg, text on white buttons, `stroke-black` icons |
| `white` | `#FFFFFF` | all headings/body text, primary pill button bg, outline button border |
| `pink` (`.bg-pink`, `.text-pink`, `.fill-pink`) | `#FF4CE2` | hover bg of white pill buttons, hover border of outline buttons, nav link / dropdown item hover text (`hover:text-[#FF4CE2]`) |
| toggle / underline pink | `#FC69FF` | "agentic / classic" switch bg (on), hand-drawn underline under the rotating hero word (`social-underline.svg`, stroke-width 3) |
| AI-circle doodle | `#FC7CFF` | ellipse drawn around "AI" in the h2 "Power Your Content with AI and Automation" |
| heart doodle | `#E57DFF` | heart (57×51) after "Wall of love" |
| giant wordmark | `#E064FF` | huge "postiz" wordmark in the footer CTA (`postiz-lg.svg`) |
| underline blue | `#618DFF` | `inoneplace-underline.svg`, stroke-width 4, under "in one place" (316×22) |
| underline violet | `#9176FF` | `providers-underline.svg`, stroke-width 3, under "channels" (238×31) |
| underline violet 2 | `#8C70FF` | `questions-underline.svg`, stroke-width 3, under "Frequently asked questions" (228×62) |
| doodles | `white`, stroke-width 3 | left loop doodle (243×200), right star doodle (136×187), CTA arrow doodle (115×126) |
| logo purple | `#612BD3` | back sheet of the logo mark (also the product app's primary) |
| muted text | `#D1D1D1` | hero sub, section subs, FAQ answers, pricing plan subtitle, footer copyright |
| card surface | `#1A1919` | FAQ items and testimonials at 60% (`rgba(26,25,25,.6)`), pricing cards (solid), footer CTA panel (solid) |
| dropdown surface | `#242323` | nav mega-menu panel |
| channel tile | `#190B30` (rgb 25,11,48), border `#B491FF` @ 15% | "Publish to 30+ channels" icon tiles |
| CTA banner | `#8217C3` | mid-page "Ready to get started?" banner |
| hairline | `rgba(255,255,255,0.1)` | card borders (`border-white border-opacity-10`), pricing separator `min-h-[1px] bg-white/10` |
| pill bg | `rgba(255,255,255,0.15)` | feature eyebrow pills (PLANNING, AI IMAGE…) |
| popular pill | `rgba(255,255,255,0.2)` | "Popular" on the Pro pricing card |
| ring on agent icons | `rgba(255,255,255,0.25)` inset 1px | logos in the rotating hero word |

**Gradients (verbatim from CSS):**
- `.bg-boxOne` `linear-gradient(327deg,#164cd9 4.25%,#002584 74.87%)` (blue)
- `.bg-boxTwo` `linear-gradient(199deg,#b611b0 -9.68%,#4a0047 109.72%)` (magenta)
- `.bg-boxThree` `linear-gradient(52deg,#7b08d5 9.85%,#390053 106.98%)` (violet)
- `.bg-boxFour` `linear-gradient(138deg,#4c27e1 9.56%,#2f007b 76.16%)` (indigo)
- `.bg-gradientBlue` `linear-gradient(238deg,#5608d5,#24005e)`
- Feature bento cards (Tailwind `bg-gradient-to-br`): `#4A0047→#B611B0`, `#9033ED→#3C0078`, `#002584→#24005E`, `#4C27E1→#2F007B`; full-width analytics card `bg-gradient-to-bl #7B08D5→#390053`.
- Pricing "Pro" card: `bg-gradient-to-bl from-[#682EE1] to-[#2A0772]`.
- Video glow: `absolute -inset-1 bg-gradient-to-r from-[#8217C3] via-[#4C27E1] to-[#B611B0] rounded-[24px] blur-lg opacity-50` (blur-lg = 16px).
- Stat marquee cards, all `linear-gradient(to left, A, B)`. Row 1: `#1457DB→#002EA6`, `#1427DB→#002991`, `#4714DB→#260091`, `#5F14DB→#260091`, `#6C10DF→#410093`, `#9110DF→#4B0086`, `#8D00BF→#5E008A`. Row 2 continues the hue walk to pink: `#6C10DF→#410093`, `#9110DF→#4B0086`, `#8D00BF→#5E008A`, `#AE19D7→#62007D`, `#CE27C6→#780072`, `#DD1499→#7D0069`, `#CE2777→#7D0052`.
- Hero word mask: `mask-image: linear-gradient(to bottom, transparent 0, #000 0.12em, #000 calc(100% - 0.12em), transparent 100%)`.

**Shadows:** the site uses almost none. Buttons and cards are flat. The only glow is the blurred gradient behind the video. Agent logos use `box-shadow: inset 0 0 0 1px rgba(255,255,255,.25)`.

### 2.2 Typography

| Family | CSS var | Load | Role |
|---|---|---|---|
| **Plus Jakarta Sans** (variable 200–800) | `--font-plus-jakarta-sans`, utility `font-jakarta` | `next/font/google` self-hosted woff2 (`/_next/static/media/636a5ac981f94f8b-s.p.woff2` latin is preloaded). Fallback `@font-face` = local Arial with `size-adjust:104.98%; ascent-override:98.88%; descent-override:21.15%` | every h1/h2/h3, stat numbers, prices, FAQ questions |
| **DM Sans** (variable 100–1000) | `--font-dm-sans`, utility `font-dm` on `<main>` | `next/font/google` self-hosted (`13971731025ec697-s.p.woff2` preloaded). Fallback = Arial `size-adjust:104.53%; ascent-override:94.90%; descent-override:29.66%` | body, nav, buttons, pills, footer |
| mono | none | n/a | n/a |

Builder recipe: `const jakarta = Plus_Jakarta_Sans({subsets:['latin'], variable:'--font-plus-jakarta-sans'})`, `const dm = DM_Sans({subsets:['latin'], variable:'--font-dm-sans'})`, put both `.variable` classes plus `font-dm` on `<main>`.

**Type scale** (desktop is ≥640px for h1/h2, mobile is <640px). Global rules: `h1{text-align:center;font-family:var(--font-plus-jakarta-sans);font-size:40px;font-weight:800;line-height:44px}` then `@media(min-width:640px){h1{font-size:70px;line-height:77px}}`; `h2{…;font-size:30px;font-weight:700;line-height:33px}` then `48px/52.8px`. Letter-spacing is `normal` everywhere on the homepage.

| Element | Desktop | Mobile | Line-height (d / m) | Weight | Family | Color |
|---|---|---|---|---|---|---|
| Hero h1 | 70px | 40px | 77px / 44px | 800 | Jakarta | #FFF |
| Section h2 | 48px | 30px | 52.8px / 33px | 700 | Jakarta | #FFF |
| Footer CTA h3 "Ready to get started?" | 60px | 40px | 66px / 44px | 700 | Jakarta | #FFF |
| Card h3 ("Via ChatGPT", feature titles) | 38px | 22px | 1.1 (41.8px) / 24.2px | 600 | Jakarta | #FFF |
| "Trusted by…" title / stat number | 34px | 22px (title), 20px (stat) | 37.4px | 700 | Jakarta | #FFF |
| Persona h3 ("Developers") | 30px | 22px | 38px / 28px | 700 | Jakarta | #FFF |
| FAQ question | 24px | 20px | 26.4px / 22px | 700 | Jakarta | #FFF |
| Pricing price "$29" + "/mo" | 60px + 24px | 40px + 20px | 66px / 26.4px | 600 | Jakarta | #FFF |
| Lead / sub copy | 22px | 18px | 28.64px / 23.44px | 400 | DM Sans | #D1D1D1 (hero, sections), white/90 in cards |
| Persona body | 19px | 17px | 28px / 25px | 400 | DM Sans | #FFF |
| FAQ answer | 18px | — | 30.6px | 400 | DM Sans | #D1D1D1 |
| Testimonial text | 18px | — | 22.23px | 400 | DM Sans | #FFF |
| Eyebrow pill (PLANNING) | 18px uppercase | 14px | 23.44px / 18.23px | 500 | DM Sans | #FFF |
| Nav link | 16px | 18px (in mobile sheet) | 20.83px | 400 | DM Sans | #FFF, hover #FF4CE2 |
| Button (nav) | 16px | 16px | 24.74px | 500 | DM Sans | — |
| Button (hero/CTA) | 19px | 16px | 24.74px / 20.83px | 500 | DM Sans | — |
| Footer links | 18px | — | 23.4px | 400 (heads 700) | DM Sans | #FFF |
| Small / copyright | 14px | — | 18.23px | 400 | DM Sans | #D1D1D1 |

### 2.3 Layout

- Page wrapper: `flex flex-col items-center max-w-[1440px] mx-auto overflow-hidden`.
- **Every `<section>`** (global rule): `margin:0 auto; display:flex; flex-direction:column; align-items:center; width:100%; max-width:1360px; overflow:hidden; padding:50px 20px` and `@media(min-width:640px){padding-top:90px;padding-bottom:90px}`. The content width at 1440 is therefore **1320px** (60px gutters).
- Header inner: `max-w-[1440px] h-[60px] sm:h-[81px] px-[20px] sm:px-[60px] lg:px-[40px] xl:px-[60px] py-[16px] sm:py-[18px]`.
- Grid gaps: bento and AI cards **12px**, testimonials 12px (3 × 432px), personas 40px (3 cols), hero icon grid 8px (15 cols of 32px icons), footer columns 60px, pricing 12px (4 cols).
- Radius scale: 32px (big gradient cards, video frame, footer CTA top corners; 16px or 24px on mobile), 30px (channel tiles at xl), 20px (FAQ, testimonial, stat, pricing, CTA banner, video inner), 16px (screenshots inside cards), 14px (nav dropdown), 12px (pricing toggle), 8px (toggle segments), 9999px (buttons, pills).
- Breakpoints used: Tailwind defaults (sm 640, md 768, lg 1024, xl 1280, 2xl 1536) plus arbitrary `min-[1024px]`, `min-[1440px]`.

### 2.4 Animations and transitions

- **Rotating hero word** (exact constants from `chunks/4232-*.js`): words = `AI agents, ChatGPT, Claude, Claude Code, Grok Bot, Muse, OpenAI dots, OpenClaw, Hermes Agent`. Each word is a `[logo 0.93em, rounded 27%, inset 1px ring white/25] + name` with `gap 0.17em`, height `1.1em`. The slot is `overflow-hidden`, `padding:0.24em 0; margin:-0.24em 0; box-sizing:content-box`, with the mask gradient above. The word column is translated by `translateY(calc(-1.5em * index))` (row pitch `1.5em`). Easing `cubic-bezier(0.65, 0, 0.35, 1)`, duration **600ms** for both `transform` and the slot `width` (width = measured width of the active word through ResizeObserver, so the line re-centers smoothly). Hold time: **4000ms** on the first word, **2800ms** after. The list is rendered with the first word appended at the end; on reaching it, after 600ms the index snaps to 0 with transitions off. The pink underline (`w-[3.76em]`, `absolute top-full left-1/2 -translate-x-1/2`) has opacity 1 only while "AI agents" shows (opacity transition 600ms). It is disabled when `prefers-reduced-motion: reduce` is set.
- **Stat marquees:** react-fast-marquee, `animation: 39.48s linear infinite scroll`. Row 1 runs `reverse` (left→right) and row 2 runs forward. `--pause-on-hover: paused`. No edge gradient.
- **Buttons:** `transition-all` 150ms `cubic-bezier(0.4,0,0.2,1)`.
- **Toggle knob:** `transition-[left]` 150ms. **FAQ chevron:** `rotate-180 transition-all`.
- Keyframes in CSS: `muse-float{0%,to{transform:translateY(0) rotate(var(--tilt,0deg))}50%{transform:translateY(-12px) rotate(var(--tilt,0deg))}}` (floating icons on agent pages), Tailwind `spin`, `bounce`.
- No scroll-triggered reveal animations on the homepage. The footer wordmark is `position: sticky; bottom:-32%` (md) / `-13%` inside an `overflow-hidden` 770px panel, so it peeks out from the bottom edge.

---

## 3. Homepage section inventory (page order, y-offsets at 1440px wide)

1. **Header** (fixed, 0–81px). See §4.
2. **Hero** (`section !mt-[147px] !pt-0 !pb-0 space-y-[30px]`, bg `#0E0E0E`, dark). Decorations: white hand-drawn loop doodle (`absolute top-[296px] left-0`, 243×200) and star doodle (`absolute top-[120px] right-0`, 136×187), lg+ only. Stack:
   - Product Hunt laurels: 3 white laurel badges "Product of the day / week / month — 1st", one link `flex gap-[16px]`.
   - h1 (877px wide): "Run your social media on ⏎ autopilot with [rotating word]".
   - Sub (max-w 771px, `text-balance`, `whitespace-pre`): "Postiz is the agentic social media scheduler: AI agents plan, generate and schedule posts to 30+ networks, and you review everything in one visual calendar."
   - CTA: white pill "Start a 7-day trial for $0 »" (303×57).
   - Network icon wall: `grid sm:grid-cols-15 max-sm:grid-cols-10 gap-[8px] mt-[30px]`, 30 brand icons at 32×32 (24 on mobile), 2 rows.
   - Mode toggle: `flex gap-[8px] h-[53px] p-[6px]`: "I need agentic scheduling" [switch 36×20 `rounded-[100px] p-[2px] bg #FC69FF`, knob 16×16 white] "I need classic scheduling". It swaps the hero media.
3. **Hero media** (`section !pt-[60px] !pb-0`): 1320×700 frame, `rounded-[32px] overflow-hidden`, autoplay video with poster `/videos/hero-agentic-poster.jpg`. It shows a dark ChatGPT-style app window over a violet→blue→pink gradient backdrop, with the prompt "Create 4 social media posts about fit…" being typed. This is a product demo video, not an illustration.
4. **Social proof marquee** (`section max-w-[1440px] !px-0 space-y-[60px]`): title "Trusted by customers all over the world" (34px). Two marquee rows of stat cards: `w-[270px] p-6 rounded-[20px] space-y-[14px]` with gradient bg. Content: number (34px Jakarta 700: "+10%", "x2", "x4", "+15%", "+50%", "3k"), label 18px ("Grew following", "Boost in engagement rate", "Increase in traffic", "Followers", "Saved per month"), then a 24px network icon + name 16px at 60% opacity ("Joel Johnson").
5. **"Who is Postiz for?"** (`section py-[120px] space-y-[60px]`): 3 columns, gap 40, centered. Each column: hand-drawn icon 104×104 (`/svgs/smiley.svg` pink, `briefcase.svg` violet, `home.svg` blue), h3 30px, body 19/28 max-w 420. Copy: **AI-first marketers**: "Prompt Postiz from Claude, ChatGPT, Codex, or OpenClaw. Your agent uses our CLI and MCP server to draft and schedule posts for you." **Developers**: "Build your own posting app on top of Postiz. With OAuth2, an SDK, and a public API, your users connect once and publish everywhere." **Automation teams**: "Connect Postiz to n8n or Make.com and let your workflows draft, approve, and publish posts across all 30+ channels, hands-free."
6. **"See Postiz in action"** + sub "Watch how Postiz plans, schedules, and publishes your posts." (22px white/80, max-w 600). Below: video wrapper `max-w-[1280px] relative`, glow layer behind (see gradients), inner `aspect-video rounded-[20px] border border-white/10 bg-black/50` with a YouTube thumbnail and a red play button. Click-to-load.
7. **"Power Your Content with AI and Automation"** ("AI" circled by a #FC7CFF hand-drawn ellipse, 66×70 svg centered on the word). 2-column grid, gap 12, of **agent cards**: `flex gap-[40px] p-[40px] rounded-[32px] min-h-[636px]`. Each card alternates `flex-col` / `flex-col-reverse`, so the text and the screenshot swap positions and form a checkerboard. Order and bg: Via ChatGPT (boxThree), Via Claude (boxTwo), Via Claude Code (boxOne), Via Grok Bot (boxFour), Via Hermes / OpenClaw (boxTwo), Via Muse (boxThree). Each card: 37px agent logo + h3 38px/600 in `flex items-center gap-[12px]`, body 22px, and a product mock framed in a near-black rounded box (a chat UI with the prompt, e.g. "Create 3 posts for our new product launch and schedule them across LinkedIn, X, and Instagram this week."). The last card, **"Automate everything"**, is `col-span-2 bg-boxOne min-h-[430px] flex items-center`: a terminal icon, h3, "Postiz helps you automate your social media marketing using a Public API, n8n, Make.com or Zapier.", and a Postman-like mock with `POST https://api.postiz.com/public/v1/posts` and a SEND button.
8. **"All the tools you need for social media growth in one place"** (blue underline). Bento: `flex flex-col 2xl:flex-row 2xl:flex-wrap justify-center gap-3 mt-[80px]`. Every card is `p-10 rounded-[32px] border border-white/10 gap-[38px]`, with an eyebrow pill + title 38px + body 22px (max-w 570) + a product screenshot `rounded-[16px]`. Rows:
   - 778w **PLANNING "Schedule everywhere at once"** (`#4A0047→#B611B0`): "Write a post once and publish it to every channel you pick, on the schedule you set. Preview it all in a visual calendar before it goes out." Screenshot of the calendar week view.
   - 530w **AI AGENTS "Work with AI agents"** (`#9033ED→#3C0078`), mock grid of 8 agent app icons + "Ask anything" input.
   - 1320w **AI IMAGE "Design it with AI"** (gradientBlue, row layout): "Design post images in a built-in, Canva-like editor, or generate them from a prompt with AI." Mock "Design Media" editor with a Text/Photos/Elements/Background/AI Image rail, Unsplash grid and a "Use this media" button.
   - 530w **ORGANIZING "Built for teams"** (`#002584→#24005E`): member cards with Administrator / Owner / Moderator role pills.
   - 778w **PLUGS "Auto actions"** (`#4C27E1→#2F007B`): "Set a milestone, like 100 likes on a post, and Postiz will auto-post, auto-like, or auto-comment…", with an X post mock.
   - 1320w **ANALYTICS "Comprehensive analytics"** (`to-bl #7B08D5→#390053`): sparkline metric cards (6224, 5678, 4144, 2365) on `#1A1919`-type tiles.
9. **"Publish to 30+ social media channels"** (violet scribble under "channels"), sub (22px #D1D1D1, max-w 700, mt 60): "Connect the channels you already use, from X and LinkedIn to TikTok, Bluesky, and Telegram, and manage them all from one calendar." Below: 3 rows of **channel tiles** `154×154 rounded-[30px] bg-[#190B30] border border-[#B491FF]/15` (100px / 16px radius at md, 52px / 8px on mobile), gap 12, with 70px brand icons. The rows are offset like bricks, and the outer tiles at both ends are empty, which reads as a fade at the edges.
10. **Mid CTA banner** (section): `flex lg:flex-row justify-between items-center gap-10 p-15 (60px) rounded-[20px] bg-[#8217C3]`. h3 48px "Ready to get started?", p 22px white "Connect your channels and schedule your first post in minutes. Your first 7 days cost $0." White pill "Start for $0 »". A white curly-arrow doodle points at the button (`absolute top-[-50px] left-[-130px]`).
11. **"Wall of love"** + heart doodle. A 3-column masonry (`grid lg:grid-cols-3 gap-3`, each column `flex flex-col gap-3`) of tweet cards: `<a>` `block p-[29px] rounded-[20px] border border-white/10 bg-[#1A1919]/60 space-y-[16px]`. Text 18px `whitespace-pre-line`. Footer row: 40px avatar + name 18/20 bold + handle 12/13. Long real tweets.
12. **FAQ** (two columns): left h2 "Frequently asked questions" (`max-w-[344px] lg:text-left`) with the violet underline. Right `flex-1 space-y-[12px]` of 15 items: `p-[30px] (open: pb-0) rounded-[20px] bg-[#1A1919]/60 border border-white/10 cursor-pointer space-y-[20px]`. Question 24px Jakarta 700 + 24px chevron. Answer: `max-w-[780px] text-[#d1d1d1] text-[18px] leading-[30.6px] pb-[30px]` (CMS rich text).
13. **Footer CTA panel**: full-bleed `h-[770px] pt-[140px] px-12 bg-[#1A1919] rounded-t-[32px] overflow-hidden gap-[65px]`. h3 60px "Ready to get started?", p 22px #D1D1D1 "Grow your social media presence with Postiz. Schedule, analyze, and engage with your audience.", white pill "Start for $0 »". Below: the giant `#E064FF` "postiz" wordmark (1188×541, sticky) cropped by the panel bottom.
14. **Footer** (bg `#0E0E0E`): left block (min-w 320) with logo 153.52×50, tagline "Agentic social media scheduler (cloud / open-source)" and a social icon row (GitHub, Discord, LinkedIn, Facebook, YouTube, Instagram, TikTok). Right: `max-w-[820px] flex justify-between gap-[60px]` with 4 columns (heads 18px 700): **Tools** (API, N8N Custom Node, Make.com integration…), **AI Agents** (about 25 links, each with a 20px app icon: ChatGPT … MCP Server, AI Agents CLI), **Resources** (Blog, GitHub, Docs, Compare, Alternatives, Reviews, Roadmap, Discord, Affiliate), **Company** (About, …, Terms of service, Privacy Policy, Data Processor, Uptime Monitor, We are hiring). Bottom bar: 1px white/10 top border, "© Postiz, 2026. All rights reserved." 14px #D1D1D1 · "Designed by Peppermint" · "Hosted cloud + open-source ❤️".
15. **Floating support button**: `fixed bottom-5 right-5 z-50`, white pill h 58, `px-[16px] py-[13px]`, 16px/21px 500 text "Discord Support" with the Discord glyph (text hidden on mobile).

---

## 4. Components (marketing)

- **Navbar:** `header.fixed.w-full.z-[9999].bg-black` (#0E0E0E solid, no border, no blur, no change on scroll), height 81 (60 mobile). Logo 98×32 (mobile 79×28): a white "P" card on a #612BD3 back sheet + a "postiz" wordmark. Center `nav.hidden.lg:flex.gap-[24px].xl:gap-[50px]`: "AI Agents ▾", "Dev Docs", "Channels ▾", "News", "Blog", "Pricing" (16px). Dropdown trigger: `hover:text-[#FF4CE2] transition-all`, chevron flips up while open. **Mega menu:** opens on hover, wrapper `absolute top-0 pt-[25px] left-[-20px]`, panel `w-[40rem] px-6 py-5 grid grid-cols-3 gap-y-6 gap-x-4 bg-[#242323] rounded-[14px]`. Items are `flex items-center gap-2` with a 20px app icon + 16px label, `hover:text-pink`. Right side: "Log In" (outline) and "Start for $0 »" (white), 8px apart. Under 1024px: a 24px hamburger opens the menu.
- **Buttons** (one base class string: `flex items-center justify-center gap-[6px] w-fit h-fit whitespace-nowrap rounded-full transition-all font-[500]`):
  - *Primary:* `bg-white text-black hover:bg-pink hover:text-white stroke-black hover:stroke-white`. Nav size: `h-[48.73px] pl-6 pr-4 py-3 text-[16px]`. Large size: `h-[57px] pl-[32px] pr-[24px] py-[16px] text-[19px] leading-[24.74px]`. Trailing "»" double chevron icon whose stroke flips with the text. No shadow, no active state.
  - *Secondary / outline:* `border border-white text-white hover:border-pink px-6 py-3 h-[48.63px] text-[16px] leading-[20.83px]`.
  - *Ghost:* plain text links, `hover:text-pink`.
- **Eyebrow pill:** `w-fit px-4 pt-[8px] pb-[9px] bg-white/15 rounded-full` + 18px uppercase 500.
- **Cards:** gradient cards (above), surface card `bg-[#1A1919]/60 border border-white/10 rounded-[20px] p-[29–30px]`, stat card `w-[270px] p-6 rounded-[20px]` + gradient.
- **Pricing (/pricing):** h1 "Postiz Pricing: Agentic Scheduling from $29/month" with a blue hand-drawn ellipse around "Pricing". Sub "Every plan includes the MCP server, CLI and API, so Claude, ChatGPT or any agent can schedule for you. Start with a 7-day free trial." Billing toggle: `w-[184px] p-1.5 border border-white/10 rounded-xl`, two `w-1/2 px-3 py-2.5 rounded-lg` buttons; the active one is `bg-white` with dark text, the inactive one `bg-black`. Plan grid: 4 cols, gap 12. Card: `p-[30px] bg-[#1A1919] border border-white/10 rounded-[20px]`. Plan name 24px Jakarta 500, price 60px/66 600 + "/mo" 24px, subtitle 18px #D1D1D1 ("Best for content creators / small brands / large businesses / agencies"), `my-[30px]` white/10 separator, `ul space-y-3` of 16px items with a 20px white check-in-rounded-square icon, then an outline "Get Started" button (w-full h-45, 14px). Pro card: purple gradient (`to-bl #682EE1→#2A0772`) with a "Popular" pill (`absolute right-4 top-4 px-4 py-2 bg-white/20 rounded-full`, 14px) and a small white swoosh doodle. Below the cards: a sticky compare table.
- **Testimonials:** tweet-style masonry (see §3.11). No stars, no logos.
- **FAQ / accordion:** see §3.12. The whole card is the click target, one item open at a time, and the chevron rotates 180°.
- **Footer:** see §3.13–14.

---

## 5. Product app UI (local repo)

**Framework / styling:** Next.js 16 app router (`apps/frontend/src/app/(app)/(site)/<page>`), React 19, Tailwind 3.4 with every color coming from CSS variables, SCSS token files, SWR + `useFetch`, zustand (composer store `components/new-launch/store.ts`), react-dnd (calendar drag and drop), Tiptap 3 (editor), Chart.js 4 (analytics), dayjs, Mantine 5 (modals), react-tooltip (`data-tooltip-id="tooltip"`), CopilotKit (AI agent chat), Uppy (uploads), Polotno (Canva-like image editor). There is no icon library: every icon is an inline SVG, 1.5–1.8px stroke, `currentColor`.

**Token files:** `apps/frontend/src/app/colors.scss` (the `--new-*` tokens are current, `--color-custom*` are deprecated), `apps/frontend/src/app/global.scss`, `apps/frontend/tailwind.config.cjs`. Theme = `.dark` (default, set from the cookie `mode`) or `.light` class on the root.

**Font:** Plus Jakarta Sans, local woff2 at weights 500–700 (`src/fonts/plus-jakarta-sans/plus.jakarta.sans.font.ts`, `next/font/local`), applied as `jakartaSans.className` on the shell. Tailwind `fontFamily.sans: ['Helvetica Neue']` is the fallback.

### 5.1 App color tokens (dark / light), the ones that matter

| Token (Tailwind name) | Dark | Light | Use |
|---|---|---|---|
| `--new-bgColor` (`newBgColor`) | `#0e0e0e` | `#f0f2f4` | body bg, composer column headers |
| `--new-bgColorInner` (`newBgColorInner`) | `#1a1919` | `#ffffff` | every panel surface (sidebar, top bar, panels, modal) |
| `--new-bgLineColor` (`newBgLineColor`) | `#212121` | `#e7e9eb` | main frame bg showing through the 1px gaps as dividers; composer tab tiles |
| `--new-border` (`newBorder`) | `#252525` | `#eaecee` | composer column divider, footer top border |
| `--new-sep` | `#454444` | `#d5d9dd` | editor separators |
| `--new-blockSeparator` | `#272626` | `#f2f2f4` | 1×20px separators in the top bar |
| `--new-textColor` (`newTextColor`, rgb triplet) | `255 255 255` | `14 14 14` | text, `newTextColor/5` cell borders |
| `--new-textItemBlur` | `#999999` | `#777b7f` | inactive nav, muted labels |
| `--new-textItemFocused` | `#1a1919` | `#3900b2` | active nav / segment text |
| `--new-boxFocused` | `#ffffff` | `#ebe8ff` | active nav / segment bg (a **white pill in dark mode**) |
| `--new-box-hover` (`boxHover`) | `#201f1f` | `#f4f6f8` | row hover, selected metric tile |
| `--new-btn-simple` (`btnSimple`) | `#313030` | `#eceef1` | secondary buttons |
| `--new-btn-text` | `#ffffff` | `#0e0e0e` | secondary button text |
| `--new-btn-primary` (`btnPrimary`) | `#612bd3` | `#612bd3` | primary buttons, default post-card header, selected-tile underline |
| `--new-ai-btn` (`ai`) | `#d82d7e` | `#d82d7e` | AI generate button, "Post Now", "Add post" thread button |
| `--new-table-header` (`newTableHeader`) | `#1e1d1d` | `#f5f7f9` | calendar day headers, analytics cards |
| `--new-table-border` (`newTableBorder`) | `#2b2b2b` | `#e7e9eb` | inputs, segmented controls, card borders |
| `--new-table-text` | `#9c9c9c` | `#777b7f` | hour labels, day names |
| `--new-table-text-focused` | `#fc69ff` | `#fc69ff` | today marker, now-line, active composer tab |
| `--new-col-color` (`newColColor`) | `#2c2b2b` | `#eff1f3` | post card body, editor toolbar buttons |
| `--new-settings` (`newSettings`) | `#242323` | `#eceef1` | settings drawers, skeletons |
| `--new-big-strips` | `#161515` | `#f5f7f9` | stripes on past calendar cells |
| `--new-back-drop` | `#000` | `#2d1b57` | mobile menu backdrop (opacity 60) |
| `--popup-color` (`popup`) | `rgba(65,64,66,0.3)` | `rgba(55,37,97,0.2)` | modal backdrop |
| `--new-chart-1…6` | `#338ced #e76624 #00a888 #d28e05 #e24d8b #0aac23` | `#257de0 #f47230 #00b894 #f2a600 #ee7fac #008a17` | categorical chart slots, in this order |
| `--menu-shadow` | `0 8px 30px 0 rgba(0,0,0,.5)` | 5-layer `rgba(55,52,75,…)` stack | dropdown menus |
| other hard-coded | `#622FF6` selected channel ring, `#FF3F3F` danger, `#A3A3A3` close icons, `#32d583` / `#f97066` up / down deltas, `#ae8afc` mentions | | |

Other theme values: radius scale 6 / 8 / 10 / 12 / 20 / 24px (no tokens, arbitrary values). Toasts are `h-[56px] rounded-[8px] p-[16px] fixed top-[32px] left-1/2` with `shadow-greenToast` `0 0 50px rgba(60,124,90,.3)` or `shadow-yellowToast` `0 0 50px rgba(252,186,3,.3)`, animation `fadeDown 4s`. Custom screens: `mobile` = `max-width:1025px`, `tablet` = `max-width:1300px`, `custom` = `max-height:800px`.

### 5.2 App shell (`components/new-layout/layout.component.tsx`)

- Root `flex flex-col min-h-screen p-[12px]` (mobile `p-[8px] pb-[80px]`). Body row `flex gap-[8px]`.
- **Sidebar:** `w-[80px] bg-newBgColorInner rounded-[12px]`, holding a fixed `w-[64px]` column: logo 60×60 (`mt-[8px]`), `gap-[32px]`, then menu items. Item (`menu-item.tsx`): `w-full h-[54px] py-[8px] gap-[4px] flex flex-col items-center justify-center rounded-[12px] font-[600]`, icon about 20–23px + label `text-[10px] leading-[1.1] truncate` (on short screens: h-44, 9px). Active and hover = `text-textItemFocused bg-boxFocused` (white tile with dark text in dark mode). Inactive = `text-textItemBlur`. Top group (gap 20px): Calendar (`/launches`), Agent, Analytics, Automations, Media. Bottom group: Affiliate, Billing, Settings. There is no collapsed state for the rail itself; on mobile it becomes a fixed drawer over a 60% backdrop.
- **Main frame:** `flex-1 bg-newBgLineColor rounded-[12px] overflow-hidden flex flex-col gap-[1px]`. The 1px gaps between child panels expose the line color, which draws the hairline dividers with no borders.
- **Top bar:** `h-[80px] (64 mobile) bg-newBgColorInner px-[20px] gap-[12px] items-center`. Page title `text-[24px] font-[600]` on the left. Right cluster `gap-[20px] text-textItemBlur`: streak, `w-[1px] h-[20px] bg-blockSeparator`, organization selector, dark/light toggle, separator, language, Chrome extension, separator, feedback, notifications bell.
- **Page body:** `flex flex-1 gap-[1px]`. Pages are made of side-by-side `bg-newBgColorInner` panels, typically a 260px list panel + a flex-1 work panel, each `p-[20px]`.
- **Modals** (`layout/new-modal.tsx`): fixed backdrop `bg-popup animate-fadeIn`. While a modal is open, every `.blurMe` element gets `filter: blur(4px)` + `pointer-events-none`, so the app behind looks frosted. Panel `bg-newBgColorInner rounded-[24px] p-[32px] gap-[40px] min-w-[600px]`, title `text-[24px] font-[600]`, close at `end-[20px] top-[20px]`, Esc closes.

### 5.3 Signature screens

**A. Content calendar**: `components/launches/launches.component.tsx`, `calendar.tsx`, `filters.tsx`, `calendar.context.tsx`.
- *Channels panel* (`w-[260px]`, collapsible to `w-[100px]` through a `group sidebar` class): h2 "Channels" 20px/500 + 24×24 `bg-btnSimple rounded-[6px]` collapse chevron. Then "Add Channel" (`h-[44px] bg-btnSimple rounded-[8px] text-[14px]` + cast icon), then a row: **Create Post** (`flex-1 h-[44px] bg-btnPrimary rounded-md text-white text-[14px] ps-16 pe-20` + plus icon) and a 44×44 `bg-ai rounded-[8px]` sparkle button (AI generator). Channels are grouped by **customer** (collapsible group headers, gap 32). Channel row: `flex gap-[12px] items-center hover:bg-boxHover rounded-e-[8px]` with a 36×36 avatar (`rounded-[8px]`), an 18px network badge hanging off the bottom-right corner (`absolute bottom-[5px] -end-[5px]`, `rounded-[8px] border border-fifth`), the name (ellipsis, it is the drag handle) and a ⋮ menu (preferences, move to group, edit time slots, disable, change avatar/name). On hover, a 4×52 gradient bar appears at the left edge (`#662FDA→#5720CB` + radial `#8C66FF`). Status overlays: red 15px "!" dot = needs reconnect, amber "↻" = reconnect suggested, opacity 50% = disabled.
- *Toolbar* (`flex flex-wrap gap-[8px] items-center`): date stepper `h-[42px] border border-newTableBorder bg-newTableBorder gap-[1px] rounded-[8px] overflow-hidden` with [‹][label `min-w-[200px] text-[14px]`][›] cells in `bg-newBgColorInner` and `hover:bg-boxFocused hover:text-textItemFocused`. Then "Today" (`h-[42px] rounded-[8px] border`), customer select, channel filter, 42×42 search, the **Day / Week / Month** segmented control (`p-[4px] border border-newTableBorder rounded-[8px] text-[14px] font-[500]`, segments `w-[74px] pt-[6px] pb-[5px] rounded-[6px]`, active `bg-boxFocused text-textItemFocused`), and a calendar/list icon toggle (34px segments).
- *Week view:* `grid [grid-template-columns:136px_repeat(7,minmax(0,1fr))] gap-[4px]`, scrolls inside the panel. Header cells `h-[62px] bg-newTableHeader rounded-[8px] sticky top-0 z-20`: day name 14px/500 `text-newTableText`, date 14px/600. Today is shown in `#fc69ff` with a 6px dot. Hour rows 0–23 with labels 14px (12h/24h by locale). Each hour × day cell: `border border-newTextColor/5 rounded-[8px] min-h-[70px]`. Hovering an empty future cell shows a 40×40 `bg-btnPrimary rounded-[8px]` "+" that opens the composer at that time. Past cells get the `.repeated-strip` pattern (`repeating-linear-gradient(135deg, var(--new-bgColorInner), … 4px, var(--new-big-strips) 4px, … 8px)`) and a centered "Date passed" at 30% opacity on hover. **Now-line:** a 3px `#fc69ff` bar across today (with a 3×12 cap), 1px at 40% opacity on the other days, and a time chip `rounded-[6px] bg-#fc69ff px-[6px] text-[12px] leading-[20px] font-[500] text-black` that replaces the hour label.
- *Month view:* `grid-cols-7 grid-rows-[62px_auto] gap-[4px]`, 42 cells (6 weeks, Monday first). Day number chip `h-[24px] min-w-[24px] rounded-[6px]`, today filled `#fc69ff` with black 600 text. A cell shows 3 posts, then "+ Show more (n)". On phones the cards collapse to channel avatars.
- *Day view:* slot list built from each channel's `postingTimes`. Each empty slot shows every channel avatar (34px) at `opacity-30 grayscale` until hover.
- *List view:* chronological list with an empty state.
- **Post card** (`CalendarItem`): header strip `h-[24px] text-[11px] text-white rounded-t-[10px] bg-btnPrimary`, or `style={{backgroundColor: firstTag.color}}` showing the tag names. On hover the strip swaps to inline actions: Duplicate · Preview · Statistics · Delete (red) · Open. Body `bg-newColColor rounded-b-[10px] p-[8px] text-[14px] gap-[5px]`: 20px avatar `rounded-[8px]` + 12px network badge, a one-line clamp of the post text ("Draft: " prefix for drafts), time `text-[12px] text-textColor/50`. States: PUBLISHED → `ring-2 ring-green-500` + 18px green ✓ dot at the top-left. ERROR → `ring-2 ring-red-500` + red "!" dot whose tooltip shows the error. Note → blue "i" dot at the top-right. Past → `grayscale`. A tiny creation-method pill (WEB `#6b7280`, API `#2563eb`, MCP `#9333ea`, AUTOPOST `#d97706`, CLI `#0f766e`; `rounded-full uppercase font-bold`, 7–12px, `box-shadow 0 0 0 2px var(--new-bgColor)`) sits at the bottom-right corner. Cards drag between cells (react-dnd); a valid drop target gets `border border-[#612BD3]`. A channel can also be dragged from the sidebar into a slot.

**B. Post composer**: `components/new-launch/manage.modal.tsx`, `editor.tsx`, `picks.socials.component.tsx`, `select.current.tsx`, `launches/information.component.tsx`, `providers/*`.
- Full-screen modal `p-[40px]`, card `bg-newBgColorInner rounded-[20px]`. **Two columns:** editor (flex-1, `border-e border-newBorder`) | preview (`w-[580px]`, tablet 440). Both column headers are `h-[65px] bg-newBgColor px-[20px] text-[20px] font-[600]`: "Create Post" (+ creation badge) | "Post Preview" + close.
- **Channel picker:** `flex flex-wrap gap-[12px]` of 42px **circular** avatars inside a `border-[2px] rounded-full` ring. Selected = ring `#622FF6` + inner 1.5px black border. Unselected = `grayscale`. 16px network badge at the bottom-right. Customer selector on the right.
- **Global / per-channel tabs:** a row of 40×40 `rounded-[8px] bg-newBgLineColor` tiles. First is a globe ("Global", the shared content), then one tile per selected channel avatar. Active tile = `border border-[#FC69FF] text-[#FC69FF]`. A red 8px "X" dot removes a channel. A pink 8px dot marks a channel whose content was customized. Inside a channel tab the editor shows "● Editing a Specific Network" + "↺ Back to global".
- **Editor:** Tiptap with placeholder "Write something …". Toolbar of 30×30 `rounded-[6px] bg-newColColor` buttons: signature, Underline, Bold, Heading, Bullets, link, emoji, AI. Attachment row with "Insert Media", "Design Media" (Polotno editor), AI image, AI video. Thread / comment button "Add post" / "Add comment" (`h-[34px] rounded-[6px] bg-[#D82D7E] text-[13px] font-[600]`), with an optional per-comment delay ("Comment delayed by").
- **Character counter chip:** `h-[30px] rounded-[6px] px-[6px] gap-[4px]`. Valid = `border border-newColColor` + check icon + `count/limit` at 10px/600. Over the limit = `bg-[#FF3F3F]` white. In Global mode it shows the tightest limit not yet exceeded, and hovering opens a popover (`rounded-[12px] p-[12px] bg-newBgColorInner border`) with a 3-column grid of every channel: icon · "Name (Network):" · `count/limit`, red when over. Limits (`maximumCharacters` in each provider): X 280 (4,000 with premium setting), Bluesky 300, Threads 500, Mastodon 500, Pinterest 500, Twitch 500, Kick 500, Warpcast 800, GMB 1,500, Discord 1,980, TikTok 2,000, VK 2,048, Instagram 2,200, LinkedIn 3,000, Telegram 4,096, YouTube 5,000, Reddit 10,000, Facebook 63,206.
- **Per-channel settings:** an accordion bar `bg-[#612BD3] rounded-[12px] p-[12px] text-[14px] font-[600] text-white` with a chevron. The body (`bg-newSettings`) holds network-specific fields (e.g. X post type, YouTube title/visibility, TikTok privacy).
- **Preview column:** a faithful per-network mock. LinkedIn: `bg-bgLinkedin (#1b1f23) rounded-[12px] p-[15px] gap-[20px]`, 48px avatar, name 14/500, meta 12px #A3A3A3, body 14px pre-line, 280px media, reactions row, Like / Comment / Repost / Send bar 14/700 over a `border-t border-borderLinkedin`. Generic / X: 40px avatar with a 2px vertical thread connector, name 15/700, handle in `#71767b`.
- **Footer** `h-[84px] border-t border-newBorder px-20`: left = Tags (color-coded) + Repeat (interval). Right = "Delete Post" (`#FF3F3F`, 15px/600), date-time picker, **Save as Draft** (`h-[44px] px-[20px] bg-btnSimple rounded-[8px] text-[15px] font-[600]`), and the primary **Add to calendar / Schedule / Update** (`min-w-[180px] h-[44px] rounded-[8px] bg-[#612BD3] text-[15px] font-[600]` + ▾). Hovering the ▾ pops a 206px card above it holding **Post Now** (`bg-[#D82D7E] h-[44px] rounded-[8px]`). With no channel selected the primary reads "Check the circles above".

**C. Channels / integrations**: `launches/add.provider.component.tsx`, `continue.integration.tsx`, `customer.modal.tsx`. "Add Channel" opens a modal grid `grid grid-cols-5 gap-[10px]` (onboarding uses 9 columns) of tiles `h-[100px] p-[10px] rounded-[8px] bg-newTableHeader flex-col items-center gap-[10px] text-[14px]`, each a 32px round network icon + name, with a "?" info icon at the top-right for networks that need setup. Some networks then ask for custom fields or a page picker ("continue integration"). Each channel has preferences (custom avatar/name, preferred posting times, customer assignment, enable/disable within the plan limit).

**D. Analytics**: `components/platform-analytics/*`. Left channel list panel (same as the calendar) and a right panel `p-[20px] gap-[14px]`. Header: channel name 18px/600 + date range 13px `text-textItemBlur`, with a range segmented control (7 / 30 / 90 days style) on the right. **KPI strip:** `grid grid-cols-4 gap-[1px] rounded-[12px] overflow-hidden border border-newTableBorder bg-newTableBorder` (hairline grid). Tile `p-[16px] bg-newTableHeader gap-[6px]`: label `text-[12px] font-[500] uppercase tracking-[0.04em] text-textItemBlur`, value `text-[26px] leading-[32px] font-[600] tabular-nums`, context line 12px with a delta pill `px-[6px] rounded-[6px] font-[600]` green `#32d583` on `#32d583/10` ("▲ 12.4%") or red `#f97066`, + "vs. {previous}". A clickable tile drives the chart; the selected tile gets `bg-boxHover` + a 2px `bg-btnPrimary` bottom bar. **Chart card:** `p-[16px] bg-newTableHeader border rounded-[12px]`, title 15px/600, canvas `h-[320px]`. Chart.js line: `borderColor #612bd3`, `borderWidth 2`, `tension 0.3`, `pointRadius 0`, hover point 4px, fill gradient from `rgba(97,43,211,0.15)` to 0, a dashed (`[4,4]`) 1px **average line** in the tick color, x grid off, y grid `#2b2b2b` / `#e7e9eb`, ticks `#999999` / `#777b7f`, max 7 x-ticks ("MMM D") and 5 y-ticks, tooltip bg `#1e1d1d`, radius 8, padding 10, no color boxes. **Breakdowns:** up to 4 parts = a stacked 8px pill bar (`gap-[2px] rounded-full`) + legend rows (8px dot, label, value, % in a 44px column). 5 or more parts = a ranked bar list (`h-[32px]`, bars `bg-[#612bd3]/15 rounded-[6px]` sized against the max). **Top posts:** a table with uppercase 12px headers (Post / Published / metrics), rows `p-[8px] rounded-[8px] hover:bg-boxHover` with a 40px thumbnail. Loading = `animate-pulse` blocks of the same shape. Empty state = a 48px `#612bd3/10` circle icon + text + a "Refresh" button.

**E. Settings + onboarding (launch flow)**: `components/layout/settings.component.tsx`, `components/onboarding/onboarding.modal.tsx`. Settings = 260px tab list (Global Settings, Agents / Dev, Teams, Webhooks, Auto Post, Sets, Signatures, Integrations, Plugs, Apps). Tab row: `rounded-e-[8px] hover:bg-boxHover gap-[12px]`, active `bg-boxHover` + the same 4px gradient bar on the left. Content panel `p-[20px] gap-[24px]`. Onboarding modal: a 3-step stepper ("Connect Channels" → "Connect Agents" → "Watch Tutorial") made of `w-[32px] h-[32px] rounded-full` numbers (active `bg-boxFocused text-textItemFocused`, inactive `bg-newTableHeader`) joined by `w-[40px] h-[2px] bg-boxFocused` lines. Step 2 offers "Add to Claude / ChatGPT / Cursor / Grok Bot", MCP ("Sign in with Postiz (no API key)"), CLI and an API key with Reveal / Copy.

### 5.4 Core data objects (Prisma: `libraries/nestjs-libraries/src/database/prisma/schema.prisma`)

- **Integration** (a channel): `id, internalId, name, customName?, picture?, providerIdentifier` ('x', 'linkedin', 'linkedin-page', 'instagram', 'instagram-standalone', 'facebook', 'threads', 'tiktok', 'youtube', 'pinterest', 'reddit', 'bluesky', 'mastodon', 'telegram', 'discord', 'slack', 'gmb', 'dribbble', 'warpcast', 'vk', …), `type` ('social' | 'article'), `disabled, refreshNeeded, inBetweenSteps, postingTimes` (JSON, default `[{"time":120},{"time":400},{"time":700}]` = minutes after midnight), `customerId?, additionalSettings`.
- **Post:** `id, state` (QUEUE | PUBLISHED | ERROR | DRAFT), `publishDate, integrationId, content` (HTML), `group` (shared id for one composer submit across channels), `parentPostId` (threads/comments), `delay` (minutes, for comments), `title?, description?, settings?` (JSON per network), `image?` (JSON media array), `releaseId?, releaseURL?, publishedAt?, intervalInDays?` (repeat), `creationMethod` (UNKNOWN | WEB | MCP | API | AUTOPOST | CLI), `error?, note?`, `tags[]`.
- **Tags** `{id, name, color}` (the color paints the card header). **Customer** `{id, name}` groups integrations (agencies). **Media** `{id, name, path, type 'image'|'video', thumbnail?, alt?, fileSize, status}`. **Comments** `{content, userId, parentId, anchorStart/End, anchorQuote, resolvedAt}` (inline review comments). **Sets** `{name, content}` (saved composer presets). **Signatures** `{content, autoAdd}`. **Webhooks** `{name, url, integrations}`. **AutoPost** `{title, url (RSS), onSlot, addPicture, generateContent, integrations, active}`. **Plugs** `{plugFunction, data, integrationId, activated}` (e.g. auto-repost at N likes). Analytics metrics: `{label, data:[{date,total}], previous?, aggregation, breakdowns:[{values:[{label,total}]}]}`.

### 5.5 Notable UX patterns

- Hairline grids built from `gap-[1px]` over a line-colored parent (shell, KPI strip, date stepper). It looks crisp and needs no border math.
- A white "focused" pill for the active nav item / segment in dark mode (high contrast, unusual).
- One accent for "now / today / active edit" (`#fc69ff`), one brand purple for actions (`#612bd3`), one hot pink for AI and urgent actions (`#d82d7e`).
- Drag and drop rescheduling; drag a channel into a slot; hover-to-reveal "+" in empty slots; striped past cells with a "Date passed" hint.
- The tag color doubles as the card header color; the creation-method badge shows which posts an AI agent made.
- Global content vs. per-channel overrides, with a pink dot marking customized channels, and a counter that knows every network's limit.
- Modal opens frost the app behind (4px blur). Tooltips everywhere instead of labels. Mobile turns panels into bottom sheets.
- No command palette and no keyboard shortcuts (only Esc to close modals). The AI agent is a separate chat page (CopilotKit) plus a 44px pink sparkle "generator" in the calendar.
- Charts: Chart.js line with a gradient area + dashed average, plus the 6-slot categorical palette `--new-chart-1…6`.

---

## 6. Best elements to borrow

### Marketing site

1. **Rotating "works with" word in the hero h1.** Why: it names every integration in the most-read line without a logo wall, and the width-morphing slot keeps the line centered. Recipe: `<h1 class="font-jakarta font-extrabold text-[40px] leading-[44px] sm:text-[70px] sm:leading-[77px] text-center">Run your marketing on <br class="max-sm:hidden"/>autopilot with <Slot/></h1>`. Slot: `span.relative.inline-block.align-top.overflow-hidden` with style `{width: measuredWidth[i]+'px', height:'1.1em', padding:'0.24em 0', margin:'-0.24em 0', boxSizing:'content-box', transition:'width 600ms cubic-bezier(0.65,0,0.35,1)', maskImage:'linear-gradient(to bottom, transparent 0, #000 0.12em, #000 calc(100% - 0.12em), transparent 100%)'}`. Inside: `span.absolute.inset-x-0.flex.flex-col` with style `{top:'0.24em', rowGap:'calc(1.5em - 1.1em)', transform:`translateY(calc(-1.5em * ${i}))`, transition:'transform 600ms cubic-bezier(0.65,0,0.35,1)'}`. Words = `[...items, items[0]]`. Each word = `flex items-center gap-[0.17em] h-[1.1em]` + `img w-[0.93em] h-[0.93em] rounded-[27%] ring-1 ring-inset ring-white/25`. Timer: 4000ms on the first word, then 2800ms; at the cloned last item wait 600ms and reset to 0 with transitions off. Measure widths with hidden copies + ResizeObserver. Skip all of it under `prefers-reduced-motion`.
2. **Gradient bento feature cards with an eyebrow pill.** Why: every card carries a real product screenshot, and the shifting jewel-tone gradients keep a long feature list from looking repetitive. Recipe: wrapper `flex flex-wrap justify-center gap-3`; rows of widths 778+530 / 1320 / 530+778 / 1320 (alternating which side is wide). Card `p-10 rounded-[32px] border border-white/10 bg-gradient-to-br flex flex-col justify-between gap-[38px]`, gradients `from-[#4A0047] to-[#B611B0]`, `from-[#9033ED] to-[#3C0078]`, `linear-gradient(238deg,#5608d5,#24005e)`, `from-[#002584] to-[#24005E]`, `from-[#4C27E1] to-[#2F007B]`, `bg-gradient-to-bl from-[#7B08D5] to-[#390053]`. Content: pill `w-fit px-4 pt-2 pb-[9px] bg-white/15 rounded-full text-[18px] font-medium uppercase`, title `font-jakarta text-[38px] leading-[41.8px] font-semibold`, body `text-[22px] leading-[28.64px] max-w-[570px] text-white/90`, screenshot `rounded-[16px] w-full`. Full-width cards switch to `flex-row items-center`.
3. **Checkerboard "integration" cards (2-col, alternating text/mock order).** Why: a long list of integrations gets a rhythm from swapping the text and mock order, and each card shows the real prompt. Recipe: `grid grid-cols-2 max-sm:grid-cols-1 gap-3`. Card `flex gap-[40px] p-[40px] rounded-[32px] min-h-[636px]`, using `flex-col` on odd and `flex-col-reverse` on even items. Backgrounds cycle `linear-gradient(52deg,#7b08d5 9.85%,#390053 106.98%)`, `linear-gradient(199deg,#b611b0 -9.68%,#4a0047 109.72%)`, `linear-gradient(327deg,#164cd9 4.25%,#002584 74.87%)`, `linear-gradient(138deg,#4c27e1 9.56%,#2f007b 76.16%)`. Header `flex items-center gap-3`: 37px icon + `font-jakarta text-[38px] leading-[1.1] font-semibold`. The mock sits in a `bg-black rounded-[24px]` frame. Finish with a `col-span-2 min-h-[430px] flex-row` "API" card.
4. **Two-row hue-walking stat marquee.** Why: animated proof with numbers, and the gradient walk from blue to pink across the cards reads as one ribbon. Recipe: two `react-fast-marquee` rows (`speed` set so that a cycle is 39.48s, row 1 `direction="right"`, `pauseOnHover`), items `w-[270px] p-6 rounded-[20px] space-y-[14px]` with `background: linear-gradient(to left, A, B)` using the 7+7 pairs in §2.1. Number `font-jakarta text-[34px] leading-[37.4px] font-bold`, label `text-[18px] leading-[23.4px] line-clamp-1`, attribution `flex items-center gap-2` with a 24px icon + `text-[16px] text-white/60`.
5. **Hand-drawn doodle accents on a flat dark page.** Why: they give personality cheaply and steer the eye to key words and CTAs. Recipe: inline SVG paths, `fill="none" stroke-width="3"` (4 for the blue one), colors `#FC69FF`, `#FC7CFF`, `#618DFF`, `#9176FF`, `#8C70FF`, `#E57DFF`, white for the loops and arrows. Placement: an underline `absolute left-1/2 -translate-x-1/2 top-full -mt-[2px] w-[238px]` under a word inside the h2, an ellipse `absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2` around a word, loops pinned to the hero edges (`hidden lg:block absolute top-[296px] left-0`), and a curly arrow pointing at the CTA button.
6. **Giant wordmark footer CTA.** Why: it ends the page with a big brand moment. Recipe: `footer` > `div.relative.overflow-hidden.h-[770px].pt-[140px].px-12.bg-[#1A1919].rounded-t-[32px].flex.flex-col.items-center.gap-[65px]` > (h3 `font-jakarta text-[60px] leading-[66px] font-bold`, p `text-[22px] text-[#d1d1d1] max-w-[538px]`, white pill), then `img.sticky.bottom-[-32%]` of our own wordmark at ~1188px wide, filled with one accent color (theirs is `#E064FF`).

### Product app

7. **Hairline-gap app shell.** Why: dense and calm, it frames panels with 1px lines using no borders and works in both themes. Recipe: `body p-3` → `div.flex.gap-2` → rail `w-20 rounded-[12px] bg-[#1a1919]` + main `flex-1 rounded-[12px] overflow-hidden bg-[#212121] flex flex-col gap-px`. Top bar `h-20 px-5 bg-[#1a1919] flex items-center` with title `text-[24px] font-semibold` and right tools `gap-5 text-[#999]` split by `w-px h-5 bg-[#272626]`. Body `flex flex-1 gap-px` with panels `bg-[#1a1919] p-5` (list panel `w-[260px]`). Rail item `h-[54px] rounded-[12px] flex flex-col items-center justify-center gap-1 font-semibold text-[10px]`, active `bg-white text-[#1a1919]`. Light theme swaps to `#fff` / `#e7e9eb` / `#ebe8ff` / `#3900b2`.
8. **Week calendar with post cards.** Why: one glance shows what goes out where and when; it carries status, network and tag color, and you drag to reschedule. Recipe: `grid [grid-template-columns:136px_repeat(7,minmax(0,1fr))] gap-1 overflow-auto`, sticky headers `h-[62px] rounded-[8px] bg-[#1e1d1d]` (today `text-[#fc69ff]` + `w-1.5 h-1.5 rounded-full` dot), cells `min-h-[70px] rounded-[8px] border border-white/5`, past cells striped (`repeating-linear-gradient(135deg,#1a1919 0 4px,#161515 4px 8px)`), now-line `h-[3px] bg-[#fc69ff]` + chip `rounded-[6px] px-1.5 text-[12px] leading-5 font-medium text-black bg-[#fc69ff]`. Card: header `h-6 rounded-t-[10px] text-[11px] text-white` in the tag color (default `#612bd3`), revealing "Duplicate · Preview · Stats · Delete" on hover; body `rounded-b-[10px] p-2 bg-[#2c2b2b] flex gap-[5px] text-[14px]` with a 20px avatar + 12px network badge, a 1-line clamp, and time `text-[12px] text-white/50`. Published `ring-2 ring-green-500`, error `ring-2 ring-red-500`, both with an 18px corner dot. Empty-cell hover shows a 40px `#612bd3` "+" tile.
9. **Multi-channel composer: avatar picker + Global/per-channel tabs + limit-aware counter + live previews.** Why: this is the core cross-posting job. Write once, customize per network, and see each network's limit and real preview side by side. Recipe: modal card `rounded-[20px]` split into editor `flex-1 border-r border-[#252525]` | preview `w-[580px]`, headers `h-[65px] bg-[#0e0e0e] px-5 text-[20px] font-semibold`. Picker: 42px round avatars, selected `border-2 border-[#622FF6]`, unselected `grayscale`. Tabs: 40px `rounded-[8px] bg-[#212121]` tiles, globe first, active `border border-[#FC69FF] text-[#FC69FF]`, a pink 8px dot on customized channels. Counter chip `h-[30px] rounded-[6px] px-1.5 text-[10px] font-semibold` with `border-[#2c2b2b]`, turning `bg-[#FF3F3F]` when over the limit, and a hover popover listing "Channel (Network): n/limit" per channel using the limits in §5.3B. Footer `h-[84px] border-t`: Tags, Repeat, date picker, "Save as Draft" (`h-11 px-5 rounded-[8px] bg-[#313030]`), "Add to calendar" (`min-w-[180px] h-11 rounded-[8px] bg-[#612BD3]`) with a hover-revealed `bg-[#D82D7E]` "Post Now".
10. **Analytics KPI strip + gradient line chart with average.** Why: honest, scannable numbers with deltas, and the chart answers "is this above normal?" through the dashed average. Recipe: `grid grid-cols-4 gap-px rounded-[12px] overflow-hidden border border-[#2b2b2b] bg-[#2b2b2b]`. Tile `p-4 bg-[#1e1d1d] flex flex-col gap-1.5`: label `text-[12px] font-medium uppercase tracking-[0.04em] text-[#999]`, value `text-[26px] leading-8 font-semibold tabular-nums`, delta `px-1.5 rounded-[6px] font-semibold text-[#32d583] bg-[#32d583]/10` (down: `#f97066`). Selected tile `bg-[#201f1f]` + `absolute inset-x-0 bottom-0 h-0.5 bg-[#612bd3]`. Chart (Chart.js or Recharts equivalent): line `#612bd3` 2px, tension 0.3, no points, area gradient `rgba(97,43,211,.15)→0`, dashed `[4,4]` average line in `#999`, y grid `#2b2b2b`, no x grid, tooltip `#1e1d1d` radius 8. Use breakdown bars `bg-[#612bd3]/15 rounded-[6px] h-8` and the categorical palette `#338ced #e76624 #00a888 #d28e05 #e24d8b #0aac23`.

---

## 7. Screenshots (all under `/tmp/claude-0/s/732377128023/scratchpad/sites/postiz/`)

- `shots/desk_00.png`: hero at 1440×900 (laurels, h1 with "ChatGPT" in the rotating slot, icon wall, toggle, nav).
- `shots/desk_01.png`: hero demo video frame (ChatGPT mock on gradient) + "Trusted by customers" stat marquee.
- `shots/desk_02.png`: second marquee row + "Who is Postiz for?" personas with doodle icons.
- `shots/desk_03.png`: "See Postiz in action" video with purple glow.
- `shots/desk_04.png`, `desk_05.png`, `desk_06.png`, `desk_07.png`: "Power Your Content with AI" checkerboard agent cards (ChatGPT, Claude, Claude Code, Grok Bot, Hermes, Muse, Automate everything API mock).
- `shots/desk_07.png`–`desk_10.png`: "All the tools you need" bento (PLANNING calendar, AI agents, Design it with AI, Built for teams, Auto actions, Analytics).
- `shots/desk_10.png`, `desk_11.png`: "Publish to 30+ channels" tile wall + purple "Ready to get started?" banner.
- `shots/desk_12.png`–`desk_14.png`: "Wall of love" tweet masonry.
- `shots/desk_15.png`, `desk_16.png`: FAQ two-column accordion (closed).
- `shots/desk_17.png`, `desk_18.png`: footer CTA with giant pink wordmark, footer link columns, bottom bar.
- `shots/desk_full.png`: full-page capture (1440 × 17054).
- `shots/mobile_00.png`, `mobile_01.png`: 390px hero and the next screen.
- `shots/nav_dropdown_ai_agents.png`: AI Agents mega menu (3-col, #242323 panel). `shots/nav_dropdown_channels.png`: Channels menu.
- `shots/faq_open.png`: an opened FAQ item.
- `shots/pricing_0.png`, `pricing_1.png`, `pricing_2.png`: pricing hero, Monthly/Yearly toggle, 4 plan cards with the purple "Pro".
- `screenshot_fc_full.png`: Firecrawl full-page screenshot (1920 × 17054).
- `product_imgs/scheduling.png`: official product shot of the app calendar (rail, Channels panel, Create Post + AI buttons, week grid with tag-colored post cards). `product_imgs/analytics.png`: analytics chart mock.
- Raw data: `raw.html`, `main.css`, `fc.md`, `fc.html`, `computed.json`, `computed2.json`, `pricing_computed.json`, `svgs/*.svg` (doodles, logo, wordmark), `chunks/4232-81f371dc9845d331.js` (rotating word code).
