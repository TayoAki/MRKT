# MRKT — Complete Site Specification

> Single source of truth for the build. Builders work from this file only (plus the research files it cites in `../research/*.md`, which hold verbatim values scraped from the six source products). If this file and a research file disagree, **this file wins**. Never invent a value this file gives exactly; where a value is not given here, take it from the cited research section, not from memory.

## 1. Project overview

- **Product**: MRKT, "the open-source marketing suite". One app for six marketing jobs that normally live in six tools: CRM, email, website/blog, analytics, SEO and social scheduling. Everything shares one customer record, so a contact's page views, email opens, social clicks and deals sit on one timeline.
- **What we built it from** (synthesis, not a clone): the best UI ideas of Twenty (CRM), MailCheap (email), Ghost (publishing), Umami (analytics), OpenSEO (SEO) and Postiz (social). MRKT uses its own name, copy and brand. Never show another product's logo, name or copy as MRKT's. The only place their names appear is the honest "Inspired by great open source" credit strip (section 6.11) and the license notes.
- **Deliverables**
  - `/` — marketing homepage.
  - `/app/**` — the product UI with realistic, deterministic mock data and working client-side interactions (no backend).
- **Backend (added after v1 of this spec)**: the app is fully functional; see `README.md` for the database, auth, jobs, email, tracking, API and MCP. Data comes from the database, not the mock files (which now only feed the demo seed and the marketing page's illustrative scenes).
- **Stack**: Next.js 16.5 App Router (Cache Components + Partial Prefetching on, see 9.3), React 19, TypeScript, Tailwind CSS v4 (CSS-first `@theme`), `@phosphor-icons/react` v2. **No chart library**: every chart is hand-built SVG or CSS (the approach MailCheap and OpenSEO use).
- **Copy rules** (from MailCheap): sentence case everywhere, short labels, no exclamation marks, no filler helper text, numbers use `tabular-nums`. Never fabricate testimonials, customer logos or usage statistics. Pricing values are placeholders and are marked as such in code comments.

### 1.1 Route map

| Route | Screen | Borrowed from |
|---|---|---|
| `/` | Marketing homepage (section 6) | all six |
| `/app` | Home: cross-module overview | Umami metric strip + MailCheap overview + Twenty timeline |
| `/app/crm` | People record table + record side panel | Twenty record table / show page, OpenSEO selection dock |
| `/app/crm/pipeline` | Deals kanban | Twenty kanban |
| `/app/email` | Email overview + campaigns table | MailCheap overview + campaigns list |
| `/app/email/compose` | Campaign composer (Write → Review → Send) | MailCheap composer |
| `/app/email/automations` | Automation canvas | MailCheap automations |
| `/app/site` | Posts list | Ghost posts list + large collapsing title |
| `/app/site/editor` | Post editor + publish flow | Ghost Koenig editor + publish modal |
| `/app/analytics` | Web analytics dashboard | Umami overview |
| `/app/seo` | Keyword research | OpenSEO keyword research |
| `/app/seo/audit` | Site audit split view | OpenSEO site audit |
| `/app/social` | Content calendar + post composer modal | Postiz calendar + composer |

## 2. Design tokens

There are two surfaces with one shared type family and module palette:
- **Paper** (marketing): monochrome editorial. Base = MailCheap (`research/mailcheap.md` §2), panels = Umami, dark bands = MailCheap/Ghost.
- **Desk** (app): OpenSEO's "Optic" structure (`research/openseo.md` §5.1–5.2): a cool ground, an inset canvas, white panels with inset hairlines.

### 2.1 Color palette

#### Paper (marketing) — CSS variables in `:root`

| Token | CSS variable | Hex | Use |
|---|---|---|---|
| Site | `--site` | `#fafafa` | page background, header at 80% + blur |
| Background | `--background` | `#ffffff` | body, cards |
| Foreground | `--foreground` | `#0a0a0a` | text, headlines, dark bars |
| Card | `--card` | `#ffffff` | demo frame, cards |
| Primary | `--primary` | `#171717` | primary buttons |
| Primary foreground | `--primary-foreground` | `#fafafa` | text on primary |
| Muted | `--muted` | `#f5f5f5` | pills, hover, URL bar, active nav |
| Muted foreground | `--muted-foreground` | `#737373` | sub copy, labels, nav links |
| Ink 2 | `--ink-2` | `#525252` | panel body copy (Umami) |
| Border | `--border` | `#e5e5e5` | used at /60 and /70 alpha |
| Ring | `--ring` | `#a1a1a1` | focus ring at /50 |
| Panel | `--panel` | `#f5f5f5` | Umami feature panels (`rounded-[28px]`) |
| Night | `--night` | `#0e0d0b` | the dark band boxes (MailCheap agents band) |
| Night 2 | `--night-2` | `#15171a` | full-bleed dark sections, footer (Ghost) |
| Night card | `--night-card` | `#1c1b19` | cards on night |
| Night line | `--night-line` | `rgb(255 255 255 / 0.1)` | rings/borders on night |
| Night muted | `--night-muted` | `#a1a1a1` | body copy on night |
| Signal | `--signal` | `#d1ff19` | **the one brand accent**, used only on dark surfaces: eyebrows, terminal prompt glyphs, the final CTA button. Never on light backgrounds. |
| Highlight | `--highlight` | `color-mix(in oklab, var(--foreground) 12%, transparent)` | `.text-highlight` marker band |
| Terminal | `--terminal` | `#221f1b` | terminal card body (OpenSEO) |
| Terminal text | `--terminal-text` | `#d6d3ce` | terminal `<pre>` |
| Terminal dim | `--terminal-dim` | `#9c9fa5` | terminal comments and title |

Status accents (Tailwind v4 compiled hex, MailCheap): good `#009767` (emerald-600), good dot `#00bb7f` (emerald-500), warn dot `#f99c00` (amber-500), bad `#e40014` (red-600), bad dot `#fb2c36` (red-500), info dot `#00a5ef` (sky-500), neutral dot `#9f9fa9` (zinc-400).

#### Module tones (both surfaces)

Every module owns one tone, taken from Twenty's Radix main colors (`research/twenty.md` §5): step 9 for fills/charts, step 11 for text on tint, step 3 for tints. Use the tone for: the module icon, its tile, its chart series, its tag in cross-module lists.

| Module | id | Icon (Phosphor) | Tone (solid, `--tone`) | Text on tint (`--tone-ink`) | Tint (`--tone-tint`) |
|---|---|---|---|---|---|
| CRM | `crm` | `AddressBook` | `#3e63dd` (blue) | `#3a5bc7` | `#edf2fe` |
| Email | `email` | `PaperPlaneTilt` | `#30a46c` (green) | `#00824d` | `#e6f6eb` |
| Website | `site` | `Browser` | `#d6409f` (pink) | `#c2298a` | `#fee9f6` |
| Analytics | `analytics` | `ChartBar` | `#12a594` (turquoise) | `#00826d` | `#e0f8f3` |
| SEO | `seo` | `MagnifyingGlass` | `#f76a15` (orange) | `#d14e00` | `#ffefd6` |
| Social | `social` | `ShareNetwork` | `#8e4ec6` (purple) | `#8145b5` | `#f7edfd` |

Module tile (`ModuleIcon` component): `inline-grid place-items-center rounded-[0.3em]` with `background: var(--tone)` and a white glyph at 62% of the tile size (weight `fill`). Variant `soft`: `background: var(--tone-tint); color: var(--tone-ink)`.

#### Desk (app) — exact OpenSEO Optic light values

| Token | CSS variable | Value | Use |
|---|---|---|---|
| Ground | `--o-ground` | `#dfe6ec` | behind everything; sidebar sits on it |
| Canvas | `--o-canvas` | `#f2f5f8` | inset page surface |
| Canvas edge | `--o-canvas-edge` | `rgba(20,36,52,.1)` | 1px ring around canvas |
| Slab | `--o-slab` | `#ffffff` | panels |
| Slab edge | `--o-slab-edge` | `rgba(20,36,52,.1)` | panel inset hairline |
| Raised | `--o-raised` | `rgba(255,255,255,.74)` (hover `.95`) | secondary buttons, chips |
| Bar face | `--o-bar-face` | `rgba(255,255,255,.58)` | frosted search bar |
| Float face | `--o-float-face` | `rgba(255,255,255,.86)` | dialogs, selection bar, tooltips |
| Menu face | `--o-menu-face` | `rgba(236,242,248,.6)` | menus/popovers (with blur) |
| Switcher face | `--o-switcher-face` | `rgba(255,255,255,.5)` (hover `.66`) | workspace switcher, sidebar search |
| Well | `--o-well` | `rgba(16,32,48,.055)` | segmented control track |
| Field | `--o-field` | `rgba(255,255,255,.7)` | inputs |
| Line | `--o-line` | `rgba(20,36,52,.08)` | row separators |
| Line 2 | `--o-line-2` | `rgba(20,36,52,.14)` | stronger hairlines, control ring |
| Box edge | `--o-box-edge` | `rgba(20,36,52,.3)` | checkbox ring |
| Ink | `--o-ink` | `#0e1318` | primary text |
| Ink 2 | `--o-ink-2` | `#3d4652` | secondary text |
| Ink 3 | `--o-ink-3` | `#5a6370` | tertiary text, icons |
| Ink 4 | `--o-ink-4` | `#9aa2ac` | decoration only |
| Hover | `--o-hover` | `rgba(20,36,52,.045)` | row/item hover |
| Fill | `--o-fill` | `rgba(20,36,52,.05)` | neutral fills, kbd, how-to-fix box |
| Nav on | `--o-nav-on` | `rgba(20,36,52,.075)` | active sidebar row |
| Ghost | `--o-ghost` | `rgba(20,36,52,.12)` | skeleton bars |
| Track | `--o-track` | `rgba(20,36,52,.09)` | meter tracks |
| Accent | `--o-accent` | `#1a5fd8` | focus, links, selection, active nav icon |
| Accent tint | `--o-accent-tint` | `rgba(26,95,216,.1)` | "You" pill, badges |
| Selected row | `--o-sel` | `rgba(26,95,216,.095)` | current row strip |
| Checked row | `--o-checked` | `rgba(26,95,216,.05)` | checked rows |
| Warn | `--o-warn` | `#a65706` (tint `rgba(166,87,6,.09)`) | warnings |
| Bad | `--o-bad` | `#c0362c` (tint `rgba(192,54,44,.08)`) | errors, critical, negative delta |
| Good | `--o-good` | `#23794a` | positive delta |
| KD bands | `--o-kd-1..4` | `#2e9a5e` `#c99510` `#dd6e1f` `#d03a30` (text `#23794a` `#8f6a06` `#ae5216` `#b42f26`) | difficulty / health bands |
| Intent | `--o-intent-*` | informational `#0e8aa4`, commercial `#c27a10`, transactional `#2e9a5e`, navigational `#7a5bd6`, unknown `#9aa2ac` | intent dots |
| Scrim | `--o-scrim` | `rgba(214,224,234,.45)` + `backdrop-filter: blur(6px) saturate(1.2)` | dialog overlay |

App primary button is **ink**, not blue (brand consistency with the marketing site): `bg-[#171717] text-white hover:bg-[#171717]/85`. Blue `--o-accent` is reserved for focus, selection, links and the active nav icon.

Twenty CRM values used inside the CRM table and kanban (`research/twenty.md` §5): cell border `#f1f1f1`, header text `#999999`, cell text `#333333`, selected row `#f7f9ff`, focused cell outline `#8da4ef`, active card border `#abbdf9`, card bg `#fcfcfc`, card border `#ebebeb` (hover `#d6d6d6`), link pill border `#d6d6d6`.

Tag pairs (Twenty Radix 11 on 3), used for stages, statuses and labels: blue `#3a5bc7`/`#edf2fe`, purple `#8145b5`/`#f7edfd`, turquoise `#00826d`/`#e0f8f3`, sky `#00749e`/`#e1f6fd`, green `#00824d`/`#e6f6eb`, red `#ce2c31`/`#feebec`, orange `#d14e00`/`#ffefd6`, yellow `#a06e00`/`#fffab8`, pink `#c2298a`/`#fee9f6`, gray `#666666`/`#f1f1f1`, amber `#ad6200`/`#fff7c2`.

#### Gradients and decorations (verbatim)

- `.bg-dots` (MailCheap hero): `background-image: radial-gradient(circle at 1px 1px, color-mix(in oklab, var(--foreground) 14%, transparent) 1px, transparent 0); background-size: 22px 22px; mask-image: radial-gradient(60% 70% at 50% 0, #000 20%, #0000 70%)`.
- `.bg-dots-night`: same with `color-mix(in oklab, #fff 14%, transparent)`.
- `.text-highlight`: `background: linear-gradient(var(--highlight), var(--highlight)) no-repeat 0 88% / 100% .36em; box-decoration-break: clone; -webkit-box-decoration-break: clone; animation: highlight-in .8s cubic-bezier(.65,0,.35,1) .4s both` with `@keyframes highlight-in { 0% { background-size: 0 .36em } }`.
- `.text-highlight-signal` (on night): same with `--highlight: color-mix(in oklab, #d1ff19 28%, transparent)`.
- Hatch (unchecked/no data): `repeating-linear-gradient(135deg, var(--o-line-2) 0 1.5px, transparent 1.5px 4px)`.
- Past-cell stripes (calendar, light version of Postiz): `repeating-linear-gradient(135deg, #ffffff 0 4px, #f2f5f8 4px 8px)`.

#### Shadows (verbatim)

| Name | Value | Use |
|---|---|---|
| `shadow-border` | `0 0 0 1px #0000000f, 0 1px 2px -1px #0000000f, 0 2px 4px 0 #0000000a` | every white card on paper (MailCheap) |
| `shadow-border-hover` | `0 0 0 1px #00000014, 0 1px 2px -1px #00000014, 0 2px 4px 0 #0000000f` | hover |
| `shadow-float` | `0 0 0 1px #0000000f, 0 1px 2px -1px #0000000f, 0 2px 4px 0 #0000000a, 0 8px 24px -6px rgb(0 0 0 / .14)` | trust strip, floating bars |
| Demo frame | `0 0 0 1px rgb(0 0 0/.06), 0 2px 4px rgb(0 0 0/.04), 0 32px 64px -24px rgb(0 0 0/.18)` | hero demo browser frame |
| Pricing card | `0 0 0 1px rgb(0 0 0/.06), 0 2px 4px rgb(0 0 0/.03), 0 24px 48px -24px rgb(0 0 0/.16)` | pricing card |
| Scene window | `0 10px 28px -6px #1112180d, 0 2px 6px #00000005` | white windows inside Umami panels |
| Menu | `0 0 0 1px rgb(0 0 0/.06), 0 16px 40px -12px rgb(0 0 0/.3)` | mega menu, mobile menu |
| `o-panel` | `inset 0 0 0 1px rgba(20,36,52,.1)` | app panels |
| `o-canvas` | `0 0 0 1px rgba(20,36,52,.1)` | app canvas |
| `o-raised` | `inset 0 1px 0 rgba(255,255,255,.95), inset 0 0 0 1px rgba(20,36,52,.14), 0 1px 2px rgba(22,40,58,.08)` | app secondary buttons |
| `o-switcher` | `inset 0 0 0 1px rgba(20,36,52,.14), inset .616px .788px 0 rgba(255,255,255,.95)` | switcher, sidebar search |
| `o-lens` | `0 0 0 .5px rgba(20,36,52,.22), 2.586px 5.516px 18.2px -5.6px rgba(22,40,58,.14), 0 1px 2px rgba(22,40,58,.08)` | frosted search bar (+ `backdrop-filter: blur(24px) saturate(1.8)`) |
| `o-menu` | `0 0 0 .5px rgba(20,36,52,.22), 4.925px 17.336px 44px -14px rgba(22,40,58,.32), 0 4px 12px -4px rgba(22,40,58,.14)` | app menus, popovers, command panel |
| Side panel | `2px 4px 16px 0 rgba(0,0,0,0.161), 0 2px 4px 0 rgba(0,0,0,0.078)` | ⌘K panel, record panel (Twenty) |
| Twenty strong | `2px 4px 16px 0px rgba(0,0,0,0.161), 0px 2px 4px 0px rgba(0,0,0,0.078)` | kanban drag |

### 2.2 Typography

All via `next/font/google` in `src/app/layout.tsx`:

| Font | Loader | CSS variable | Tailwind class | Role |
|---|---|---|---|---|
| Newsreader (variable, `opsz` axis, weights 200–800) | `Newsreader({ subsets: ["latin"], variable: "--font-newsreader", axes: ["opsz"], style: ["normal","italic"] })` | `--font-newsreader` | `font-display` | every marketing h1/h2, pull-quotes, big numbers, giant footer wordmark |
| Geist | `Geist({ subsets: ["latin"], variable: "--font-geist-sans" })` | `--font-geist-sans` | `font-sans` (default) | all UI text, both surfaces |
| Geist Mono | `Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" })` | `--font-geist-mono` | `font-mono` | eyebrows/labels, URL pill, kbd hints, code pills, terminal, numbers in post rows |

Substitutions: OpenSEO's app uses Instrument Sans; MRKT uses Geist on the Optic scale instead (one UI family across both surfaces). Ghost uses Inter; Twenty uses Aleo + Host Grotesk + Azeret Mono on its site; MRKT replaces those with Newsreader + Geist + Geist Mono.

Fallback stacks: display `var(--font-newsreader), "Iowan Old Style", Georgia, serif`; sans `var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif`; mono `var(--font-geist-mono), ui-monospace, SFMono-Regular, Menlo, monospace`.

Global: `html { -webkit-font-smoothing: antialiased }`, `h1,h2,h3 { text-wrap: balance }`, `p { text-wrap: pretty }`.

#### Marketing type scale (MailCheap, measured)

| Element | Classes |
|---|---|
| Hero h1 | `font-display text-[2.1rem] leading-[1.05] font-[520] tracking-[-0.035em] sm:text-5xl lg:text-[3.6rem] xl:text-[4rem]` |
| Section h2 | `font-display text-[2.5rem] leading-[1.04] font-[420] tracking-[-0.02em] sm:text-5xl` |
| Statement paragraph | `font-display text-[1.75rem] leading-[1.25] font-[420] tracking-[-0.02em] sm:text-[2.5rem] lg:text-[2.75rem]` |
| Final CTA h2 | `font-display text-[2.75rem] leading-[1] font-[430] tracking-[-0.03em] sm:text-6xl` |
| Pull-quote | `font-display text-[1.625rem] leading-[1.2] font-[420] tracking-[-0.02em] sm:text-[2.125rem]` |
| Big stat number | `font-display text-[1.75rem] leading-none font-[440] tracking-[-0.04em] tabular-nums sm:text-5xl lg:text-6xl` |
| Panel title (Umami) | `text-[26px] font-medium tracking-[-0.043em] leading-[1.17]` |
| h3 (tile title) | `text-lg font-semibold tracking-tight` |
| Hero sub | `text-lg leading-8 text-muted-foreground` |
| Body (tile copy) | `text-[15px] leading-6 text-muted-foreground` |
| FAQ question (dark) | `text-[22px] sm:text-[28px] leading-[1.25]` |
| Eyebrow / labels | `font-mono text-[11px] tracking-wider uppercase text-muted-foreground` |
| Nav link | `text-[0.8rem] font-medium` (12.8px) |
| Big button | `h-11 px-5 text-[15px] font-medium` |

#### App type scale (Optic: 12 / 13 / 15 / 20 / 24 only)

Base text `text-[13px] leading-5`. Page h1 `text-2xl/8 font-semibold tracking-[-0.02em]` (24/32). Panel h2 / object title `text-[20px] leading-7 font-semibold`. Panel head title `text-[15px] font-semibold`. Labels `text-xs` (12). Big metric value `text-2xl/8 font-semibold tracking-[-0.02em] tabular-nums`. Weights 400/500/600 only in the app (exception: Umami metric strip value `font-bold`).

### 2.3 Spacing, radius, layout

- Marketing container: `mx-auto max-w-[72rem] px-4 sm:px-6 lg:px-8` (1152px). Narrow: section headers `max-w-2xl`, pull-quotes `max-w-[50rem]`, stats `max-w-4xl`, demo frame `max-w-[62rem]`.
- Marketing section padding: hero `pt-12 pb-20 sm:pt-16 lg:pt-20 lg:pb-28`; standard sections `py-20 sm:py-28`; pull-quote figure `pt-16 pb-14 sm:pt-24 sm:pb-20`.
- Marketing radius (base `--radius: .625rem`): buttons `rounded-lg` 10px (nav sm 8px), inner cards `rounded-xl` 14px, demo frame `rounded-2xl` 18px, tiles/stat/pricing `rounded-3xl` 22px, dark band `rounded-[2rem]`, Umami panels `rounded-[28px]`, pills `rounded-full`. **Note:** in Tailwind v4 the defaults are `rounded-xl` = 12px, `rounded-2xl` = 16px, `rounded-3xl` = 24px; set `--radius-xl: 14px; --radius-2xl: 18px; --radius-3xl: 22px` in `@theme` to match MailCheap.
- App: 4px scale. Page gutter 24px (`px-6`), panel gap 16px (`gap-4`), panel padding 20px (`p-5`), panel radius 14px, control radius 9px, small radius 6px, dialog radius 18px. Heights: sm 28, md 32, lg 40, table row 40 (CRM table row 32), search bar 50, dock 64.

### 2.4 Animations

| Name | Spec |
|---|---|
| UI default | `150ms cubic-bezier(.4,0,.2,1)` |
| `--ease-drawer` | `cubic-bezier(.32,.72,0,1)` |
| `--ease-snappy` | `cubic-bezier(.23,1,.32,1)` |
| `--ease-enter` | `cubic-bezier(.2,0,0,1)` |
| `--ease-standard` (Twenty) | `cubic-bezier(0.22,1,0.36,1)` |
| `animate-enter` | `enter 400ms var(--ease-enter) both; animation-delay: calc(var(--stagger,0) * 80ms)`; `@keyframes enter { from { opacity:0; transform: translateY(6px); filter: blur(2px) } }` |
| `animate-progress` | `grow-x calc(var(--for, 6000) * 1ms) linear both`; `@keyframes grow-x { from { transform: scaleX(0) } }` with `transform-origin: left` |
| `animate-rise` | `grow-y .7s var(--ease-snappy) both; animation-delay: calc(var(--i,0) * 45ms)`; `@keyframes grow-y { from { transform: scaleY(0) } }`, `transform-origin: bottom` |
| `animate-fill` | `grow-x 1s var(--ease-snappy) both` |
| `animate-type` | `clip-path` typing: `@keyframes type-out { from { clip-path: inset(0 100% 0 0) } to { clip-path: inset(0 0 0 0) } }`, `animation: type-out calc(var(--steps) * 24ms) steps(var(--steps)) both` |
| `animate-blink` | caret `blink 1.1s step-end infinite`; `@keyframes blink { 50% { opacity: 0 } }` |
| `animate-pop` | `pop .45s var(--ease-snappy) both`; `@keyframes pop { from { opacity:0; transform: translateY(8px) scale(.97) } }` |
| `animate-slide-in-right` | `slide-in-right 300ms var(--ease-standard) both`; `@keyframes slide-in-right { from { transform: translateX(100%) } }` |
| `animate-ping-slow` | Tailwind `animate-ping` for live dots |
| Buttons | `transition-[color,background-color,border-color,box-shadow,scale] duration-150 ease-out active:scale-[0.96]` |
| Arrow nudge | `group-hover:translate-x-0.5 transition-transform duration-150` |

Hover micro-demos (marketing bento, 6.5) use a custom variant: `@custom-variant tile-hover { @media (hover: hover) { :where(.group\/tile:hover) & { @slot; } } :where(.group\/tile[data-autoplay=playing]) & { @slot; } }`. Elements are written in their **end state**; the micro-demo animation is attached only under `tile-hover:`. Under `prefers-reduced-motion: reduce`, disable all keyframe animations (`animation: none !important`) and show end states.

## 3. Global styles

`src/app/globals.css` contains, in order:
1. `@import "tailwindcss";`
2. `@custom-variant tile-hover` (2.4).
3. `@theme inline` mapping: `--color-site`, `--color-background`, `--color-foreground`, `--color-card`, `--color-primary`, `--color-primary-foreground`, `--color-muted`, `--color-muted-foreground`, `--color-ink-2`, `--color-border`, `--color-ring`, `--color-panel`, `--color-night`, `--color-night-2`, `--color-night-card`, `--color-signal`, `--color-terminal`; all module tones as `--color-crm`, `--color-crm-ink`, `--color-crm-tint` (same for email, site, analytics, seo, social); `--font-sans`, `--font-mono`, `--font-display`; radii `--radius-xl: 14px; --radius-2xl: 18px; --radius-3xl: 22px`; shadows `--shadow-border`, `--shadow-border-hover`, `--shadow-float`.
4. `:root` with every paper and desk variable from 2.1.
5. Base: `html { -webkit-font-smoothing: antialiased; }`, `body { background: var(--site); color: var(--foreground); font-family: var(--font-sans); }`, `::selection { background: #d1ff19; color: #0a0a0a; }` (Signal selection is the one light-surface use of Signal), balance/pretty rules.
6. Utility classes: `.bg-dots`, `.bg-dots-night`, `.text-highlight`, `.text-highlight-signal`, `.hatch`, `.no-scrollbar`, `.tabular` (tabular-nums).
7. Keyframes from 2.4 + `animate-*` utilities via `@utility`.
8. Reduced motion block.

Body class: `min-h-full bg-site text-foreground antialiased`. `<html lang="en" className="{newsreader.variable} {geist.variable} {geistMono.variable} h-full">`.

## 4. Tailwind config

Tailwind v4 is CSS-first: **do not create `tailwind.config.ts`**. All tokens live in `globals.css` `@theme inline` (section 3). The scaffold's `next.config.ts` routes CSS through `@tailwindcss/turbopack`; keep it.

## 5. Shared components

All in `src/components/ui/` (both surfaces) unless noted. Class strings are exact.

### 5.1 Button (`ui/Button.tsx`)

Base (MailCheap): `inline-flex items-center justify-center gap-2 rounded-lg border border-transparent text-sm font-medium whitespace-nowrap transition-[color,background-color,border-color,box-shadow,scale] duration-150 ease-out outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.96] disabled:opacity-50 disabled:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0`.

| Variant | Classes |
|---|---|
| `primary` | `bg-primary text-primary-foreground hover:bg-primary/80` |
| `outline` | `border-border bg-background hover:bg-muted` |
| `secondary` | `bg-muted hover:bg-[#ebebeb]` |
| `ghost` | `text-muted-foreground hover:bg-muted hover:text-foreground` |
| `night` (primary on dark) | `bg-[#e5e5e5] text-[#171717] hover:bg-white` |
| `signal` (final CTA only) | `bg-signal text-black hover:bg-[#c4f000]` |
| `raised` (app secondary) | `bg-[var(--o-raised)] text-[var(--o-ink)] shadow-[var(--sh-o-raised)] hover:bg-white` |
| `ink` (app primary) | `bg-[#171717] text-white hover:bg-[#171717]/85` |
| `quiet` (app tertiary) | `text-[var(--o-ink-2)] hover:bg-[var(--o-hover)]` |

| Size | Classes |
|---|---|
| `xs` | `h-6 px-2 text-xs rounded-md` |
| `sm` | `h-7 px-2.5 text-[0.8rem] rounded-[8px]` |
| `md` (default) | `h-9 px-3` |
| `lg` | `h-11 px-5 text-[15px]` (marketing CTAs; trailing arrow icon → `pr-4`) |
| `app` | `h-8 px-3 text-[13px] rounded-[9px]` |
| `icon` | `size-8 p-0 rounded-[9px]` |

Buttons render a `next/link` `Link` when given `href`. Trailing `ArrowRight` icons get `transition-transform duration-150 group-hover:translate-x-0.5` (button has `group`).

### 5.2 Small parts

- **StatusBadge** (MailCheap): `inline-flex h-6 items-center gap-1.5 rounded-full pr-2.5 pl-2 text-xs font-medium text-foreground/80 shadow-border` + dot `size-1.5 rounded-full` (`good` `bg-[#00bb7f]`, `warn` `bg-[#f99c00]`, `bad` `bg-[#fb2c36]`, `info` `bg-[#00a5ef]`, `neutral` `bg-[#9f9fa9]`). Compact: `h-5 pr-2 pl-1.5 text-[11px]`.
- **Tag** (Twenty): `inline-flex h-5 items-center rounded px-1.5 text-[12px] font-medium whitespace-nowrap` with `color`/`background` from the tag pairs.
- **Chip** (MailCheap feature chip): `inline-flex h-6 items-center gap-1.5 rounded-full bg-card pr-2.5 pl-2 text-xs font-medium shadow-border` + 14px icon.
- **Kbd** (Optic): `inline-grid h-[18px] min-w-[18px] place-items-center rounded px-1 font-mono text-[11px] font-medium text-[var(--o-ink-2)] bg-[var(--o-fill)] shadow-[inset_0_0_0_1px_var(--o-line-2)]`.
- **Avatar**: deterministic initials avatar. `inline-grid shrink-0 place-items-center rounded-full font-semibold text-white` with background chosen from `["#3e63dd","#30a46c","#d6409f","#12a594","#f76a15","#8e4ec6","#e5484d","#00749e"]` by a string hash of the name; text 40% of size.
- **Favicon**: `inline-grid size-4 place-items-center rounded-[4px] text-[9px] font-semibold text-white` colored by hash of the domain, showing its first letter.
- **ModuleIcon**: see 2.1; props `module`, `size` (px), `variant` (`solid` | `soft`).
- **Delta** (Umami pill): `inline-flex h-5 items-center gap-1 rounded-full px-2 text-xs font-medium` green `text-[#00a544] bg-[#00a544]/10` with `ArrowUp` (weight bold, 11px) or red `text-[#e40014] bg-[#e40014]/10` with `ArrowDown`; prop `invert` flips the color for "lower is better" metrics.
- **Seg** (segmented control): paper version (MailCheap tabs) track `inline-flex items-center gap-1 rounded-full bg-foreground/[0.045] p-1 ring-1 ring-foreground/[0.06]`, item `relative flex h-9 items-center gap-2 rounded-full px-4 text-sm font-medium active:scale-[0.97]`, active `bg-card text-foreground shadow-border`, inactive `text-muted-foreground hover:text-foreground`. App version (Optic well) track `inline-flex rounded-[9px] bg-[var(--o-well)] p-[3px]`, item `h-[26px] px-2.5 rounded-[6px] text-[12px] font-medium text-[var(--o-ink-2)]`, active `bg-white text-[var(--o-ink)] shadow-[0_1px_2px_rgba(22,40,58,.12),inset_0_0_0_1px_rgba(20,36,52,.08)]`.

### 5.3 App primitives (`src/components/app/`)

- **Panel**: `rounded-[14px] bg-white shadow-[inset_0_0_0_1px_rgba(20,36,52,.1)]`; content padding `p-5` unless the panel holds a table (then head and table manage padding).
- **PanelHead**: `flex h-14 items-center gap-3 px-5`; title `text-[15px] font-semibold text-[var(--o-ink)]` + optional count `ml-1.5 font-normal text-[var(--o-ink-3)] tabular-nums`; right slot `ml-auto flex items-center gap-2`. Separated from body by `shadow-[inset_0_-1px_0_var(--o-line)]`.
- **PageHead** (Optic top-level): `flex flex-wrap items-end gap-4 pt-8 pb-5`; h1 `text-2xl/8 font-semibold tracking-[-0.02em] text-[var(--o-ink)]`; description `mt-1 text-[15px]/[22px] text-[var(--o-ink-2)]`; actions `ml-auto flex items-center gap-2`. Optional eyebrow above h1: module chip (`ModuleIcon` 16px soft + module name `text-xs font-medium text-[var(--o-ink-3)]`).
- **Metrics** (Optic `dl.o-metrics`): `dl flex flex-wrap gap-x-12 gap-y-4`; item: `dt text-xs text-[var(--o-ink-2)]`, `dd mt-1 flex items-baseline gap-2`: value `text-2xl/8 font-semibold tracking-[-0.02em] tabular-nums`, unit/band `text-[13px] text-[var(--o-ink-3)]`, delta `text-xs font-medium` (good `#23794a` / bad `#c0362c`).
- **MetricStrip** (Umami joined strip): `overflow-hidden rounded-[14px] bg-white shadow-[inset_0_0_0_1px_rgba(20,36,52,.1)]` > `grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))]` with cells `flex flex-col gap-2 px-6 py-4 shadow-[inset_-1px_0_0_var(--o-line),inset_0_-1px_0_var(--o-line)]` (last column without right line via `-mr-px` on the grid and `overflow-hidden` on the card): label `text-[13px] font-medium text-[var(--o-ink-3)]`, value `text-[32px] leading-10 font-bold tracking-[-0.02em] tabular-nums`, `Delta` pill. Optional `selected` cell: `shadow-[inset_0_-2px_0_var(--o-accent)]` (clickable, drives the chart).
- **SearchBar** (Optic frosted lens): `relative flex min-h-[50px] items-center gap-1 rounded-[14px] bg-[var(--o-bar-face)] pl-4 pr-[5px] py-[5px] backdrop-blur-[24px] backdrop-saturate-[1.8] shadow-[var(--sh-o-lens)]` + `before:` rim `before:absolute before:inset-0 before:rounded-[inherit] before:pointer-events-none before:bg-[linear-gradient(142deg,rgba(255,255,255,.55)_0%,transparent_35%)] before:shadow-[inset_0_0_0_1px_rgba(255,255,255,.75)]`. Input `flex-1 bg-transparent text-[15px] font-medium outline-none placeholder:text-[var(--o-ink-4)]`. Quiet tool buttons `h-10 px-2.5 text-[13px] font-medium`, separators `w-px h-6 mx-1.5 bg-[var(--o-line-2)]`, final `ink` button `h-10 px-5`. `/` focuses it.
- **SelectionDock** (Optic): when ≥1 row is checked, a 64px area animates open below the table panel (`grid-rows-[0fr]→[1fr]`, 220ms `cubic-bezier(.2,.8,.2,1)`) holding a frosted bar `mx-auto flex h-10 items-center gap-1 rounded-[14px] bg-[var(--o-float-face)] px-2 backdrop-blur-[24px] shadow-[var(--sh-o-menu)] text-[13px]`: "**3** selected" · quiet buttons · `Kbd` Esc to clear.
- **EmptyState**: left-aligned `SectionMessage`: 20px icon on the title line, title `text-[13px] font-semibold`, body `text-[13px] text-[var(--o-ink-2)] max-w-[520px]`, action under the text.

### 5.4 Charts (`src/components/charts/`), no library

- **AreaChart** (MailCheap): SVG `viewBox="0 0 600 200" preserveAspectRatio="none"` filling a relative box (`h-52 sm:h-64`); current series line 2px `currentColor` (`vector-effect: non-scaling-stroke`), area fill `linearGradient` `currentColor` stop-opacity `.1 → 0`; optional previous series dashed `stroke-dasharray="3 4"` at `text-[var(--o-ink-4)]`; end dot `size-2.5 rounded-full bg-current ring-4 ring-current/10` absolutely positioned (HTML, not SVG, so it stays round); gridlines = 4 absolutely positioned `border-t border-dashed border-[var(--o-line-2)]` rows; axis labels `text-[11px] text-[var(--o-ink-3)] tabular-nums`. Hover: vertical guide `w-px bg-[var(--o-ink)]/20` + tooltip `rounded-lg bg-white px-3 py-2.5 text-xs shadow-[var(--sh-o-menu)] min-w-36`. Color via `className="text-[...]"` on the wrapper.
- **Bars** (Optic CSS bar chart): wrapper `relative h-[184px]`; plot `absolute inset-x-0 top-0 bottom-6 grid grid-flow-col auto-cols-fr border-b border-[var(--o-line-2)]`; column `group flex flex-col justify-end items-center`; value label `mb-1 text-xs text-[var(--o-ink-3)] tabular-nums`; bar `w-[min(56%,36px)] min-h-[2px] rounded-t bg-[var(--bar)] transition-[height,background-color,box-shadow] duration-300` with hover `brightness-110 shadow-[0_0_14px_1px_color-mix(in_oklab,var(--bar)_40%,transparent),inset_0_1px_0_rgba(255,255,255,.35)]`; x labels row `absolute inset-x-0 bottom-0 h-6 grid grid-flow-col auto-cols-fr text-xs text-[var(--o-ink-3)] text-center`. `--bar` defaults to the module tone. Bars use `animate-rise` with `--i` index.
- **OverlapBars** (Umami): two series in one slot — back series (views) `fill: color-mix(in oklab, var(--bar) 40%, transparent)` stroke `70%`, front series (visitors) fill `60%` stroke `90%`, stroke-width 1, slot width 90% of the bucket, front bar 70% width centered; horizontal gridlines only `stroke: rgba(20,36,52,.08)`; ticks 12px `#666`; hovered bucket shows a full-height band `fill: rgba(20,36,52,.04)` and tooltip `grid min-w-32 gap-1.5 rounded-lg border border-[var(--o-line)] bg-white px-2.5 py-1.5 text-xs shadow-xl` with bold date title and rows `10×10 rounded-[2px] swatch + label + font-mono font-medium tabular-nums value`. Height 320px. Legend centered under: 8px dots + 13px labels.
- **Sparkline**: 2px polyline in `currentColor`, no fill, `h-8 w-24`.
- **ShareTable** (Umami metric table): header `h-10 grid grid-cols-[1fr_136px_88px] items-center px-4 text-[13px] font-medium text-[var(--o-ink-2)] bg-[var(--o-fill)]/50 shadow-[inset_0_-1px_0_var(--o-line)]`; rows `h-[37px] grid grid-cols-[1fr_136px_88px] items-center px-4 shadow-[inset_0_-1px_0_var(--o-line)] hover:bg-[var(--o-hover)]`: label (16px favicon/flag/icon + text, truncate) | `flex items-center justify-end gap-3`: share bar `w-[68px] h-1.5 rounded-full bg-[var(--o-track)]` with fill `bg-[var(--bar)]` width = pct, then `min-w-10 text-right text-[13px] text-[var(--o-ink-3)] tabular-nums` pct | `shadow-[inset_1px_0_0_var(--o-line-2)] pl-3 text-right text-[13px] font-bold tabular-nums` count. Footer link "More →" `h-10 px-4 text-[13px] text-[var(--o-ink-2)]`.

## 6. Marketing homepage `/` — section by section

Components in `src/components/site/`, one file per section, composed in `src/app/page.tsx`. Background is `bg-site` throughout unless stated. Every section's interactive parts are client components; everything else is server components.

### 6.0 Header (`SiteHeader.tsx`) — MailCheap header + OpenSEO mega menu

- `header sticky top-0 z-40 border-b border-border/60 bg-site/80 backdrop-blur-md`. Inner `mx-auto flex h-14 max-w-[72rem] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8`. Always the same look (no transparent state).
- Left: `Logo` = 24px ink square `rounded-[7px] bg-foreground` holding a white Newsreader "M" (`font-display text-[15px] font-[560] leading-none`), then "MRKT" `text-[17px] font-semibold tracking-tight`, `gap-2`.
- Center-right nav `hidden md:flex gap-1`: ghost `sm` buttons "Product ▾" (opens mega menu), "Workflows" (#workflows), "Open source" (#open-source), "Pricing" (#pricing), "Docs". Then "Sign in" ghost sm (href `/app`) and primary sm "Get started" with `ml-1.5` (href `/app`).
- Mega menu (OpenSEO recipe restyled): opens on hover/focus of "Product" with a `pt-2` bridge; panel `absolute top-full mt-2 w-[560px] rounded-2xl bg-card p-5 shadow-[0_0_0_1px_rgb(0_0_0/.06),0_16px_40px_-12px_rgb(0_0_0/.3)]`, `grid grid-cols-2 gap-x-8 gap-y-5`. Group labels `font-mono text-[11px] uppercase tracking-wider text-muted-foreground` ("Win customers": CRM, Email · "Get found": Website, SEO · "Measure and grow": Analytics, Social). Items `-mx-2 flex gap-3 rounded-lg px-2 py-1.5 hover:bg-muted`: `ModuleIcon` 28px + title `text-sm font-semibold` + desc `text-xs text-muted-foreground`. Footer chip "Open the app →" `mt-4 inline-flex h-8 items-center rounded-full bg-muted px-3 text-xs font-medium`. Item descriptions: CRM "Contacts, companies and a deal pipeline", Email "Campaigns, sequences and audiences", Website "Posts, pages and a newsletter archive", SEO "Keywords, rankings and site audits", Analytics "Cookie-free traffic and conversions", Social "One calendar for every network".
- Mobile (<md): links hidden; "Get started" stays; `size-8` ghost menu button opens a panel `fixed inset-x-3 top-16 rounded-2xl bg-card p-2` with the same menu shadow, rows `h-11 rounded-lg px-3 text-[15px] font-medium hover:bg-muted`.

### 6.1 Hero (`Hero.tsx`) — MailCheap hero + Postiz rotating slot + Ghost pill

- `section relative isolate overflow-hidden`; decoration `absolute inset-x-0 top-0 -z-10 h-[44rem] bg-dots`.
- Inner `mx-auto max-w-[72rem] px-4 pt-12 pb-10 text-center sm:px-6 sm:pt-16 lg:px-8 lg:pt-20`.
- Pill link (Ghost double-padding recipe, MRKT colors): outer `inline-flex rounded-full bg-foreground/[0.045] p-[3px] ring-1 ring-foreground/[0.06] animate-enter` → inner `inline-flex h-8 items-center gap-2 rounded-full bg-card px-3.5 text-[13px] font-medium shadow-border` with a 6px `bg-[#00bb7f]` dot, text "Open source · Self-host in one command", `ArrowRight` 14px muted. href `#open-source`.
- h1 (hero h1 classes, `mt-6`, `--stagger:1`): line 1 "Run your [slot]" / line 2 "from one open-source suite." Break after the slot (`<br className="hidden sm:block">`).
- **Rotating slot** (Postiz recipe, `RotatingWord.tsx` client): `span relative inline-block align-top overflow-hidden` with inline style `{ width: widths[i] + 'px', height: '1.1em', padding: '0.24em 0', margin: '-0.24em 0', boxSizing: 'content-box', transition: 'width 600ms cubic-bezier(0.65,0,0.35,1)', maskImage: 'linear-gradient(to bottom, transparent 0, #000 0.12em, #000 calc(100% - 0.12em), transparent 100%)' }`. Inner `span absolute inset-x-0 flex flex-col` with `{ top: '0.24em', rowGap: '0.4em', transform: translateY(calc(-1.5em * i)), transition: 'transform 600ms cubic-bezier(0.65,0,0.35,1)' }`. Words = `[...items, items[0]]`, each `flex h-[1.1em] items-center justify-center gap-[0.17em] whitespace-nowrap`: `ModuleIcon` at `0.78em` (style `width/height: .78em`, `rounded-[0.22em]`, `align-[calc(0.5cap_-_0.39em)]`, `drop-shadow-[0_0.04em_0.08em_rgb(0_0_0/0.18)]`) + word. Items: CRM, newsletter (email), website (site), analytics, SEO, social calendar (social). Timing: hold 4000ms on the first word, 2800ms after; at the cloned last item wait 600ms then reset to 0 with transitions off. Measure widths with hidden copies + `ResizeObserver`. Reduced motion: show "marketing" (no icon) statically. Include an `sr-only` sentence "Run your CRM, newsletter, website, analytics, SEO and social calendar from one open-source suite." and `aria-hidden` on the animated slot. SSR renders the first word with `width: auto` until measured.
- Sub (`mt-6 mx-auto max-w-md sm:max-w-2xl`, hero sub classes, `--stagger:2`): "MRKT puts contacts, email, publishing, analytics, SEO and social scheduling in one app with one customer record. Self-host it for free, or let us run it for you."
- CTAs (`mt-8 flex flex-wrap items-center justify-center gap-3`, `--stagger:3`): primary lg "Get started →" (href `/app`), outline lg "Self-host it" with `GithubLogo` icon (href `#open-source`).
- Note `mt-3 text-[13px] text-muted-foreground`: "No credit card. Every module on every plan."

### 6.2 Hero demo (`HeroDemo.tsx`, client) — MailCheap tabbed browser frame + Ghost floor + Umami caption

- Wrapper `relative mt-14 sm:mt-16 px-4 sm:px-6`; floor band (Ghost) `absolute inset-x-0 bottom-0 -z-10 h-1/2 bg-[#efefee]`; below the frame the section continues on `bg-[#efefee]` with `pb-16` for the caption, then the next section starts on `bg-site`.
- Tabs (paper `Seg`, centered, `animate-enter --stagger:4`): CRM, Email, Website, Analytics, SEO, Social, each with its `ModuleIcon` (14px, `soft` when inactive, `solid` when active; icons hidden < sm). The active tab shows a 2px progress line under its label (`absolute inset-x-4 bottom-1 h-0.5 rounded-full bg-foreground/20` with an inner `bg-foreground animate-progress` keyed per activation, `--for: 6000`). Auto-advance every 6000ms; clicking a tab selects it and pauses autoplay for 20s. Pause while the frame is off-screen (IntersectionObserver) and under reduced motion (no autoplay).
- Frame `mt-8 mx-auto max-w-[62rem] h-[30rem] sm:h-[34rem] lg:h-[36rem] rounded-2xl bg-card overflow-hidden` + demo frame shadow. Chrome bar `flex h-10 items-center border-b border-border/60 px-4`: three `size-2.5 rounded-full bg-border` dots (`gap-1.5`) and centered URL pill `mx-auto flex items-center gap-1.5 rounded-md bg-muted px-3 py-1 font-mono text-[11px] text-muted-foreground` with `Lock` 11px + path (`/crm/people`, `/email/campaigns`, `/site/posts`, `/analytics`, `/seo/keywords`, `/social/calendar`).
- Inside (`flex h-[calc(100%-2.5rem)]`): a 192px mini sidebar (`hidden sm:flex w-48 flex-col gap-0.5 border-r border-border/60 bg-[#fafafa] p-3`): logo row, then the six modules as items `flex h-8 items-center gap-2 rounded-md px-2 text-[12.5px] font-medium text-muted-foreground` with 16px soft ModuleIcons, active `bg-muted text-foreground`. Main area `flex-1 overflow-hidden p-5` renders the active module's **scene** with `animate-pop` on change:
  - **CRM**: mini record table (header row + 7 people rows, 32px rows, Twenty styles: chip + email + company favicon chip + stage Tag + `$` value), one row highlighted `bg-[#f7f9ff]` and a focused cell outline `outline outline-1 outline-[#8da4ef] rounded`.
  - **Email**: composer card (MailCheap): Subject row "Spring launch: six tools, one record", Preview row, toolbar (B I H2 list image), body with a heading and two lines; a slash menu popover (Heading 1 / Image / Button / Divider) appears after 1.2s.
  - **Website**: editor surface (Ghost): "+ Add feature image" muted, title (32px bold) "How we replaced six tools with one", excerpt line, Georgia body paragraph; top-right "Publish" pill button; after 2s a toast "Published to site and newsletter" slides in (`rounded-lg bg-foreground px-3 py-2 text-xs text-background`).
  - **Analytics**: MetricStrip (Visitors 24.9K +12%, Visits 32.6K +9%, Views 78.2K +15%, Bounce 38% −4% inverted→green, Duration 2m 41s +6%) at 0.85 scale + OverlapBars of 14 days in turquoise.
  - **SEO**: keyword overview: "open source crm" + Commercial intent dot; metrics Volume 14,800 · Difficulty 41 ● Medium · CPC $18.20; 12-bar monthly chart in orange; 4 keyword rows with KD mini bars.
  - **Social**: 5-day week grid (Mon–Fri, 3 hour rows 9:00 / 12:00 / 15:00) with post cards (purple header strip, 16px avatar + network glyph, one-line text, time) dropping in one by one (`animate-pop`, 150ms stagger), a pink-purple now-line across Wednesday.
- Caption under frame (Umami): `mt-6 text-center text-[15px] text-muted-foreground` (keyed fade) per tab: CRM "Every contact, company and deal in one spreadsheet-fast table." · Email "Write a campaign, check it, send it. Opens and clicks land on the contact." · Website "Publish a post to your site and newsletter in one step." · Analytics "Cookie-free analytics, tied to the people who convert." · SEO "Keyword research, rank tracking and site audits without another login." · Social "Plan a week of posts across every network on one calendar."

### 6.3 Statement (`Statement.tsx`) — Ghost statement paragraph, two-tone

- `section bg-site pt-20 pb-16 sm:pt-28`. Inner container. `p` statement classes, max `max-w-[56rem]`, left-aligned: ink "MRKT is one app for the whole marketing job: get found, win people over and keep them." + `text-muted-foreground` " Six focused tools, rebuilt around a single customer record, so nothing gets lost between tabs."
- Link `mt-8 inline-flex items-center gap-2 text-[17px] font-medium` "See how the modules fit together" + arrow (href `#modules`), `hover:underline underline-offset-4`.

### 6.4 Trust strip (`TrustStrip.tsx`) — MailCheap stats card, honest numbers

- `section px-4 pb-16 sm:pb-24`; `dl mx-auto grid max-w-4xl grid-cols-2 rounded-3xl bg-card py-7 sm:grid-cols-4 sm:py-10 shadow-float`. Cells `flex flex-col items-center gap-2 sm:gap-3 px-2 [&:not(:first-child)]:border-l border-border/70` (on mobile, 2×2: give cells 3–4 `max-sm:border-t max-sm:pt-6 max-sm:mt-6` and remove left border on cell 3). `dd order-first` big stat number classes; `dt text-xs sm:text-[15px] text-muted-foreground`.
- Values: "6" Tools in one app · "1" Customer record · "$0" Per-seat fees · "100%" Open source.

### 6.5 Modules bento (`ModulesBento.tsx` + `tiles/*.tsx`) — Umami label + MailCheap bento with micro-demos

- `section#modules py-20 sm:py-28`. Container. **Section label** (Umami two-tone rule): `div grid grid-cols-[fit-content(100%)_1fr] gap-y-[21px] pb-6 text-sm text-muted-foreground` with `before:content-[''] before:h-px before:bg-foreground before:row-start-1 before:col-start-1` and `after:content-[''] after:h-px after:bg-border after:row-start-1 after:col-start-2`; the text "Modules" sits in row 2 col 1. Then h2 (section h2 classes, `max-w-3xl`) "Six tools. One customer record." and `p mt-5 max-w-2xl text-[17px] leading-8 text-muted-foreground` "Each module is good enough to replace a tool you pay for today. Together they share contacts, events and content."
- Grid `mt-12 grid gap-4 sm:mt-16 lg:grid-cols-6`. Tile spans: CRM 4, Email 2 / Website 2, Analytics 4 / SEO 3, Social 3.
- Tile: `article group/tile relative flex flex-col overflow-hidden rounded-3xl bg-foreground/[0.035] ring-1 ring-foreground/[0.06]`, `data-autoplay` set to `playing` by an IntersectionObserver when the device has no hover (`matchMedia('(hover: none)')`). Text `px-6 pt-6 sm:px-8 sm:pt-8`: module chip row (`ModuleIcon` 20px solid + `font-mono text-[11px] uppercase tracking-wider text-muted-foreground` module name), h3 (tile title classes, `mt-4`) as a link to the module route with an `ArrowRight` that nudges, p `mt-1` body classes; optional feature chips `mt-4 flex flex-wrap gap-1.5` (Chip). Visual `mt-7 flex flex-1 items-center justify-center px-6 pb-6 sm:px-8 sm:pb-8` holding a white mini-UI `w-full rounded-xl bg-card shadow-border`.
- Tiles (copy + visual; animations only under `tile-hover:`):
  - **CRM** (span 4): h3 "Contacts, companies and deals"; p "A spreadsheet-fast table with inline editing, saved views and a drag-and-drop pipeline."; chips "Inline editing", "Kanban", "⌘K". Visual: 3 kanban columns (Meeting sky / Proposal turquoise / Won green tags + counts), cards `rounded bg-[#fcfcfc] border border-[#ebebeb] p-2 text-[12px]` (chip + amount). On hover the "Lumen Labs · $18,000" card slides from Meeting to Proposal (`translate-x` keyframe 700ms snappy) and the counts tick.
  - **Email** (span 2): h3 "Campaigns and automations"; p "Write with a slash menu, check before you send, and follow up on autopilot." Visual: email card (Subject row h-10, title, typed line with caret, slash menu `w-40 rounded-xl border bg-card p-1 shadow-lg` listing Heading / Image / Button). Hover: line types (`animate-type`, `--steps: 28`) then menu pops (`animate-pop` delay 700ms).
  - **Website** (span 2): h3 "Website and blog"; p "A calm editor that publishes to your site and your newsletter at once." Visual: editor with "Post title" placeholder → title typing "Field notes: spring" on hover, a "Publish" pill that presses (`press{40%{scale:.92}}` .32s at 900ms) then a green check "Live".
  - **Analytics** (span 4): h3 "Privacy-first analytics"; p "Visitors, sources and conversions without cookie banners, tied to real contacts."; chips "No cookies", "Funnels", "Goals". Visual: 4-cell metric strip (Visitors 24.9K +12% · Views 78.2K +15% · Bounce 38% −4% · Signups 412 +21%) over 14 turquoise bars that rise on hover (`animate-rise`, `--i`).
  - **SEO** (span 3): h3 "SEO research and audits"; p "Find keywords worth writing about, track rankings and fix site issues with a copyable prompt."; Visual: 4 keyword rows (keyword · volume · KD mini bar + number), KD bars fill on hover (`animate-fill`), and a site health line "Site health 86 · 3 critical" with the severity mix bar.
  - **Social** (span 3): h3 "Social scheduling"; p "Plan posts across every network on one calendar, with previews and limits per channel."; Visual: 5-column mini week (Mon–Fri headers 24px) with 4 post cards (header strip in purple / pink tag colors, network glyph, one line) that drop in on hover (`animate-pop` with 120ms stagger).

### 6.6 Pull-quote break (`PullQuote.tsx`) — MailCheap testimonial layout, used as a principle, not a fake testimonial

- `figure mx-auto max-w-[50rem] px-4 pt-16 pb-14 text-center sm:pt-24 sm:pb-20`. `blockquote` pull-quote classes: "“Your customer shouldn’t live in <span class='text-highlight'>six different databases</span>.”" `figcaption mt-6 flex items-center justify-center gap-2.5 text-sm text-muted-foreground`: 36px Logo tile + "The idea behind MRKT".

### 6.7 One record — dark band (`OneRecord.tsx`) — MailCheap dark box + Ghost lime eyebrow + Twenty timeline

- Wrapper `section px-2 sm:px-4`; box `mx-auto max-w-[calc(72rem+2rem)] overflow-hidden rounded-[2rem] bg-night text-white ring-1 ring-inset ring-white/10`; inner `relative isolate grid gap-12 px-5 py-16 sm:px-10 sm:py-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:px-14` + `bg-dots-night absolute inset-x-0 top-0 -z-10 h-96 opacity-60`.
- Left: eyebrow `font-mono text-[11px] uppercase tracking-[0.1em] text-signal` "One customer record"; h2 (section h2 classes, white, `mt-4`) "Every touchpoint lands on the same timeline."; p `mt-5 text-[17px] leading-8 text-white/70` "When someone reads a post, opens a campaign or clicks a social link, MRKT adds it to their record. Sales sees what marketing did, and marketing sees what closed."; list `mt-8 space-y-3 text-[15px] text-white/80` with 16px `Check` icons in signal: "Page views and sources from Analytics", "Opens and clicks from Email", "Rankings that brought them in from SEO", "Deals and notes from the CRM"; text links row `mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium` with `ArrowRight` in white/50: "Open a sample record" (`/app/crm`), "How tracking works" (`#faq`).
- Right (`OneRecordCard.tsx`, client, plays when in view): card `rounded-2xl bg-night-card ring-1 ring-white/10 p-5 sm:p-6`. Header: 40px Avatar "Maya Chen" + name `text-[15px] font-semibold` + "Head of Growth · Lumen Labs" `text-[13px] text-white/60`; right: Tag-like pill "Proposal · $24,000" (`rounded-full bg-white/[0.06] px-2.5 py-1 font-mono text-[11px] text-white/80 ring-1 ring-white/10`). Divider `my-5 h-px bg-white/10`. Timeline `ol relative space-y-4` with a 1px `bg-white/10` rail at `left-[11px]`: each item `grid grid-cols-[24px_1fr_auto] gap-3 items-start` = 24px `ModuleIcon` solid (rounded-full variant) + text (`text-[14px] text-white/90` with bold object, then `text-[12px] text-white/50` module name) + time `font-mono text-[11px] text-white/40`. Items (newest first), revealed one by one 350ms apart with `animate-pop`:
  1. Analytics — "Viewed **/pricing** for 3m 12s" — "Today 9:42"
  2. SEO — "Arrived from Google for **open source crm**" — "Today 9:40"
  3. Email — "Opened **Spring launch** and clicked 2 links" — "Yesterday"
  4. Social — "Clicked your LinkedIn post **Six tools, one record**" — "Mon"
  5. Website — "Read **How we replaced six tools with one**" — "Mon"
  6. CRM — "Deal **Lumen Labs · Annual** moved to Proposal" — "Fri"

### 6.8 Workflows (`Workflows.tsx` + `scenes/*.tsx`) — Umami scene panels

- `section#workflows py-20 sm:py-28`. Section label "Workflows" (6.5 recipe), h2 "Built for the work between tools.", p "The jobs that used to need three tabs and a spreadsheet are one flow in MRKT."
- Grid `mt-12 grid gap-4 md:grid-cols-2`. Panel `flex flex-col overflow-hidden rounded-[28px] bg-panel px-[30px] pt-[30px]`: title (panel title classes), copy `mt-3 mb-9 max-w-[28em] text-base leading-[1.48] tracking-[-0.019em] text-ink-2`, preview `mt-auto h-[282px] overflow-hidden` containing a window `rounded-[15px] border border-[#1010100a] bg-white p-[21px_23px_24px]` + scene window shadow, cut off by the panel's bottom edge (window taller than the preview). Scenes animate only while in view (`data-playing`; CSS `[data-playing=false] * { animation-play-state: paused }`).
  - **Write once, publish everywhere**: "Publish a post to your site, send it as a newsletter and queue it for social in one step." Window: Ghost publish summary: title "Ready, set, publish." in `#009554` + "Share it with the world." ink (20px bold), three rows with 16px icons and toggles on: "Website · Public", "Newsletter · Weekly · 4,312 subscribers", "Social · LinkedIn, X, Threads"; bottom button `bg-[#009554] text-white h-9 rounded-full px-4 text-sm font-semibold` "Publish & send, right now".
  - **See which channel pays**: "Follow a visitor from a search result or a social post all the way to a signed deal." Window: funnel (Umami funnel detail): 4 steps with 28px numbered circles `bg-[#f5f5f5]`, label, bar `h-2 rounded-full bg-[#f5f5f5]` with tone fill and bold %: Organic search 12,480 (100%, seo tone) → Viewed pricing 3,104 (24.9%, analytics) → Signed up 412 (3.3%, email) → Deal won 38 (0.3%, crm). Bars fill when playing.
  - **Automations across modules**: "When someone fills in a form, add them to the CRM, wait two days, then send the right email." Window: vertical mini canvas on `bg-[#f5f5f5]/60` with dot grid: trigger card "When someone / Submits the demo form" → "Add to CRM · Stage: New" card → wait pill "Wait 2 days" (`rounded-full bg-white h-8 px-3 text-xs shadow-border` + Clock icon) → condition card "If they / Opened the welcome email" with Yes/No labels. Cards `rounded-2xl bg-white shadow-border p-3` with `size-8 rounded-xl bg-[#f5f5f5]` icon square, `text-xs text-muted-foreground` kicker, `text-sm font-medium` title. A green live dot pings on the trigger.
  - **Audits that end in a fix**: "Find broken links and slow pages, then hand the fix to your AI agent with one copied prompt." Window: OpenSEO audit summary: "Issues 21 on 42 pages", severity mix bar (`flex gap-0.5 h-1.5 rounded-[3px] overflow-hidden`, critical `#c0362c` 4, warning `#a65706` 8, notice `#1a5fd8` 9), legend, then 3 issue rows (Broken internal link 3 · Missing title tag 1 · Images missing alt text 12) with a selected row (glass strip with 2px `#1a5fd8` left edge) and a "Copy prompt" button that flips to "Prompt copied" with a check when playing.

### 6.9 Agents (`Agents.tsx`) — OpenSEO skill chips + terminal on a panel band

- `section border-y border-border/70 bg-panel py-20 sm:py-24`. Container `grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16 items-center`.
- Left: eyebrow (section label recipe) "AI agents"; h2 "Your AI agent can run it too."; p `mt-5 text-[17px] leading-8 text-muted-foreground` "Every action in MRKT is available through the API and an MCP server. Ask your agent for a report, a campaign draft or a week of posts."; skill list `mt-8 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-3` (each `li` uses `grid-cols-subgrid col-span-2`): chip `font-mono text-[14px] rounded-md border border-border bg-[#ebebeb] px-2 py-[3px]` + blurb `text-[15px] text-muted-foreground`: `/weekly-report` "Sum up traffic, pipeline and campaigns." · `/draft-campaign` "Write next week's newsletter from your latest posts." · `/keyword-gaps` "Find keywords your competitors rank for and you don't." · `/plan-social` "Turn one post into a week of social updates." Buttons `mt-8 flex flex-wrap gap-3`: primary lg "Copy setup prompt" with `Copy` icon (copies a setup string, then shows a fixed toast "Copied" `rounded-[10px] bg-foreground px-[18px] py-3 text-sm font-medium text-background` bottom center for 1.6s), outline lg "Read the API docs".
- Right: terminal (OpenSEO) `overflow-hidden rounded-2xl bg-terminal shadow-[0_24px_48px_-24px_rgb(0_0_0/.45)]`: bar `flex items-center gap-2 border-b border-[#2a2a29] px-4 py-3` with three 10px `#313130` dots and label `font-mono text-[12px] text-[var(--terminal-dim)]` "agent · mrkt mcp"; `pre p-5 pb-6 font-mono text-[13px] leading-[1.7] text-[var(--terminal-text)] whitespace-pre-wrap`. Lines reveal one by one (180ms) when in view; glyphs `›` `✓` `↳` in `text-signal`, values in white, comments in dim:
  ```
  › Plan social posts for this week's blog post
  ✓ mrkt.site.get_post("six-tools-one-record")
  ✓ mrkt.social.list_channels()        # 4 channels
  ↳ Drafted 5 posts for LinkedIn, X, Threads, Bluesky
  ✓ mrkt.social.schedule(posts=5, days="Mon–Fri", at="09:00")
  ↳ Queued. Preview: /app/social
  › How did last week's campaign do?
  ✓ mrkt.email.get_report("spring-launch")
  ↳ 4,312 sent · 52.4% opened · 7.9% clicked · 3 deals touched
  ```

### 6.10 Integrations dome (`Integrations.tsx`) — Ghost dome

- `section flex flex-col items-center overflow-hidden pt-24 pb-[10vmin]`. `ul flex justify-center gap-6 sm:gap-12 -mb-56 lg:-mb-80 scale-[.6] sm:scale-75 lg:scale-100 origin-top` of 11 columns; column `flex flex-col gap-6 sm:gap-12` with vertical offsets in order `mt-10, -mt-10, mt-10, mt-20, mt-10, mt-20, mt-10, mt-0, mt-0, mt-10, mt-20` (applied to the column). Each column has 2 tiles (center columns 3). Tile `group relative grid size-24 place-items-center rounded-3xl border border-[#e5e5e5] bg-white` + shadow by distance from the center column: edge columns `shadow-sm`, next `shadow-md`, next `shadow-lg`, next `shadow-xl`, two center columns `shadow-2xl`. Glyph: Phosphor brand icon 44px in `text-foreground` (weight `fill` where it exists). Hover label `pointer-events-none absolute bottom-full mb-0 opacity-0 transition-all group-hover:mb-2 group-hover:opacity-100 whitespace-nowrap rounded-lg bg-[#18181b] px-3 py-2 text-xs leading-none text-white shadow-sm`. Icons (name → label): `LinkedinLogo` LinkedIn, `XLogo` X, `InstagramLogo` Instagram, `YoutubeLogo` YouTube, `TiktokLogo` TikTok, `FacebookLogo` Facebook, `ThreadsLogo` Threads, `PinterestLogo` Pinterest, `RedditLogo` Reddit, `DiscordLogo` Discord, `SlackLogo` Slack, `StripeLogo` Stripe, `GoogleLogo` Search Console, `GithubLogo` GitHub, `MastodonLogo` Mastodon, `ShopifyLogo` Shopify (if missing use `Storefront`), `WebhooksLogo` Webhooks, `TelegramLogo` Telegram, `TwitchLogo` Twitch, `WordpressLogo` WordPress (import), `FigmaLogo` Figma, `NotionLogo` Notion, `ZapIcon`→ use `Lightning` Zapier-style automations, `Code` REST API, `Terminal` MCP server. Verify each name exists in `@phosphor-icons/react`; substitute a generic icon if not.
- Copy block (sits over the lower tiles thanks to the negative margin; give it `relative z-10 bg-gradient-to-b from-transparent via-site/90 to-site pt-24`): eyebrow section label centered variant (just the mono label) "Integrations"; `h2 font-display text-4xl sm:text-5xl font-[420] tracking-[-0.02em] leading-[1]` "Works with what you already use."; `p mt-5 max-w-2xl mx-auto text-xl leading-tight text-ink-2` "Social networks, payments, chat, search, webhooks, a REST API and an MCP server. Bring your list from anywhere. **Yes, really.**"

### 6.11 Open source — dark principles panel (`OpenSource.tsx`) — Umami dark panel + Twenty plus-corner credit strip

- `section#open-source px-4 py-20 sm:py-28`. Panel `mx-auto max-w-[72rem] rounded-[28px] bg-[#0a0a0a] px-[4%] pt-16 pb-12 text-center text-white sm:pt-20`. Eyebrow `font-mono text-[11px] uppercase tracking-[0.1em] text-signal` "Open source"; h2 (section h2 classes, white, `mt-4`) "Own your marketing stack."; sub `mx-auto mt-5 max-w-xl text-lg text-[#d4d4d4]` "MRKT is open source. Run it on your own server, keep the data in your own database and change anything you like."
- Cards `mt-12 grid gap-4 text-left md:grid-cols-3`: `rounded-[28px] border border-[#262626] bg-[#171717] p-[30px]`; icon 24px `text-[#05df72]` (Phosphor, weight regular) `mb-[50px]`; title `text-[21px] font-medium tracking-[-0.02em]`; copy `mt-2 text-[15px] leading-6 text-[#a3a3a3]`. Cards: `TerminalWindow` "Self-host in one command" / "One Docker Compose file runs every module and the database. The hosted version runs the same code." · `Database` "Your data stays yours" / "Contacts, events and content live in your own SQLite or libSQL database. Export anything, any time." · `UsersThree` "No per-seat pricing" / "Invite the whole team. Pay for usage on the hosted plan, or nothing when you self-host."
- Self-host command `mt-10 inline-flex items-center gap-3 rounded-full bg-white/[0.06] px-4 py-2 font-mono text-[13px] text-white/80 ring-1 ring-white/10`: `$ docker compose up -d` + copy icon button.
- **Credit strip** (Twenty plus markers): `mt-14 text-left`; label `font-mono text-[11px] uppercase tracking-wider text-white/50` "Inspired by great open source"; strip `relative mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 border border-white/10 rounded` with each cell `px-4 py-4 [&:not(:last-child)]:border-r border-white/10` (and row borders on wrap): name `text-[15px] font-medium`, role `text-[13px] text-white/50`, license `mt-2 inline-flex rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10.5px] text-white/60`. Plus markers: 14px SVG `<path d="M1.5 7.5H13.5M7.5 13.5V1.5" stroke="#d1ff19" stroke-width="1.25"/>` absolutely at `-7.5px` on all four corners of the strip. Cells: Twenty — CRM — AGPL-3.0 · MailCheap — Email — AGPL-3.0 · Ghost — Publishing — MIT · Umami — Analytics — MIT · OpenSEO — SEO — MIT · Postiz — Social — AGPL-3.0. Under the strip `mt-4 text-[13px] text-white/50`: "MRKT is its own code base; its design learns from these projects. Thank you to their maintainers."

### 6.12 Pricing (`Pricing.tsx`, client) — MailCheap volume-slider card

- `section#pricing py-20 sm:py-28`. Centered header: section label (mono) "Pricing", h2 "Every module, on every plan.", sub `mt-5 text-[17px] leading-8 text-muted-foreground` "Plans grow with the contacts you market to, not the seats on your team. Self-hosting is free."
- Card `mx-auto mt-12 grid max-w-5xl overflow-hidden rounded-3xl bg-card lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]` + pricing card shadow.
- Left `p-6 sm:p-9`: row `flex items-center justify-between`: label `text-sm font-medium text-muted-foreground` "Contacts" + billing radio `rounded-xl bg-muted/70 p-1` options `h-8 rounded-lg px-3 text-sm` (checked `bg-background shadow-border`): "Monthly" / "Yearly" + `text-xs text-[#009767]` "2 months free". Volume `mt-6 font-display text-6xl leading-none font-[440] tracking-[-0.03em] tabular-nums sm:text-7xl` (e.g. "5,000"), line `mt-2 text-sm text-muted-foreground` "Up to **50,000** emails a month" (emails = contacts × 10). Bars `relative mt-8 h-32 sm:h-36`: six plan bars absolutely positioned, width 13.33%, left at `i * (100-13.33)/5 %`, heights 28% / 35% / 44.7% / 56.2% / 79.5% / 100%, `rounded-t-xl pt-2 text-center text-[10px] sm:text-xs font-semibold`, label = price; inactive `bg-foreground/[0.07] hover:bg-foreground/[0.12] text-muted-foreground`, active `bg-foreground text-background`; clicking selects. Range slider `mt-4 w-full slider-plans` (MailCheap CSS verbatim: `--thumb:1.75rem; --track:.5rem; --fill: calc(var(--thumb)/2 + (100% - var(--thumb)) * var(--ratio,0))`; track `height:.5rem; border-radius:999px; background: linear-gradient(to right, var(--foreground) var(--fill), var(--muted) var(--fill))`; thumb 28px `border:.4rem solid var(--foreground); background: var(--background); border-radius: 999px; box-shadow: 0 2px 8px #0003`, `:active` scale 1.08, focus-visible adds `0 0 0 4px` ring/50; `appearance:none` for webkit + moz). Ticks `mt-3 flex justify-between text-xs font-medium text-muted-foreground` (active foreground): 1K 5K 10K 25K 50K 100K.
- Plans (placeholder pricing, comment `// Placeholder pricing — replace before launch`): Starter 1,000 $19 · Growth 5,000 $49 · Scale 10,000 $79 · Pro 25,000 $149 · Business 50,000 $249 · Enterprise 100,000 $449. Yearly price = `round(monthly * 10 / 12)` and label "Billed yearly".
- Right `border-t border-border/70 bg-muted/40 p-6 sm:p-9 lg:border-t-0 lg:border-l`: plan name `text-sm font-medium` + rate pill `rounded-full bg-foreground/[0.06] px-2.5 py-0.5 text-xs text-muted-foreground` "$9.80 per 1,000 contacts" (price / contacts × 1000, 2 decimals); price `mt-4 text-5xl font-semibold tracking-tight tabular-nums` + "/month" `text-muted-foreground`; "Billed monthly" `text-sm text-muted-foreground`; `hr my-6 border-border/70`; "Every plan includes" `text-sm font-medium`; list `mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[13px]` with `Check` 14px muted: CRM and pipeline, Campaigns, Automations, Website and blog, Analytics, Keyword research, Rank tracking, Site audits, Social scheduling, AI agents and API, Unlimited seats, Chat support. Button primary lg full width `mt-8` "Start free trial →". Under: `mt-4 text-xs text-muted-foreground` "Self-hosting is free forever. **Read the guide**" (underlined link → `#open-source`).

### 6.13 FAQ + final CTA — dark (`FinalCta.tsx`, client accordion) — Twenty dark FAQ + MailCheap icon migration graphic

- `section#faq bg-night-2 text-white py-24 sm:py-[120px]`. Container.
- CTA block centered: migration graphic `flex items-center justify-center`: six module tiles overlapping (`flex -space-x-2`, each `ModuleIcon` 40px solid `rounded-[0.6rem] ring-4 ring-night-2`) → line `mx-3 h-px w-6 sm:w-10 bg-white/20` → 56px white tile `rounded-2xl bg-white` holding the Logo mark at 28px. h2 (final CTA h2 classes, `mt-10`) "Bring your stack.<br/>Keep one login." Sub `mt-5 text-lg text-white/60` "Import contacts, subscribers and posts from the tools you use today. Every module is ready on day one." Buttons `mt-8 flex flex-wrap justify-center gap-3`: `signal` lg "Get started →" (href `/app`) and outline-on-dark lg (`border-white/20 bg-transparent text-white hover:bg-white/10`) "Self-host it".
- FAQ list `mx-auto mt-20 md:w-2/3`: rows `group grid grid-cols-[14px_44px_1fr_36px] items-start gap-x-3 border-t border-white/20 py-6 last:border-b`: marker `mt-3 h-[7px] w-[14px] rounded-[1px] border border-white/40` (filled `bg-signal border-signal` when open); number `mt-1.5 font-mono text-[12px] text-white/40` "01"; question button `text-left` FAQ question classes `text-white/50 transition-colors duration-300 group-hover:text-white` (open: `text-white`); toggle `grid size-9 place-items-center rounded border border-white/30 transition-transform duration-200 hover:scale-[1.08]` with `Plus` that rotates 45° when open. Answer region `col-start-3 grid grid-rows-[0fr] transition-[grid-template-rows] duration-[400ms] ease-[cubic-bezier(0.4,0,0.2,1)]` → `grid-rows-[1fr]` when open, inner `overflow-hidden` `p pt-3 text-[16px] leading-7 text-white/60 max-w-2xl`. One open at a time; first open by default.
- Questions and answers:
  1. "Can I self-host MRKT?" — "Yes. One Docker Compose file runs every module and its SQLite database. Point it at a hosted libSQL database instead if you prefer."
  2. "Do I have to use all six modules?" — "No. Turn modules on or off for each workspace. Contacts are shared, so a module you add later starts with your full history."
  3. "How is MRKT priced?" — "By the contacts you market to, not by seats. Every plan includes every module, and self-hosting is free."
  4. "Can I bring my data from other tools?" — "Yes. Import contacts and deals from CSV, subscribers from your newsletter tool and posts from RSS. Imported history shows up on each contact's timeline."
  5. "Does analytics need a cookie banner?" — "No. Page analytics don't use cookies and don't store personal data until a visitor identifies themselves, for example by signing up."
  6. "Does it work with AI agents?" — "Yes. Every action in the app is available through the REST API and an MCP server, so an agent can draft, schedule and report for you."

### 6.14 Footer (`SiteFooter.tsx`) — MailCheap columns + Postiz giant wordmark

- `footer relative overflow-hidden bg-night-2 text-white` (continues the dark FAQ). Inner container `border-t border-white/10 pt-12 pb-8`. Grid `gap-10 md:grid-cols-[minmax(0,1fr)_auto]`. Left: Logo (white variant: white square with black M) + tagline `text-sm text-white/60 max-w-xs` "The open-source marketing suite."; GitHub pill `h-8 rounded-full bg-white/[0.06] pl-1 pr-3 text-sm ring-1 ring-white/10` with 24px white circle holding `GithubLogo` + "Star on GitHub". Right `nav grid grid-cols-2 gap-x-12 gap-y-8 sm:grid-cols-4`: heads `font-mono text-[11px] uppercase tracking-wider text-white/50`, links `text-sm text-white/75 hover:text-white`, list `mt-3 flex flex-col gap-2`. Columns: Product (CRM, Email, Website, Analytics, SEO, Social → app routes), Resources (Docs, API, MCP server, Self-hosting, Changelog), Company (About, Open source, Pricing, Contact), Legal (Terms, Privacy, Licenses).
- Bottom bar `mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-white/50`: "© 2026 MRKT" left; right "Inspired by six open-source projects".
- Giant wordmark (Postiz): `div aria-hidden className="pointer-events-none select-none font-display font-[520] leading-[0.75] tracking-[-0.05em] text-[29vw] text-white/[0.06] text-center -mb-[4vw] mt-6"` text "MRKT".

## 7. Product app `/app/**`

### 7.0 Shell (`src/app/app/layout.tsx` + `src/components/app/AppShell.tsx`, `Sidebar.tsx`, `CommandMenu.tsx`)

- Root `div.flex h-dvh overflow-hidden bg-[var(--o-ground)] text-[13px] leading-5 text-[var(--o-ink)]`.
- **Sidebar** (Optic): `hidden md:flex w-60 shrink-0 flex-col px-2 pt-3 pb-3` (nav groups `space-y-2.5`, footer is one 44px row: avatar + name + "Owner", then Help and Settings as 28px icon buttons) (transparent on the ground). Top: Logo row `flex h-8 items-center gap-2 px-2` (Logo mark 20px + "MRKT" `text-[15px] font-semibold tracking-tight`). Workspace switcher `mt-2 flex min-h-12 items-center gap-2.5 rounded-[9px] bg-[var(--o-switcher-face)] px-2 py-1.5 shadow-[var(--sh-o-switcher)] hover:bg-white/66`: 24px tile `rounded-[6px] bg-[#1b232c] text-white text-[11px] font-semibold uppercase` "NS"; name `text-[13px] font-semibold` "Northwind Studio"; domain `text-xs text-[var(--o-ink-3)]` "northwind.studio"; `CaretUpDown` 14px. Search button `mt-2 flex h-8 w-full items-center gap-2 rounded-[9px] bg-[var(--o-switcher-face)] px-2.5 text-[var(--o-ink-3)] shadow-[var(--sh-o-switcher)]`: `MagnifyingGlass` 14px + "Search" + `ml-auto` Kbd "⌘K" (opens CommandMenu).
- Nav (`mt-3 flex-1 overflow-y-auto space-y-4`). Groups with labels `flex h-7 items-center px-2 text-xs font-medium text-[var(--o-ink-3)]`. Row `flex h-8 items-center gap-2 rounded-[9px] px-2 text-[13px] font-medium text-[var(--o-ink-2)] hover:bg-[var(--o-hover)]`; icon 16px in the module tone (weight `duotone`); active `bg-[var(--o-nav-on)] text-[var(--o-ink)] font-semibold` (icon weight `fill`). Optional count right `ml-auto text-xs text-[var(--o-ink-3)] tabular-nums`.
  - (no label) Home `House` → `/app`
  - CRM: People `/app/crm` (count 2,184), Pipeline `/app/crm/pipeline`
  - Email: Campaigns `/app/email`, Compose `/app/email/compose`, Automations `/app/email/automations`
  - Website: Posts `/app/site`, Editor `/app/site/editor`
  - Analytics: Overview `/app/analytics`
  - SEO: Keywords `/app/seo`, Site audit `/app/seo/audit`
  - Social: Calendar `/app/social`
  - Group label row shows the module's 16px soft ModuleIcon? No: label text only; the row icons carry the tone. Active detection: exact match for `/app`, prefix match otherwise but the most specific route wins.
- Footer (`shadow-[inset_0_1px_0_var(--o-line)] pt-2 mt-2`): rows "Help & docs" (`Question`), "Settings" (`Gear`), then user row: 24px Avatar "Ana Ruiz" + name + `text-xs text-[var(--o-ink-3)]` "Owner".
- **Canvas**: `flex min-w-0 flex-1 flex-col md:my-2 md:mr-2 md:rounded-[14px] bg-[var(--o-canvas)] shadow-[var(--sh-o-canvas)] overflow-hidden` → scroll area `flex-1 overflow-y-auto` → page content `px-6 pb-8` (pages render their own `PageHead`). Full-bleed pages (editor, automations canvas, calendar) set their own layout inside.
- **Mobile** (<768): top bar `flex h-12 items-center gap-2 border-b border-[var(--o-line)] bg-white px-3` with menu button (`List`) + Logo + search button; the sidebar opens as a drawer `fixed inset-y-0 left-0 z-50 w-72 bg-[var(--o-float-face)] backdrop-blur-[24px] p-2 shadow-[var(--sh-o-menu)]` over a scrim.
- **CommandMenu** (Twenty side panel): `⌘K`/`Ctrl+K` toggles; `/` focuses page search if the page has one, otherwise opens the menu; `Esc` closes. Panel `fixed inset-y-2 right-2 z-50 w-[400px] max-w-[calc(100vw-16px)] flex flex-col overflow-hidden rounded-[14px] bg-white shadow-[side panel shadow] animate-slide-in-right`; scrim `fixed inset-0 z-40 bg-[var(--o-scrim)] backdrop-blur-[6px] backdrop-saturate-[1.2]`. Top bar `flex h-12 items-center gap-2 border-b border-[#ebebeb] bg-[#fcfcfc] px-3`: `MagnifyingGlass` + input "Type anything…" `flex-1 bg-transparent text-[13px] outline-none` + Kbd Esc. List `flex-1 overflow-y-auto p-2`: group headings `px-2 pt-2 pb-1 text-[11px] font-semibold text-[#b3b3b3]`; items `flex h-8 items-center gap-2 rounded-lg px-2 text-[13px] text-[#333]` with 16px icon in a `size-6 grid place-items-center rounded-md bg-[#f1f1f1]` square and right hint `ml-auto flex gap-1` Kbd keys; highlighted `bg-black/[0.04]`. Groups: **Navigate** (Go to Home `G H`, People `G P`, Pipeline `G D`, Campaigns `G E`, Posts `G W`, Analytics `G A`, Keywords `G S`, Social calendar `G C`), **Create** (New contact, New campaign → compose, New post → editor, Schedule a social post → `/app/social?compose=1`), **Recent records** (5 people from mock data → `/app/crm?person=<id>`). Filter by the query (case-insensitive substring across label and group). Arrow keys move, Enter runs (router.push), mouse hover highlights. Also support `G` then letter sequences globally (within 800ms) when focus isn't in an input.
- Toaster: `src/components/app/Toast.tsx` minimal context: fixed bottom-center `rounded-[10px] bg-[#0e1318] px-[18px] py-3 text-[13px] font-medium text-white shadow-lg animate-pop`, auto-hide 2s.

### 7.1 Home `/app` (`src/app/app/page.tsx`)

- PageHead: h1 "Good morning, Ana", description "Here's what happened across Northwind Studio in the last 30 days." Actions: app Seg "7 days / 30 days / 90 days" (30 active) + `ink` button "New" with `Plus` (opens CommandMenu create group).
- MetricStrip (5 cells, cross-module, each label prefixed by a 14px soft ModuleIcon): Visitors 24.9K +12% (analytics) · New contacts 1,284 +18% (crm) · Email open rate 52.4% +3.1% (email) · Pipeline $412K +9% (crm) · Top-10 keywords 38 +6 (seo). Cells link to their module.
- Row `mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]`:
  - Panel "Audience growth": PanelHead title + legend (line swatch "This period", dashed swatch "Previous period"). Body `p-5`: headline `text-[32px] font-semibold tracking-tight tabular-nums` "15,541" + `text-[13px] text-[#23794a]` "+1,304 in 30 days" + AreaChart (analytics tone) with previous period dashed.
  - Panel "Today": a schedule list mixing modules: rows `flex gap-3 py-2.5 shadow-[inset_0_-1px_0_var(--o-line)]` with 20px ModuleIcon, title `font-medium`, meta `text-xs text-[var(--o-ink-3)]`, time right mono: "09:00 LinkedIn post · Six tools, one record" (social), "10:30 Campaign sends · Spring launch to 4,312" (email), "12:00 Demo · Lumen Labs with Theo Park" (crm), "14:00 Post goes live · Field notes: spring" (site), "16:00 Rank check · 120 keywords" (seo).
- Row `mt-4 grid gap-4 lg:grid-cols-3`:
  - Panel "Pipeline" (crm): stacked stage bar (`flex h-2 gap-0.5 rounded-full overflow-hidden`, stage colors) + legend rows stage · count · amount; link "Open pipeline →".
  - Panel "Recent campaigns" (email): 4 rows: subject, StatusBadge, open % right.
  - Panel "Top pages" (analytics): ShareTable with 6 rows.
- Panel "Activity" (full width, Twenty timeline): grouped "Today" / "Yesterday" headings `text-xs font-medium text-[var(--o-ink-3)]`; rows `grid grid-cols-[24px_1fr_auto] gap-3 py-2` with 24px Avatar, sentence (`<b>` for object names, module name as Tag), time mono `text-xs text-[var(--o-ink-3)]`. 8 rows across modules.

### 7.2 CRM people `/app/crm` (Twenty record table + side panel)

- PageHead: eyebrow module chip "CRM"; h1 "People" + count `ml-2 text-[var(--o-ink-3)] font-normal` "2,184"; actions: raised "Import", ink "+ New person".
- Panel holding the table. View bar `flex h-10 items-center gap-2 px-3 shadow-[inset_0_-1px_0_var(--o-line)]`: view picker "≡ All people · 24 ⌄" (`ListBullets` icon, `text-[13px] font-medium`), saved view tabs (Seg app): All, Customers, Leads, Newsletter. Right: quiet buttons "Filter" (`Funnel`, Kbd F), "Sort" (`ArrowsDownUp`), "Fields" (`SlidersHorizontal`), search input 200px `h-7 rounded-[9px] bg-[var(--o-field)] shadow-[inset_0_0_0_1px_var(--o-line-2)] px-2 text-[13px]`.
- Table (Twenty, exact): horizontally scrollable `overflow-auto`; `table` with `border-separate border-spacing-0 text-[13px] text-[#333]`. Header row `h-8`, header cells `sticky top-0 bg-white px-2 text-left font-medium text-[#999] border-b border-r border-[#f1f1f1] whitespace-nowrap` each with a 16px field-type icon (`TextAa`, `At`, `Buildings`, `Briefcase`, `Tag`, `CurrencyDollar`, `Calendar`, `Star`, `UserCircle`) + label; `hover:bg-[#fcfcfc]`. Columns: [checkbox 28px] · Name (sticky left, min 220px) · Email (220) · Company (180) · Job title (180) · Stage (130) · Lifetime value (130, right-aligned) · Last touch (160: module Tag + relative time) · Score (110: 5 stars) · Owner (150) · Added (130) · [+ column 32px]. Body rows `h-8`; cells `px-2 border-b border-r border-[#f1f1f1] bg-white whitespace-nowrap truncate max-w-[...]`; selected row cells `bg-[#f7f9ff]`; hover row `bg-[#fcfcfc]`.
  - Name cell: 14px Avatar (rounded-full) + name `font-medium`; on hover show an "Open" quiet button (`ArrowsOutSimple` 14px) at the right that opens the side panel.
  - Email: link pill `inline-flex h-5 items-center rounded-full border border-[#d6d6d6] bg-black/[0.02] px-2 text-[12px]`.
  - Company: Favicon + name chip.
  - Stage: Tag (Lead gray, Subscriber sky, MQL purple, Opportunity orange, Customer green, Churned red).
  - Score: 5 `Star` icons 12px, filled `#ffb224` (weight fill) for the score, else `#e0e0e0`.
  - Owner: 16px Avatar + first name.
- **Interactions** (client): click a cell = focus it (`outline outline-1 -outline-offset-1 outline-[#8da4ef] rounded` overlay via `relative` cell + absolute inset span); arrow keys move focus; `Enter` or typing edits text cells in place (input `absolute inset-0 w-[calc(100%+2px)] px-2 bg-white outline outline-1 outline-[#8da4ef] rounded shadow-[0_2px_4px_rgba(0,0,0,.08)]`), `Enter` commits, `Esc` cancels; Stage cell opens a small menu (`o-menu` styles) to pick a stage; `Backspace` clears a text cell. Checkbox column selects rows (header checkbox = all) → SelectionDock below the panel: "**N** selected · Add to list · Send campaign · Export · Delete" + Esc. Sorting by clicking a header (arrow icon) and the view tabs filter rows. Footer row `h-8 text-[12px] text-[#999]`: first cell "24 people", Lifetime value cell "Sum $" + the computed sum of the visible rows, others "Calculate ⌄" on hover.
- **Record side panel** (Twenty show page in a panel): opens on "Open" or `?person=<id>`; `fixed inset-y-2 right-2 z-40 w-[480px] max-w-[calc(100vw-16px)] rounded-[14px] bg-white shadow-[side panel] animate-slide-in-right flex flex-col`. Top bar `h-12 border-b border-[#ebebeb] bg-[#fcfcfc] px-3 flex items-center gap-2`: close `X`, "People / Maya Chen" breadcrumb, next/prev arrows. Header `px-6 pt-6`: 48px Avatar, name `text-[20px] font-semibold`, "Head of Growth at Lumen Labs" muted, Stage Tag; actions row raised sm: "Email", "Add note", "Add to deal". Tabs `mt-4 flex gap-4 border-b border-[#ebebeb] px-6 text-[13px]` (Timeline active with `shadow-[inset_0_-2px_0_#333]`, Fields, Emails, Notes). Fields: `dl grid grid-cols-[110px_1fr] gap-y-2.5` with 16px icon + muted label and values. Timeline: the cross-module timeline (6.7 items, light styles: 24px ModuleIcon solid round, text `text-[13px]`, meta `text-xs text-[var(--o-ink-3)]`) grouped Today / Yesterday / Earlier, plus one Twenty "updated 2 fields" row with an expandable diff card (`rounded-lg border border-[#ebebeb] bg-[#fcfcfc] p-3 text-[12px]`: "Stage: MQL → Opportunity", "Owner: — → Ana Ruiz").

### 7.3 CRM pipeline `/app/crm/pipeline` (Twenty kanban)

- PageHead: chip "CRM", h1 "Pipeline", description "$412,300 open across 15 deals." Actions: app Seg "Board / Table" (Board active), ink "+ New deal".
- Board `flex gap-0 overflow-x-auto rounded-[14px] bg-white shadow-[o-panel] min-h-[560px]`. Columns (Twenty): `w-[240px] shrink-0 px-2 pb-2 [&:not(:first-child)]:border-l border-[#f1f1f1]`. Header `flex h-10 items-center gap-2 px-1`: stage Tag + count `text-[#999] text-[13px]` + total `ml-auto text-[12px] text-[#999] tabular-nums` (e.g. "$84K"); hover reveals `+` and `DotsThree` quiet icon buttons. Stages + tag colors: New (red), Qualified (purple), Meeting (sky), Proposal (turquoise), Negotiation (orange), Won (green).
- Card `rounded border border-[#ebebeb] bg-[#fcfcfc] hover:border-[#d6d6d6] mb-2 cursor-grab`: header `flex h-8 items-center gap-2 px-2` (Favicon + deal name `font-medium text-[13px]` + checkbox revealed on hover `w-0 → w-4` 160ms); body `px-2 pb-2 space-y-1.5 text-[12px] text-[#666]` rows with 14px icons: `CurrencyDollar` amount (`text-[#333] font-medium`), `Buildings` company chip, `User` point of contact (Avatar 14px), `CalendarBlank` close date, `Star` probability as stars. Selected: `bg-[#f7f9ff] border-[#abbdf9]`.
- **Drag and drop** (native HTML5 DnD, client): dragging a card sets opacity .3 on the source; the target column shows a 2px `bg-[#8da4ef]` insertion line; dropping moves the card and updates counts/totals; a toast "Moved Lumen Labs to Proposal". Column footer "+ New" quiet button `h-8 w-full justify-start text-[#999]`.

### 7.4 Email overview `/app/email` (MailCheap overview + campaigns table)

- PageHead: chip "Email", h1 "Campaigns", description "Northwind Weekly · 4,312 active subscribers". Actions: Seg "7 days / 30 days", raised "Import contacts", ink "+ New campaign" → `/app/email/compose`.
- Panel `overflow-hidden`: KPI strip `dl grid grid-cols-3 lg:grid-cols-6 gap-px bg-[var(--o-line)]`, cells `bg-white px-5 py-3.5`: label `text-xs text-[var(--o-ink-3)]`, value `text-lg font-semibold tracking-tight tabular-nums`, change `text-xs` (good `#009767` / bad `#e40014`, judged by "higher is better" per metric): Sent 61.2K +9% · Delivered 99.4% +0.2% · Opened 52.4% +3.1% · Clicked 7.9% +0.6% · Bounced 0.6% −0.1% (lower better → green) · Unsubscribed 0.21% −0.04% (green). Under `border-t border-[var(--o-line)] p-6`: "Subscribers" `text-xs` + `text-4xl font-semibold tracking-tight` "4,312" + `text-[13px] text-[#009767]` "+386 in 30 days"; legend; AreaChart in email tone with previous period dashed, `h-56`.
- Panel "Emails sent per day" `mt-4 p-6`: `text-3xl font-semibold` "61,204" + "54,980 in the previous 30 days" muted; MailCheap bar chart: 30 bars `rounded-t-[3px] bg-[#171717]` (the email module chart uses ink, like MailCheap) with ghost previous-period bars `bg-[var(--o-ink-3)]/15` behind (same slot, full height of previous value), gap 3px→6px, h-44; label "Today" in `#009767` under the last bar.
- Panel "Campaigns" (table, MailCheap): PanelHead "Campaigns" + count + search. Rows `grid grid-cols-[minmax(0,1fr)_120px_110px_80px_80px_140px_32px] items-center gap-4 px-5 h-[60px] shadow-[inset_0_-1px_0_var(--o-line)] hover:bg-[var(--o-hover)] cursor-pointer`: Subject (64×40 thumbnail `rounded-md outline outline-1 -outline-offset-1 outline-black/10` = gradient placeholder in email tint + `font-medium truncate` subject + `text-xs text-[var(--o-ink-3)]` list name) · Status StatusBadge (Draft neutral, Scheduled info, Sending info with pulsing dot, Sent good, Paused warn) · Recipients · Opens % · Clicks % (right, tabular, hidden < md) · Date muted (scheduled shows "Dec 22, 9:00 AM") · `DotsThree`. 8 campaigns. Empty state not needed.

### 7.5 Email composer `/app/email/compose` (MailCheap 3-step)

- Full-width page (no PageHead). Sticky top bar `sticky top-0 z-10 grid h-16 grid-cols-[minmax(0,1fr)_auto_minmax(max-content,1fr)] items-center gap-6 border-b border-[var(--o-line)] bg-[var(--o-canvas)]/80 px-6 backdrop-blur-md`: left back `CaretLeft` icon button → `/app/email`, 24px email ModuleIcon, subject title `text-[15px] font-semibold truncate`, StatusBadge Draft; center stepper: items `flex h-9 items-center gap-2 rounded-full pl-1.5 pr-3.5 text-[13px] font-medium` with number disc `grid size-6 place-items-center rounded-full text-xs` (current `bg-[#171717] text-white`, done `bg-[#009767] text-white` with check, todo `shadow-border bg-white`), joined by `h-px w-6 bg-[var(--o-line-2)]`: Write → Review → Send; right: "✓ Saved" (`text-xs text-[var(--o-ink-3)]`, check draws in), raised "Preview", ink "Next: review →" / "Next: send →" / "Send".
- **Write**: column `mx-auto max-w-2xl py-10`: card `rounded-xl bg-white shadow-[o-panel]`: rows `grid min-h-11 grid-cols-[6rem_1fr] items-center px-4 focus-within:bg-[var(--o-fill)] shadow-[inset_0_-1px_0_var(--o-line)]`, label `text-[13px] text-[var(--o-ink-3)]`: Subject (input, default "Spring launch: six tools, one record"), Preview text (default "What's new in MRKT this month, and one thing we changed our minds about."), From ("Ana at Northwind <ana@northwind.studio>"), To (audience select: "All subscribers · 4,312" / "Customers · 912" / "Engaged readers · 2,604"). Body editor `contentEditable` area `min-h-[420px] px-10 py-8 text-[16px] leading-7` with a heading "What's new this spring", 3 paragraphs and a button block (`inline-block rounded-lg bg-[#171717] px-4 py-2 text-white text-sm`). Formatting toolbar above body `flex h-10 items-center gap-0.5 px-3 shadow-[inset_0_-1px_0_var(--o-line)]`: B I U H2 list quote link image buttons (`size-7 rounded-md hover:bg-[var(--o-hover)]`). **Slash menu**: typing `/` at the start of an empty line (or clicking a "+" button left of the body) opens `w-[360px] rounded-xl bg-white p-2 shadow-[o-menu]` with a 5-column tile grid (Text, Heading 1, Heading 2, Quote, Bullets, Numbers, Divider, Image, Button, Box) — tiles `flex flex-col items-center gap-1 rounded-lg p-2 text-[11px] hover:bg-[var(--o-hover)]` with `size-8 rounded-md border bg-white` icon squares — then "Personalize" row of merge-tag pills `rounded-md bg-[var(--o-fill)] px-1.5 py-0.5 font-mono text-[11px]` ({{first_name}}, {{company}}, {{city}}). Selecting inserts a block (keep it simple: insert an element into the editable area).
- **Review**: same column; checklist card: rows `flex items-center gap-3 px-4 py-3 shadow-[inset_0_-1px_0_var(--o-line)]` with icon square `size-9 rounded-lg bg-[var(--o-fill)]`, title `font-medium`, detail `text-xs text-[var(--o-ink-3)]`, right state: green check or raised xs "Fix" (jumps back to Write and focuses the field). Checks: Subject length (37 characters · good), Preview text (set), Links (4 links, all reachable), Merge tags (2 tags have fallbacks), Unsubscribe link (included), Email size (38 KB · under 102 KB), Spam words (1 word to review: "free" → Fix). Below: phone preview (iPhone-like frame `w-[300px] rounded-[40px] border-[10px] border-[#0e1318] bg-white p-3 mx-auto` with inbox list rows, our email highlighted).
- **Send**: radio cards (`rounded-xl bg-white p-4 shadow-[o-panel]`, selected `ring-2 ring-[#171717]`): "Where it goes" (Email and website / Email only / Website only); Audience (All subscribers 4,312 / Customers 912 / Engaged readers 2,604, plus "Leave out: Unsubscribed in the last 90 days"); "When" (Now / Schedule: day pills Mon–Sun, time pills 8:00 / 9:00 / 12:00, and a "Best time" hint card with a 7×6 dot heatmap: "Your readers open most on Tuesday around 9 AM"). Final button opens a confirm dialog (`rounded-[18px] bg-[var(--o-float-face)] backdrop-blur-[28px] shadow-[o-menu] p-6 w-[420px]` over scrim): "Send to 4,312 contacts?" + body + raised "Cancel" + ink "Send now". After confirm: toast "Campaign scheduled" and navigate to `/app/email`.

### 7.6 Email automations `/app/email/automations` (MailCheap canvas)

- Header bar `flex h-16 items-center gap-3 border-b border-[var(--o-line)] px-6`: back, inline-editable name `text-lg font-semibold rounded-md px-1 hover:bg-[var(--o-hover)]` "Welcome series", StatusBadge "On" good with pinging dot, "People 1,284" quiet button, raised "Turn off", `DotsThree`.
- Canvas `relative h-[calc(100dvh-4rem-16px)] overflow-auto bg-[color-mix(in_oklab,var(--o-canvas),#000_2%)]` with dot background `radial-gradient(circle at 1px 1px, color-mix(in oklab, #0e1318 16%, transparent) 1.2px, transparent 0)` `background-size: 22px 22px`.
- Palette panel `absolute left-4 top-4 w-56 rounded-2xl bg-white/95 p-2 shadow-[o-menu] backdrop-blur-sm`: title `px-2 py-1 text-xs text-[var(--o-ink-3)]` "Drag onto the path, or click"; tiles Email / Wait / Condition / Action / Add to CRM / Post to social — rows `flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-[var(--o-hover)]` with `size-7 rounded-lg bg-[var(--o-fill)]` icon square that tilts `group-hover:-rotate-6`.
- Flow (vertical auto-layout, centered column; no free wiring): nodes are absolutely positioned or a centered flex column with SVG connectors `stroke: rgba(14,19,24,.2)` 1.5px. Node card `w-[320px] rounded-2xl bg-white shadow-border hover:shadow-border-hover` (selected `ring-2 ring-[#171717] ring-offset-2`): body `flex gap-3 p-4`: `size-9 rounded-xl bg-[var(--o-fill)]` icon square (or module-tone soft tile), kicker `text-xs text-[var(--o-ink-3)]`, title `font-medium`; footer `flex gap-4 border-t border-[var(--o-line)] px-4 py-2 text-xs text-[var(--o-ink-3)]` stats. Wait node `h-12 w-[200px] rounded-full bg-white shadow-border flex items-center justify-center gap-2 text-[13px]` with `Clock`. Condition node splits into two branches with labels `rounded-full bg-white px-2 py-0.5 text-[11px] shadow-border` "Yes" / "No". `+` insert buttons between nodes `size-7 rounded-full bg-white shadow-border grid place-items-center hover:scale-110 hover:bg-[#171717] hover:text-white transition`. End pills `h-10 w-[120px] rounded-full bg-[var(--o-fill)]` with `Flag` + "Finished 812".
- Nodes: Trigger (CRM tone): "When someone / Submits the demo form" — "1,284 entered" with green ping. → Action (CRM): "Then / Add to CRM as Lead · Owner: Ana" → Email (email): "Email 1 · right away / Welcome to Northwind" — "71% opened" → Wait "Wait 2 days" → Condition: "If they / Opened the welcome email" — "812 yes · 472 no" → Yes: Email "Email 2 / Your setup checklist" — "58% opened" → End; No: Email "Email 2b / Did this land in spam?" → Social action (social): "Then / Add to retargeting audience" → End.
- Clicking a node selects it and opens a right panel `absolute right-4 top-4 bottom-4 w-[340px] rounded-2xl bg-white shadow-[o-menu] p-5` with step settings (subject input, delay amount + unit select for wait, condition select). `Esc` deselects.

### 7.7 Website posts `/app/site` (Ghost posts list)

- **Large collapsing title** (Ghost): sticky header `sticky top-0 z-10 -mx-6 px-6 flex h-14 items-center gap-3 bg-gradient-to-b from-[var(--o-canvas)] via-[var(--o-canvas)]/70 to-[var(--o-canvas)]/70 backdrop-blur-md` whose small title `text-[15px] font-semibold` fades in after 40px of scroll (use a scroll listener on the canvas scroller, or CSS `animation-timeline: scroll()` with fallback), and a big title below `pt-6 pb-4` `font-medium tracking-[-0.03em] leading-[1.15]` with `font-size: clamp(28px, calc(2.76vw + 6px), 44px)` "Posts" + count `ml-2 text-base tabular-nums text-[var(--o-ink-3)]` "48" that fades out as you scroll. Actions on the sticky bar right: ghost "Filter" (Kbd F) with tooltip, Seg "All / Drafts / Scheduled / Published", pill ink button `rounded-full h-8 px-4` "New post" → `/app/site/editor` (Ghost buttons are pill-shaped).
- List `ul` inside Panel: rows `li group grid grid-cols-[100px_minmax(0,1fr)_auto_auto] items-center gap-5 px-5 py-4 shadow-[inset_0_-1px_0_var(--o-line)] hover:bg-[#f9f9fa]`: thumbnail `aspect-[16/10] w-[100px] rounded-[4px] bg-cover` (CSS gradient placeholders in site tint with an icon) · title `font-semibold truncate` (featured: `Star` weight fill `#f99c00`) + meta `text-xs text-[var(--o-ink-3)]` "By Ana Ruiz · 2 days ago" + status word: Draft `text-[#eb629f]`, Scheduled `text-[#01b672]`, Failed `text-[#d7352d]`, Published muted; hover reveals extra meta "in Product · 6 min read" (`opacity-0 group-hover:opacity-100`) · metric cells (`hidden xl:flex gap-6`): `Globe` visitors, `EnvelopeOpen` opens %, `CursorClick` clicks, `UserPlus` new members — each `flex items-center gap-1.5 font-mono text-[13px] min-w-16` with 14px icon `text-[var(--o-ink-3)]` · trailing icon button `PencilSimple` "Edit" (ghost → raised on row hover). Right-click not required. 10 posts.

### 7.8 Post editor `/app/site/editor` (Ghost Koenig + publish flow)

- Full-bleed, no sidebar-collapse needed (but hide PageHead). Header bar `sticky top-0 z-10 flex h-14 items-center gap-3 px-6 bg-[var(--o-canvas)]/80 backdrop-blur-sm`: "‹ Posts" link, status `text-[13px] text-[#8e9cac]` "Draft · saved", right: ghost "Preview", ink pill "Publish" (opens flow), `SidebarSimple` toggle (settings drawer, optional). **Writing focus**: while typing in the editor, the header's status/actions fade out (`opacity-0` 200ms) and come back after 10px of pointer travel; the back link always stays.
- Column `mx-auto max-w-[740px] px-6 pt-10 pb-40`: "+ Add feature image" quiet button `text-[13px] text-[var(--o-ink-3)]`; title `textarea` auto-height `w-full resize-none bg-transparent text-[48px] leading-[1.18] font-bold tracking-[-0.017em] placeholder:text-[#aeb7c1] outline-none` (mobile 36px) default "How we replaced six tools with one"; excerpt `text-[20px] leading-[1.5] font-[440] text-[var(--o-ink)]/90` placeholder "Add an excerpt"; `hr mt-6 mb-10 border-[var(--o-line)]`; body `contentEditable` `font-serif text-[19px] leading-[30px] text-[#15171a]` (Georgia, `font-family: Georgia, serif`) with 4 paragraphs, one `h2` (sans, 26px bold) and a "TK" in one paragraph. **TK indicator**: a `absolute -left-12` pill `rounded bg-[#fee9f6] px-1 font-mono text-[10px] text-[#c2298a]` "TK" beside paragraphs containing "TK". **Plus button**: on an empty paragraph, a 36px `rounded-full border border-[#ced4d9] hover:border-[#394047]` `+` at `left-[-66px]`; click or `/` opens the **card menu** `w-[348px] max-h-[420px] overflow-y-auto rounded-lg bg-white shadow-md border border-black/[0.06]`: section labels `border-t border-[#ebeef0] px-4 pt-3 pb-2 text-[11px] font-semibold tracking-wide uppercase text-[#7c8b9a]` (Primary, Embed); items `group flex items-center gap-3 px-2 py-[6px] rounded-md hover:bg-[#f4f5f6] mx-2` with 28px icon tile, label `text-[13.5px] font-medium text-[#23292f]`, shortcut `ml-auto font-mono text-[12px] text-[#aeb7c1] invisible group-hover:visible` (`/image`, `/gallery`, `/button`, `/callout`, `/toggle`, `/divider`, `/signup`, `/email`, `/youtube`, `/bookmark`).
- **Publish flow** (Ghost, fullscreen dialog `fixed inset-0 z-50 bg-white overflow-y-auto`, content `mx-auto max-w-[624px] px-6 pt-[max(96px,18vh)]`, close `X` top-right):
  - Step 1: headline `text-[40px] leading-[1.1] font-bold tracking-tight`: `text-[#009554]` "Ready, set, publish." + `<br/>` ink "Share it with the world." Accordion rows `border-b border-[var(--o-line)] py-4`: summary button `flex w-full items-center gap-3 text-[15px] font-medium` (16px icon + text + `CaretDown` rotating 180° when open); body `pl-8 pb-5 pt-3 animate-pop`: **Send** ("Publish and email" / "Publish only" / "Email only" radio list), **Recipients** ("All subscribers · 4,312", "Paid members only · 912", "Specific segment…" + newsletter select "Northwind Weekly"), **Social** (MRKT addition: checkboxes LinkedIn, X, Threads with 20px network glyph tiles; "Queue a post on each, using the excerpt"), **When** ("Right now" / "Schedule for later" with date + time inputs). Button lg ink "Continue, final review →" `mt-10`.
  - Step 2: sentence `text-[24px] leading-[1.4] font-medium` "Your post will be published on your site, delivered to **4,312 subscribers** of **Northwind Weekly** and queued on **3 social channels**." Buttons: green `h-11 rounded-full bg-[#009554] px-6 text-[15px] font-semibold text-white hover:bg-[#00723d]` "Publish & send, right now" + ghost "← Back to settings".
  - Step 3: `text-[40px] font-bold tracking-tight` "**Boom. It's out there.**" + `text-[var(--o-ink-3)]` " That's 49 posts published, keep going!"; a bookmark card preview (`rounded-xl border p-4 flex gap-4`: title, excerpt, "northwind.studio" + site favicon, gradient thumb); buttons raised "View post" + ink "← Back to posts" (`/app/site`).

### 7.9 Analytics `/app/analytics` (Umami)

- Sticky controls bar `sticky top-0 z-10 -mx-6 px-6 flex h-14 items-center gap-3 bg-[var(--o-canvas)]/80 backdrop-blur-md`: site select pill (Favicon + "northwind.studio" + `CaretDown`), live dot `size-2 rounded-full bg-[#30a46c]` with `animate-ping` halo + `text-[13px] text-[var(--o-ink-2)]` "**27** visitors right now"; right: filter chips area (initially empty), date picker (Umami 5.3E): trigger `h-9 w-[200px] rounded-[9px] bg-white shadow-[inset_0_0_0_1px_var(--o-line-2)] pl-2.5 pr-2 flex items-center justify-between text-[13px]` "Last 30 days" + `CaretDown`; menu (`o-menu`, w-[220px], p-1) with grouped presets separated by `h-px my-1 bg-[var(--o-line)]`: Today · Last 24 hours │ This week · Last 7 days │ This month · Last 30 days · Last 90 days · This year │ Last 6 months · Last 12 months │ All time; items `h-8 rounded-[6px] pl-2 pr-8 text-[13px] relative` selected `bg-[var(--o-fill)]` + `Check` at right. ‹ › period buttons (raised icon). Compare toggle Seg "No compare / Previous period". State lives in the URL (`?date=30day&offset=0&compare=prev`) via `useSearchParams` + `router.replace` (wrap the client component in `<Suspense>`; see 9.3).
- PageHead: h1 "Analytics" with description "Cookie-free and GDPR-friendly. Identified visitors link to their CRM record."
- MetricStrip: Visitors 24.9K +12% · Visits 32.6K +9% · Views 78.2K +15% · Bounce rate 38% −4% (invert → green) · Visit duration 2m 41s +6%. Cells are selectable (Visitors selected by default) and change which series the chart emphasizes.
- Chart Panel `p-6 min-h-[460px]`: top-right Seg "Bar / Line"; OverlapBars (analytics tone) for 30 days (views behind, visitors in front) or AreaChart in Line mode; centered legend "● Visitors ● Views" (click to hide). Clicking a bar shows a toast "Showing Dec 12" and sets `?date=range...` (mock: just highlights the bar).
- Grid `mt-4 grid gap-4 lg:grid-cols-2`, each a Panel with head row: title `text-base font-semibold tracking-[-0.025em]` + app Seg on the right, then ShareTable (top 8 rows) + "More →":
  - Pages (Path / Entry / Exit): /, /pricing, /blog/six-tools-one-record, /features/crm, /docs/self-hosting, /blog/field-notes-spring, /changelog, /about.
  - Sources (Referrers / Channels / Campaigns): google.com, Direct, linkedin.com, news.ycombinator.com, x.com, github.com, newsletter (Northwind Weekly), bing.com — Channels tab: Organic search, Direct, Social, Email, Referral, Paid.
  - Environment (Browsers / OS / Devices): Chrome, Safari, Firefox, Edge, Arc, Brave · macOS, Windows, iOS, Android, Linux · Desktop, Mobile, Tablet.
  - Location (Countries / Cities): flags via emoji (🇺🇸 United States, 🇩🇪 Germany, 🇬🇧 United Kingdom, 🇫🇷 France, 🇨🇦 Canada, 🇳🇱 Netherlands, 🇮🇳 India, 🇧🇷 Brazil).
  - Clicking a row label adds a filter chip to the controls bar (`inline-flex h-7 items-center gap-1.5 rounded-full bg-white px-2.5 text-[12px] shadow-[inset_0_0_0_1px_var(--o-line-2)]`: field in `text-[var(--o-accent)] font-semibold` + muted "is" + value + `X` clear); filters just scale the mock numbers deterministically (e.g. ×0.41).
- Panel "Traffic by hour" (Umami weekly heatmap) full width: 7 rows (Sun–Sat) × 24 columns of `h-4 rounded-[4px]` cells with `background: color-mix(in oklab, var(--color-analytics) {pct}%, var(--o-track))`, row totals bold right, x labels 12am / 6am / 12pm / 6pm / 11pm.
- Panel "Goals" (Umami goals): 3 goals with name, "converted / total", progress bar `h-2 rounded-full bg-[var(--o-track)]` + fill tone + bold %: "Signed up" 412 / 24,912 (1.7%), "Booked a demo" 96 / 24,912 (0.4%), "Viewed pricing" 3,104 / 24,912 (12.5%).

### 7.10 SEO keywords `/app/seo` (OpenSEO keyword research)

- Head (Optic search-page head) `flex min-h-16 items-center gap-4 pt-2`: h1 `text-[15px] font-semibold` "Keyword research", `w-px h-5 bg-[var(--o-line-2)]`, open search tabs (`inline-flex h-7 items-center gap-1.5 rounded-[9px] bg-white px-2.5 text-[13px] font-medium shadow-[var(--sh-o-raised)]` "open source crm" + `X` 12px), right quiet "Recent searches" with `ClockCounterClockwise`.
- SearchBar (5.3) full width: `MagnifyingGlass` + input "open source crm" + quiet "🇺🇸 United States ▾" + quiet "English ▾" + separator + quiet "Options" (`SlidersHorizontal`) + ink "Search". Hint `mt-2 flex items-center gap-1.5 text-xs text-[var(--o-ink-2)]` with `Info`: "Press / to search. Results use last month's data."
- Overview Panel `mt-4 grid overflow-hidden lg:grid-cols-[minmax(0,1fr)_clamp(320px,34%,460px)]`. Left `p-5`: h2 `text-[20px] leading-7 font-semibold` "open source crm" + intent dot-word (6px `#c27a10` dot + "Commercial" `text-[13px] text-[var(--o-ink-2)]`); Metrics: Monthly volume **14,800** · Keyword difficulty **41** ● Medium (band color `#8f6a06`) · Cost per click **$18.20** · Competition **0.34** Low. Below `shadow-[inset_0_1px_0_var(--o-line)] p-5`: "Monthly searches" `text-[15px] font-semibold` + `text-[13px] text-[var(--o-ink-3)]` "Jan – Dec 2026" + Bars (12 months, seo tone, value labels "12.1K" etc.). Right column `shadow-[inset_1px_0_0_var(--o-line)]`: "Top results" `font-semibold` + `text-[var(--o-ink-3)]` "10 organic" + download icon; SERP rows `grid grid-cols-[20px_16px_minmax(0,1fr)] items-center gap-2 h-10 px-5 shadow-[inset_0_-1px_0_var(--o-line)]` (position, Favicon, domain `font-medium` + title `text-[var(--o-ink-3)] truncate`); footer "1–10 of 10" + raised sm "Load top 100".
- Results Panel `mt-4`: PanelHead "Keyword ideas **143**" + quiet "Filter" with Kbd F + `ml-auto` raised "Export ▾". DataGrid (Optic 6.8): `--cols: 36px minmax(200px,1fr) 96px 124px 84px 108px 140px 72px`: header `h-9 text-xs font-medium text-[var(--o-ink-3)]` sortable (12px arrow, opacity 0 → .5 on hover → 1 when sorted; Volume sorted desc by default); rows `h-10 shadow-[inset_0_1px_0_var(--o-line)] hover:bg-[var(--o-hover)]`; cells `px-3 truncate`; numbers right-aligned tabular. Columns: checkbox (16px, radius 4, ring `var(--o-box-edge)`, checked `bg-[var(--o-accent)]` + white check) · Keyword · Volume · Difficulty (`w-7 h-1 rounded-sm bg-[var(--o-track)]` with fill `max(4,kd)%` in band color + number) · CPC · Competition · Intent (6px dot + word) · actions (hover-revealed `MagnifyingGlass` + `BookmarkSimple` quiet icons). Current row (clicked) = strip `bg-[var(--o-sel)] shadow-[inset_2px_0_0_var(--o-accent)]`. Checked rows `bg-[var(--o-checked)]` → SelectionDock "**N** selected · Save to list · Create post brief · Export". 20 rows of mock keywords. Filter sheet (`f` or Filter button): right drawer `w-[360px]` (o-menu, float face) with Volume min/max, KD range, Intent checkboxes, "Include terms"; apply button shows live count "Show 12 of 20 keywords".
- Keyboard: `/` focuses the search input, `f` opens filters (ignored when typing).

### 7.11 SEO site audit `/app/seo/audit` (OpenSEO audit)

- Trail head `flex min-h-16 items-center gap-2 pt-2`: crumb `text-[15px] font-medium text-[var(--o-ink-2)]` "Site audit ›" + `text-[15px] font-semibold` "northwind.studio" + `● Done` (good dot) + `text-[13px] text-[var(--o-ink-2)]` "Dec 18, 2:12 AM"; right raised "Copy prompt" (`Robot` icon; copies an agent prompt listing the critical issues → toast "Prompt copied") + ink "Run again".
- Summary Panel `p-5`: Metrics: Issues **21** "on 42 pages crawled" · Health score **86** ● Good · Average response **145 ms** · Performance **92** ● Good · Accessibility **78** ● Needs work (band colors: ≥90 `#23794a`, ≥50 `#8f6a06`, else `#b42f26`). Severity mix bar `mt-5 flex h-1.5 gap-0.5 overflow-hidden rounded-[3px] bg-[var(--o-track)]` (critical `#c0362c` 4, warning `#a65706` 8, notice `#1a5fd8` 9 as flex-grow, `min-w-1`). Legend `mt-2.5 flex gap-x-5 text-[13px] text-[var(--o-ink-2)]`: `● **4** critical  ● **8** warnings  ● **9** notices`. Facts line `mt-4 pt-4 shadow-[inset_0_1px_0_var(--o-line)] text-xs text-[var(--o-ink-3)]` "https://northwind.studio · 50-page limit · took 2m 22s".
- Results Panel `mt-4 overflow-hidden`: PanelHead with app Seg "Issues 21 | Pages 42" + Export. **Split** `grid lg:grid-cols-[clamp(300px,30%,460px)_minmax(0,1fr)] shadow-[inset_0_1px_0_var(--o-line)]`:
  - Left list `py-2.5 shadow-[inset_-1px_0_0_var(--o-line)]`: head `h-10 px-5 flex items-center justify-between text-[13px]` "8 issue types" + quiet "Group by: Severity ▾". Severity sections: header `mt-2 h-9 px-5 flex items-center gap-2 text-xs` (dot + "Critical" `font-semibold` + `text-[var(--o-ink-3)]` "2 types"); rows `relative h-10 px-5 flex items-center justify-between cursor-pointer hover:bg-[var(--o-hover)]` (title `font-medium` + count `text-[var(--o-ink-2)] tabular-nums`); current row = strip `bg-[var(--o-sel)] shadow-[inset_2px_0_0_var(--o-accent),inset_0_-1px_0_rgba(26,95,216,.16)]`.
  - Issues: Critical — Broken internal link (3), Missing title tag (1); Warning — Duplicate meta description (4), Images missing alt text (12), Redirect chain (2), Thin content (5); Notice — Title too long (7), Slow server response (2).
  - Right detail `lg:sticky lg:top-0 p-5`: `● Critical · 3 of 42 pages` (`text-xs`), h3 `text-[20px] font-semibold mt-1` issue title + raised sm "Copy prompt" right; severity progress line `mt-3 h-0.5 rounded bg-[var(--o-track)]` with fill; explanation `mt-4 text-[13px] text-[var(--o-ink-2)] max-w-prose`; "How to fix" box `mt-4 rounded-[9px] bg-[var(--o-fill)] px-3.5 py-3 text-[13px]` (`font-semibold` "How to fix" + text); "Affected pages **3**" + quiet "Copy URLs"; list rows `py-2.5 shadow-[inset_0_-1px_0_var(--o-line)]`: path `text-[13px]` + `text-xs text-[var(--o-ink-3)]` "Links to /docs/old-import" etc. Every issue type has its own explanation, fix and 1–5 affected pages in mock data.
  - Pages tab: DataGrid with URL (+ `ArrowSquareOut`), Status (`200` chip `rounded bg-[var(--o-fill)] px-1.5 font-mono text-[11px]`; 404 in bad tint), Title, Words, Images ("1/13" missing-alt in warn), Speed ("145 ms").

### 7.12 Social calendar `/app/social` (Postiz calendar + composer, light theme)

- Layout (Postiz panels with hairline gaps, light): page area `flex h-[calc(100dvh-16px)] gap-px bg-[var(--o-line)]` (fills the canvas; the canvas becomes the line color behind panels): channels panel `w-[260px] bg-white p-5 flex flex-col gap-5` + work panel `flex-1 min-w-0 bg-white flex flex-col`.
- Channels panel: h2 "Channels" `text-[20px] font-medium`; buttons: "Add channel" `h-11 rounded-[8px] bg-[var(--o-fill)] text-[14px]` (`Plus`); row: ink "Create post" `flex-1 h-11 rounded-[8px] text-[14px]` + 44px `rounded-[8px] bg-[#d6409f] text-white` `Sparkle` AI button. Channel rows `group relative flex items-center gap-3 rounded-e-[8px] py-1.5 pl-2 hover:bg-[var(--o-hover)]` with a 4×36 left bar `absolute left-0 rounded-e bg-gradient-to-b from-[#9b6bdc] to-[#8e4ec6] opacity-0 group-hover:opacity-100`: 36px avatar (`rounded-[8px]`, initials) with an 18px network badge `absolute -bottom-1 -right-1 rounded-[6px] bg-white p-0.5 shadow` (Phosphor brand glyph in network color: LinkedIn `#0a66c2`, X `#000`, Instagram `#d6249f`, Threads `#000`, Bluesky `#0085ff` (use `Butterfly`), YouTube `#ff0000`), name `text-[14px] truncate`, `DotsThreeVertical` on hover. Status: one channel "needs reconnect" with a red 15px "!" dot; one disabled at opacity 50. Group label "Northwind" / "Founder accounts" `text-xs text-[var(--o-ink-3)]`.
- Toolbar `flex flex-wrap items-center gap-2 border-b border-[var(--o-line)] p-4`: date stepper (Postiz hairline cells) `flex h-[42px] overflow-hidden rounded-[8px] gap-px bg-[var(--o-line-2)] border border-[var(--o-line-2)]` with cells `bg-white px-3 grid place-items-center hover:bg-[#171717] hover:text-white` [‹][`min-w-[200px] text-[14px]` "Dec 14 – Dec 20, 2026"][›]; "Today" `h-[42px] rounded-[8px] border border-[var(--o-line-2)] px-4`; Seg (Postiz) `p-1 rounded-[8px] border border-[var(--o-line-2)] text-[14px] font-medium` segments `w-[74px] py-1.5 rounded-[6px] text-center`, active `bg-[#171717] text-white`: Day / Week / Month (Week default; Month view required too, Day optional); `ml-auto` channel filter avatars stack.
- **Week view**: scroll area `flex-1 overflow-auto p-4`; grid `grid grid-cols-[72px_repeat(7,minmax(120px,1fr))] gap-1`. Sticky header cells `sticky top-0 z-20 h-[62px] rounded-[8px] bg-[var(--o-canvas)] flex flex-col items-center justify-center` (day name `text-[14px] font-medium text-[var(--o-ink-2)]`, date `text-[14px] font-semibold`); today in `text-[#d6409f]` with a 6px dot. Hours 7:00–21:00 (15 rows); hour labels `text-[13px] text-[var(--o-ink-3)] pt-1` (the current hour label is replaced by the now chip). Cells `relative min-h-[72px] rounded-[8px] border border-[var(--o-line)] p-1 space-y-1`; past cells use the past-stripes pattern and show "Date passed" `text-xs text-[var(--o-ink-3)] opacity-0 hover:opacity-100` centered; future empty cells show on hover a centered 32px `rounded-[8px] bg-[#171717] text-white` `+` that opens the composer at that slot. **Now-line**: within today's column at the current mock time (Thursday Dec 17, 11:20 — fixed mock "now", never `Date.now()`), a 3px `bg-[#d6409f]` bar with the chip `rounded-[6px] bg-[#d6409f] px-1.5 text-[12px] leading-5 font-medium text-white` "11:20" in the hour column; 1px `bg-[#d6409f]/40` line across other days.
- **Post card** (Postiz `CalendarItem`): header strip `flex h-6 items-center rounded-t-[10px] px-2 text-[11px] font-medium text-white` colored by first tag (Launch `#8e4ec6`, Blog `#d6409f`, Hiring `#12a594`, Event `#f76a15`; default `#171717`) showing tag name; on hover the strip swaps to inline actions "Duplicate · Preview · Stats · Delete" (`text-[10.5px]`, Delete `text-[#ffb3b3]`). Body `rounded-b-[10px] bg-[var(--o-canvas)] p-2 flex gap-1.5 text-[13px]`: 20px avatar (`rounded-[6px]`) with 12px network badge, text `line-clamp-1` ("Draft: " prefix for drafts), time `text-xs text-[var(--o-ink-3)]`. States: published `ring-2 ring-[#30a46c]` + 16px green check dot top-left; error `ring-2 ring-[#e5484d]` + red "!" dot; past cards `grayscale`. Creation-method pill bottom-right `rounded-full px-1 text-[8px] font-bold uppercase text-white shadow-[0_0_0_2px_white]` (WEB `#6b7280`, API `#2563eb`, MCP `#9333ea`, AUTO `#d97706`). Cards are draggable between cells (native DnD) → toast "Rescheduled to Fri 9:00".
- **Month view**: `grid-cols-7` with 62px header row + 6 week rows; day number chip `h-6 min-w-6 rounded-[6px] text-[12px]`, today filled `#d6409f` white; up to 3 compact cards then "+ Show more (n)".
- **Composer modal** (`?compose=1`, "Create post", or a `+` slot): fixed inset `p-6 sm:p-10` over a scrim, card `mx-auto h-full max-w-[1200px] overflow-hidden rounded-[20px] bg-white flex flex-col shadow-[o-menu]`. Two columns: editor `flex-1 border-r border-[var(--o-line)]` | preview `w-[440px] xl:w-[520px] bg-[var(--o-canvas)]`. Column heads `h-[65px] px-5 flex items-center text-[20px] font-semibold border-b border-[var(--o-line)]` "Create post" / "Preview" + close.
  - Channel picker `flex flex-wrap gap-3 p-5`: 42px round avatars in a `rounded-full border-2 p-0.5` ring; selected `border-[#8e4ec6]`, unselected `border-transparent grayscale opacity-60`; 16px network badge.
  - Tabs row `flex gap-2 px-5`: 40px `rounded-[8px] bg-[var(--o-fill)]` tiles: first `Globe` ("Global"), then one per selected channel (avatar); active `ring-1 ring-[#d6409f] text-[#d6409f]`; customized channels show an 8px `bg-[#d6409f]` dot top-right. Inside a channel tab show "● Editing a specific network" + "↺ Back to global" link.
  - Editor `textarea` `min-h-[220px] w-full resize-none px-5 py-4 text-[15px] leading-6 outline-none` placeholder "Write something…" default "Six tools, one customer record. Here's how we moved Northwind's whole marketing stack into MRKT in a weekend 👇". Toolbar `flex gap-1 px-5` of `size-[30px] rounded-[6px] bg-[var(--o-fill)]` buttons (Bold, Underline, List, Link, Smiley, Image, Sparkle AI).
  - **Character counter chip** `h-[30px] rounded-[6px] px-1.5 text-[10px] font-semibold flex items-center gap-1`: valid `border border-[var(--o-line-2)]` + `Check` + `count/limit`; over → `bg-[#e5484d] text-white`. In Global mode it shows the tightest limit among selected channels; hover popover lists each channel "Name (Network): n/limit" (red when over). Limits: X 280, Bluesky 300, Threads 500, Mastodon 500, Instagram 2,200, LinkedIn 3,000, Facebook 63,206, YouTube 5,000.
  - Preview column: per-network mock for the active tab (Global shows LinkedIn): LinkedIn card `rounded-[12px] bg-white p-4 shadow-[o-panel]` (48px avatar, name 14/600, "Founder at Northwind · 1h" 12px `#666`, body 14px pre-line, reactions row, Like / Comment / Repost / Send bar `border-t pt-2 text-[13px] font-semibold text-[#666]`); X card (40px avatar, name 15/700 + handle `#71767b`, body 15px).
  - Footer `h-[84px] border-t border-[var(--o-line)] px-5 flex items-center gap-3`: left Tags select (color dot + "Launch") + "Repeat: never"; right: date-time "Fri, Dec 18 · 9:00 AM" raised, "Save as draft" (`h-11 rounded-[8px] bg-[var(--o-fill)] px-5 text-[15px] font-semibold`), primary "Add to calendar" (`h-11 min-w-[180px] rounded-[8px] bg-[#171717] text-white text-[15px] font-semibold` + `CaretDown` segment); hovering the caret reveals a popover above with "Post now" (`h-11 rounded-[8px] bg-[#d6409f] text-white`). With no channel selected the primary reads "Select a channel above" and is disabled. Adding closes the modal, adds the card to the calendar and toasts "Added to calendar".

## 8. Mock data (`src/lib/mock/*.ts`)

Deterministic only: hard-coded arrays, or generated with a seeded PRNG (`mulberry32(seed)`) at module scope. Never call `Math.random()` or `Date.now()` / `new Date()` without arguments in render paths (Cache Components prerenders pages; see 9.3). The app's mock "now" is **Thursday, December 17, 2026, 11:20** (`export const NOW = new Date("2026-12-17T11:20:00")`).

- `people.ts` (already written in `src/lib/mock/crm.ts`, with companies and deals): 24 people `{ id, firstName, lastName, email, company (id), jobTitle, stage: 'lead'|'subscriber'|'mql'|'opportunity'|'customer'|'churned', value (lifetime $), lastTouch: { module, label, at (ISO) }, score 1–5, owner, addedAt, city, country, tags[] }`. Names (in order): **Maya Chen (Head of Growth, Lumen Labs)**, Theo Park (CTO, Lumen Labs), Priya Nair, Jonas Weber, Sofia Alvarez, Liam O'Connor, Amara Okafor, Kenji Watanabe, Elena Petrova, Noah Fischer, Chloé Martin, Diego Ramos, Hannah Lee, Omar Haddad, Isabel Costa, Marcus Johnson, Yuki Tanaka, Fatima Zahra, Lucas Silva, Grace Kim, Arjun Mehta, Zoe Williams, Mateo Rossi, Ingrid Larsen. Emails at their company domains.
- `companies.ts` (in `crm.ts`): 10 companies `{ id, name, domain, industry, employees, arr, city }`: Lumen Labs (lumenlabs.io), Brightline Health (brightline.health), Harbor & Pine (harborandpine.com), Quantra Systems (quantra.dev), Fieldnote (fieldnote.app), Orbit Freight (orbitfreight.com), Saltwater Studio (saltwater.studio), Kestrel Bank (kestrel.bank), Mosaic Learning (mosaic.school), Atlas Outdoor (atlasoutdoor.co).
- `deals.ts` (in `src/lib/mock/crm.ts`): 18 deals (15 open + 3 won) across New / Qualified / Meeting / Proposal / Negotiation / Won summing to $412,300 open (Won not counted in "open"): `{ id, name ("Lumen Labs · Annual"), company, contact (person id), amount, stage, closeDate, probability 1–5 }`.
- `campaigns.ts`: 8 campaigns `{ id, subject, list, status, recipients, openRate, clickRate, date }` incl. "Spring launch: six tools, one record" (Scheduled Dec 22 9:00), "Field notes: what we shipped in November" (Sent, 4,201, 54.1%, 8.2%), "Your setup checklist" (Sending), "Webinar: owning your marketing data" (Sent), "Black Friday: 30% off Scale" (Sent), "We changed our pricing (for the better)" (Sent), "Draft: January roadmap" (Draft), "Re-engagement: still interested?" (Paused).
- `posts.ts` (website): 10 posts `{ id, title, status: 'published'|'draft'|'scheduled'|'failed', author, tag, featured, publishedAt, visitors, openRate, clicks, members, readMinutes }`.
- `analytics.ts`: 30-day series `{ date, visitors, views }` (seeded, weekly seasonality, upward trend ending ~1,050 visitors/day), previous-period series, tables for pages/sources/channels/browsers/os/devices/countries/cities `{ label, count }`, heatmap 7×24.
- `keywords.ts`: 20 keyword rows `{ keyword, volume, kd, cpc, competition, intent }` around "open source crm" (e.g. "open source crm" 14,800/41/$18.20/0.34/commercial, "free crm software" 33,100/62/$21.40/0.48/commercial, "self hosted crm" 2,900/28/$9.10/0.21/commercial, "crm for startups" 6,600/47/$24.65/0.52/commercial, "what is a crm" 49,500/58/$6.30/0.03/informational, "email marketing open source" 1,900/33, "marketing automation software" 18,100/71, "newsletter platform" 8,100/55; generic terms only, never competitor brand names), monthly trend (12), SERP top 10 with generic domains (crmguide.com, startupstack.io, softwarereviews.net, opencompare.org, …).
- `audit.ts`: issues (7.11) with explanations, how-to-fix text and affected pages; pages list (42 → show 15).
- `social.ts`: channels (6) `{ id, name, network, handle, avatarInitials, group, status }`, posts for the week Dec 14–20 2026 `{ id, channelId, text, at (ISO), state: 'queue'|'published'|'error'|'draft', tag, method: 'web'|'api'|'mcp'|'auto' }` (14 posts, published ones before NOW, one error, two drafts), plus ~20 posts spread across December for the month view.
- `activity.ts`: cross-module activity feed (12 items) and Maya Chen's timeline (the 6.7 items + 4 older).

## 9. Build instructions

### 9.1 Scaffold (already done)

```bash
npx create-next-app@latest suite --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --yes --use-npm
cd suite && npm install @phosphor-icons/react
```
npm scripts are patched to `node node_modules/next/dist/bin/next {dev|build|start}` (Node 25 `.bin` symlink issue).

### 9.2 Files

```
src/app/layout.tsx            fonts + metadata ("MRKT — the open-source marketing suite")
src/app/globals.css           section 3
src/app/page.tsx              marketing homepage (section 6)
src/app/app/layout.tsx        AppShell (7.0)
src/app/app/**/page.tsx       app routes (7.1–7.12)
src/components/ui/*           shared parts (5.1–5.2)
src/components/app/*          app primitives + shell (5.3, 7.0)
src/components/charts/*       charts (5.4)
src/components/site/*         homepage sections (6.x)
src/components/app-pages/<module>/*   per-screen client components
src/lib/modules.ts            module registry (2.1)
src/lib/mock/*.ts             mock data (8)
src/lib/format.ts             number/date formatters (compact 24.9K, $412K, percentages, relative time from NOW)
src/lib/cn.ts                 class joiner
```

### 9.3 Next.js 16.5 rules (read `node_modules/next/dist/docs/` when unsure)

- `cacheComponents: true` + `partialPrefetching: true` are on. Pages are prerendered; anything reading `searchParams`/`useSearchParams` must sit inside a `<Suspense>` boundary (client components that call `useSearchParams` must be wrapped by the page in `<Suspense fallback={…}>`).
- No `Math.random()`, `Date.now()`, `new Date()` (no-arg) or `crypto.randomUUID()` during render. Use `NOW` and seeded data.
- Do not export `runtime`, `dynamic`, `revalidate` route segment configs.
- Routes stay mounted in a hidden `<Activity>` after navigation; dialogs and menus keep their state. Close transient overlays (menus, toasts) on route change where it matters.
- Page props: `params` and `searchParams` are Promises. Layout props type: `LayoutProps<"/app">`, page props `PageProps<"/app/crm">` (global types).
- `"use client"` only for components with state, effects or browser APIs. Import Phosphor icons from `@phosphor-icons/react/dist/ssr` in Server Components and from `@phosphor-icons/react` in Client Components. Phosphor v2 names: `ChartBar` (not BarChart), `TrendUp` (not TrendingUp), `MagnifyingGlass`, `PaperPlaneTilt`, `AddressBook`, `ShareNetwork`, `Browser`, `CaretDown`, `DotsThree`, `ArrowRight`, `Check`, `X`, `Plus`.

### 9.4 Verify

1. `npm run build` passes with no TypeScript errors.
2. `npm run dev -- --port 3001`; curl `/` and every `/app/*` route and grep for one key heading per section.
3. Playwright screenshots at 1440×900 of `/` (scrolled) and each app route; compare against the screenshots listed in each research file §7 for fidelity of the borrowed element.

## 10. Known gaps and substitutions

- Fonts: Newsreader / Geist / Geist Mono replace Aleo, Host Grotesk, Azeret Mono, Inter and Instrument Sans (all source fonts are free, but MRKT uses one family set).
- No dark mode in the app (Optic and Shade both define one; out of scope for v1).
- All charts are hand-built; no Chart.js / Recharts / nivo.
- Logos of third-party networks are Phosphor brand icons, not official artwork.
- No real product screenshots exist yet; the homepage uses live HTML scenes (the approach Ghost, MailCheap and Umami all use), so there are no image assets.
- Pricing numbers are placeholders.
