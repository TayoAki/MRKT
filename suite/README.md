# MRKT: the open-source marketing suite

One app for six marketing jobs: **CRM**, **email**, **website and blog**, **analytics**, **SEO** and **social scheduling**. Every module shares one customer record, so a person's page views, email opens, social clicks and deals sit on one timeline.

MRKT's design draws on six open-source tools (Twenty, MailCheap, Ghost, Umami, OpenSEO and Postiz, cloned next to this folder for reference). The code here is MRKT's own. `SITE_SPEC.md` is the design spec; `../research/` holds the notes it was built from.

## Quick start

```bash
npm install
npm run dev
```

Open http://localhost:3000/signup and create the owner account. The first start creates the database (`./data/mrkt.db`) and loads the **Northwind Studio** demo workspace so every screen has data. Remove it later in **Settings → Demo data**, or start empty with `MRKT_DEMO_DATA=false`.

The marketing homepage is at `/`, the app at `/app`, and the public blog at `/blog`.

## Self-hosting

```bash
cp .env.example .env    # optional: fill in what you need
docker compose up -d
```

One container runs every module, the job scheduler and the SQLite database (stored in the `mrkt-data` volume). Set `MRKT_APP_URL` to your public `https://` URL in production. Without Docker: `npm ci && npm run build && npm start`.

## Configuration

Everything is optional. See `.env.example` for the full list.

| Variable | What it does |
|---|---|
| `MRKT_APP_URL` | Public URL, used in email links, the tracking snippet and blog links. HTTPS here makes session cookies Secure. |
| `MRKT_SECRET` | Signs email click-tracking links. Set a long random string in production. |
| `DATABASE_URL`, `DATABASE_AUTH_TOKEN` | Use a hosted libSQL/Turso database instead of the local file. |
| `SMTP_URL` | Deliver real email (`smtps://user:pass@host:465`). Without it, every email lands in **Email → Outbox**. |
| `MRKT_FROM_EMAIL` | Default sender address. |
| `DATAFORSEO_LOGIN`, `DATAFORSEO_PASSWORD` | Keyword research, top results and rank tracking. Can also be set in Settings. |
| `ANTHROPIC_API_KEY` | AI writing help (social drafts, subject lines, excerpts, content briefs) via Claude. |
| `MRKT_SCHEDULER=off` + `CRON_SECRET` | For serverless hosting: call `POST /api/cron` every minute with `Authorization: Bearer $CRON_SECRET`. |
| `MRKT_DEMO_DATA=false` | Start with an empty workspace. |
| `MRKT_AUDIT_ALLOW_PRIVATE=true` | Let the site audit crawl private network addresses (local testing). |

## What each module does

- **CRM** (`/app/crm`, `/app/crm/pipeline`): people table with server-side search, filters, sorting and paging; inline editing; tags; CSV import (column mapping, upsert by email) and export; a record panel with the cross-module timeline, emails, notes and deals; a drag-and-drop deal pipeline. Stage and tag changes can start automations.
- **Email** (`/app/email`): campaign stats computed from real sends; a three-step composer (write, review, send) with autosave, merge tags, pre-send checks, test sends, send now or schedule in the workspace time zone; open and click tracking with signed links; one-click unsubscribe; an automations canvas whose flows (emails, waits, yes/no conditions, tags, stage changes) run on a background engine; an Outbox for mail sent without SMTP.
- **Website** (`/app/site`, `/blog`): posts list with real traffic, open and signup numbers; an editor with autosave, slash-menu cards and sanitized HTML; a publish flow that publishes now or on a schedule, emails the post to subscribers and queues social posts; a public blog with RSS, Open Graph tags and a newsletter signup form that creates CRM contacts and starts the welcome automation.
- **Analytics** (`/app/analytics`): a cookie-free tracker (`/t.js`) and collector; visitors, visits, views, bounce rate, visit duration, pages, sources, channels, campaigns, devices, locations, a weekly heatmap, goals and realtime visitors, all in the workspace time zone with period comparison and filters. `mrkt.identify(email)` links a visitor to their CRM record.
- **SEO** (`/app/seo`, `/app/seo/audit`): a real site-audit crawler (broken links, titles, meta descriptions, headings, alt text, redirects, slow or thin pages, noindex) with how-to-fix notes and AI-ready "Copy prompt"; keyword research, top results and daily rank tracking through DataForSEO; saved and tracked keyword lists.
- **Social** (`/app/social`): a day/week/month calendar, a multi-channel composer with per-network limits and previews, drag-to-reschedule, repeats, and real publishing to **Bluesky**, **Mastodon** and **webhooks** (Slack, Zapier, Make, n8n).
- **Platform** (`/app/settings`): workspace settings and time zone, email status and test sends, the tracking snippet, integrations, team members and roles, API keys, and removing demo data. ⌘K opens a command menu with record search; `G` then a letter jumps between modules.

## API and AI agents

Create a key in **Settings → API keys**.

```bash
curl -s "http://localhost:3000/api/v1/contacts?stage=customer&limit=5" \
  -H "Authorization: Bearer mrkt_YOUR_KEY"
```

REST endpoints live under `/api/v1` (contacts, companies, deals, campaigns, posts, channels, social posts, events, analytics summary, keywords); `GET /api/v1` lists them.

The same key works with the MCP server at `/api/mcp` (Streamable HTTP):

```bash
claude mcp add --transport http mrkt http://localhost:3000/api/mcp --header "Authorization: Bearer mrkt_YOUR_KEY"
```

## Website tracking

Add the snippet from **Settings → Tracking** (or Analytics → Install tracking) to any site:

```html
<script defer src="https://your-mrkt.example/t.js" data-site="default"></script>
```

Then call `mrkt.track("signup")` for events and `mrkt.identify("person@company.com")` after a signup to link the visitor to their contact.

## Development

| Command | |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` / `npm start` | Production build and server |
| `npm test` | Unit tests |
| `npm run lint` | ESLint |
| `npm run db:generate -- --name <change>` | Generate a migration after editing `src/db/schema.ts` (applied automatically on start) |

Stack: Next.js 16 (App Router, Cache Components), React 19, Tailwind CSS 4, Drizzle ORM on libSQL/SQLite, Nodemailer, Phosphor icons, the Anthropic SDK. No chart library: charts are hand-built SVG and CSS.

```
src/app/                 routes: marketing (/), app (/app/**), blog, auth, API
src/components/          ui, app shell, charts, homepage sections, per-module screens
src/server/              data access per module, auth, settings, mailer, jobs, AI helper
src/server/jobs/         background queue, handlers per module
src/db/                  schema, client, demo seed
drizzle/                 SQL migrations
```

Background work (scheduled sends, automation waits, social publishing, site crawls, rank checks) runs through the `jobs` table. An in-process scheduler runs due jobs every 15 seconds.

## Known limits

- LinkedIn, X, Instagram, Threads and YouTube need per-network OAuth apps, which aren't built yet. Use a webhook channel (with Zapier, Make or n8n) to reach them today.
- No media uploads yet (images are linked by URL).
- One workspace per install. No dark mode yet.
- Keyword data needs a DataForSEO account; without it, research shows a "connect a provider" message and saved keywords still work.
- `/api/identify` is public (it runs in visitors' browsers), so anyone who knows a contact's email could attach visits to that contact's timeline.
- Site audits run in the background of the server process; on serverless hosting keep audits small or run MRKT as a long-lived server.
- Pricing on the marketing homepage is a placeholder.
