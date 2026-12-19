import "server-only";
import { count, eq as sqlEq } from "drizzle-orm";
import { ACTIVITY, MAYA_TIMELINE } from "@/lib/mock/activity";
import { AUDIT, ISSUES, PAGES } from "@/lib/mock/audit";
import { CAMPAIGNS } from "@/lib/mock/campaigns";
import { COMPANIES, DEALS, PEOPLE } from "@/lib/mock/crm";
import { KEYWORDS } from "@/lib/mock/keywords";
import { NOW } from "@/lib/mock/now";
import { POSTS } from "@/lib/mock/posts";
import { mulberry32 } from "@/lib/mock/random";
import { CHANNELS, SOCIAL_POSTS } from "@/lib/mock/social";
import type { DB } from "./index";
import * as s from "./schema";

/**
 * Seeds a fresh database with the Northwind Studio demo workspace (once, when there are no
 * companies yet). Mock dates are relative to the mock NOW (Dec 17 2026 11:20); they are
 * rebased onto the real current time so the demo always looks recent.
 *
 * Safety: every demo email address uses the reserved `.example` TLD (RFC 2606), and the mailer
 * never delivers to reserved domains, so demo campaigns cannot email real people.
 *
 * Disable with MRKT_DEMO_DATA=false. Remove demo content later from Settings.
 */

const DEMO_TLD = "example";

export function demoDomain(domain: string): string {
  return `${domain.split(".")[0].replace(/[^a-z0-9-]/gi, "")}.${DEMO_TLD}`;
}

export async function seedIfEmpty(db: DB): Promise<void> {
  if (process.env.MRKT_DEMO_DATA === "false") return;
  const [row] = await db.select({ n: count() }).from(s.companies);
  if ((row?.n ?? 0) > 0) return;
  const [settingsRow] = await db.select({ n: count() }).from(s.settings);
  if ((settingsRow?.n ?? 0) > 0) return; // an existing workspace that cleared its demo data
  await seedDemo(db);
}

export async function seedDemo(db: DB): Promise<void> {
  const started = Date.now();
  const real = new Date();
  // Move mock dates by whole days so clock times stay realistic (a 9:00 post stays at 9:00),
  // then nudge by a day where needed so past items stay in the past and future items in the future.
  const dayMs = 86_400_000;
  const mockMidnight = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate()).getTime();
  const realMidnight = new Date(real.getFullYear(), real.getMonth(), real.getDate()).getTime();
  const dayShift = Math.round((realMidnight - mockMidnight) / dayMs);
  /** Mock naive ISO → real Date, same clock time, same side of "now". */
  const rebase = (naive: string): Date => {
    const mock = new Date(naive);
    const d = new Date(mock);
    d.setDate(d.getDate() + dayShift);
    const wasPast = mock.getTime() <= NOW.getTime();
    if (wasPast && d.getTime() > real.getTime()) d.setDate(d.getDate() - 1);
    if (!wasPast && d.getTime() <= real.getTime()) d.setDate(d.getDate() + 1);
    return d;
  };
  const rand = mulberry32(20261217);
  const pick = <T,>(items: Array<[T, number]>): T => {
    const total = items.reduce((sum, [, w]) => sum + w, 0);
    let r = rand() * total;
    for (const [v, w] of items) {
      r -= w;
      if (r <= 0) return v;
    }
    return items[items.length - 1][0];
  };

  /* -------------------------------- settings -------------------------------- */
  await db.insert(s.settings).values([
    { key: "demoData", value: true },
    { key: "workspaceName", value: "Northwind Studio" },
    { key: "siteDomain", value: "northwind.studio" },
    { key: "newsletterName", value: "Northwind Weekly" },
    { key: "fromName", value: "Ana at Northwind" },
    { key: "fromEmail", value: process.env.MRKT_FROM_EMAIL ?? "ana@northwind.example" },
  ]);

  /* -------------------------------- CRM -------------------------------- */
  const companyIds = new Map<string, string>();
  for (const c of COMPANIES) {
    const id = crypto.randomUUID();
    companyIds.set(c.id, id);
    await db.insert(s.companies).values({
      id,
      name: c.name,
      domain: demoDomain(c.domain),
      industry: c.industry,
      employees: c.employees,
      arr: c.arr,
      city: c.city,
      createdAt: new Date(real.getTime() - 400 * 86_400_000),
    });
  }

  const personIds = new Map<string, string>();
  const subscribedStages = new Set(["subscriber", "mql", "opportunity", "customer"]);
  for (const p of PEOPLE) {
    const id = crypto.randomUUID();
    personIds.set(p.id, id);
    const company = COMPANIES.find((c) => c.id === p.companyId)!;
    await db.insert(s.people).values({
      id,
      firstName: p.firstName,
      lastName: p.lastName,
      email: `${p.email.split("@")[0]}@${demoDomain(company.domain)}`,
      companyId: companyIds.get(p.companyId),
      jobTitle: p.jobTitle,
      stage: p.stage,
      value: p.value,
      score: p.score,
      owner: p.owner,
      city: p.city,
      country: p.country,
      tags: p.tags,
      subscribed: subscribedStages.has(p.stage),
      subscribedAt: subscribedStages.has(p.stage) ? rebase(p.addedAt) : null,
      source: p.stage === "lead" ? "website" : "import",
      lastTouchModule: p.lastTouch.module,
      lastTouchLabel: p.lastTouch.label,
      lastTouchAt: rebase(p.lastTouch.at),
      createdAt: rebase(p.addedAt),
    });
  }

  // A few hundred newsletter subscribers so campaigns have an audience.
  const FIRST = ["Alex", "Sam", "Jordan", "Taylor", "Morgan", "Riley", "Casey", "Jamie", "Avery", "Quinn", "Robin", "Kai", "Noor", "Lena", "Mina", "Tomas", "Ivy", "Felix", "Nadia", "Oscar", "Rosa", "Hugo", "Ines", "Leo", "Maja", "Ezra", "Lucia", "Milo", "Aiko", "Sven"];
  const LAST = ["Andersen", "Brooks", "Castillo", "Dubois", "Eriksen", "Fontaine", "Garcia", "Hughes", "Ito", "Jensen", "Kowalski", "Lindqvist", "Moreau", "Novak", "Ortega", "Pereira", "Quist", "Romero", "Schmidt", "Tanaka", "Ueda", "Varga", "Weiss", "Young", "Zimmer"];
  const COUNTRIES = ["US", "DE", "GB", "FR", "CA", "NL", "IN", "BR", "ES", "SE", "JP", "AU", "PT", "IT"];
  const subscriberRows: Array<typeof s.people.$inferInsert> = [];
  const used = new Set<string>();
  for (let i = 0; subscriberRows.length < 280 && i < 2000; i++) {
    const first = FIRST[Math.floor(rand() * FIRST.length)];
    const last = LAST[Math.floor(rand() * LAST.length)];
    const email = `${first}.${last}${Math.floor(rand() * 90) + 10}@mail.${DEMO_TLD}`.toLowerCase();
    if (used.has(email)) continue;
    used.add(email);
    const daysAgo = Math.floor(rand() * 300) + 1;
    subscriberRows.push({
      firstName: first,
      lastName: last,
      email,
      stage: rand() < 0.08 ? "mql" : "subscriber",
      subscribed: true,
      subscribedAt: new Date(real.getTime() - daysAgo * 86_400_000),
      source: pick([["website", 6], ["import", 3], ["form", 2]]),
      country: COUNTRIES[Math.floor(rand() * COUNTRIES.length)],
      score: 1 + Math.floor(rand() * 3),
      tags: rand() < 0.3 ? ["Newsletter"] : [],
      createdAt: new Date(real.getTime() - daysAgo * 86_400_000),
    });
  }
  const subscriberIds: string[] = [];
  for (let i = 0; i < subscriberRows.length; i += 100) {
    const inserted = await db.insert(s.people).values(subscriberRows.slice(i, i + 100)).returning({ id: s.people.id });
    subscriberIds.push(...inserted.map((r) => r.id));
  }

  let pos = 0;
  for (const d of DEALS) {
    await db.insert(s.deals).values({
      name: d.name,
      companyId: companyIds.get(d.companyId),
      contactId: personIds.get(d.contactId),
      amount: d.amount,
      stage: d.stage,
      closeDate: rebase(d.closeDate),
      probability: d.probability,
      position: pos++,
      owner: PEOPLE.find((p) => p.id === d.contactId)?.owner ?? "Ana Ruiz",
    });
  }

  const mayaId = personIds.get("p1")!;
  await db.insert(s.activities).values(
    MAYA_TIMELINE.map((t) => ({ personId: mayaId, module: t.module, actor: "Maya Chen", text: t.text, createdAt: rebase(t.at) })),
  );
  await db.insert(s.activities).values(
    ACTIVITY.map((a) => {
      const person = PEOPLE.find((p) => `${p.firstName} ${p.lastName}` === a.actor);
      return { personId: person ? personIds.get(person.id) : null, module: a.module, actor: a.actor, text: a.text, createdAt: rebase(a.at) };
    }),
  );
  await db.insert(s.activities).values(
    PEOPLE.filter((p) => p.id !== "p1").map((p) => ({
      personId: personIds.get(p.id),
      module: p.lastTouch.module,
      actor: `${p.firstName} ${p.lastName}`,
      text: p.lastTouch.label,
      createdAt: rebase(p.lastTouch.at),
    })),
  );
  await db.insert(s.notes).values({
    personId: mayaId,
    body: "Wants to replace their newsletter tool and CRM before Q1 planning. Security review needed for analytics.",
    authorName: "Ana Ruiz",
    createdAt: new Date(real.getTime() - 5 * 86_400_000),
  });

  /* -------------------------------- Email -------------------------------- */
  const audienceIds = [...subscriberIds, ...[...personIds.entries()].filter(([k]) => subscribedStages.has(PEOPLE.find((p) => p.id === k)!.stage)).map(([, v]) => v)];
  for (const c of CAMPAIGNS) {
    const id = crypto.randomUUID();
    const date = rebase(c.date);
    const isSent = c.status === "sent" || c.status === "sending" || c.status === "paused";
    const recipientIds = isSent ? audienceIds.filter(() => rand() < 0.92) : [];
    await db.insert(s.campaigns).values({
      id,
      subject: c.subject,
      previewText: "",
      bodyHtml: `<h2>${c.subject}</h2><p>Hi {{first_name}},</p><p>Here's what's new at Northwind this month.</p><p>Thanks for reading,<br/>Ana</p>`,
      audience: c.list === "Customers" ? "customers" : c.list === "Engaged readers" ? "engaged" : "all",
      status: c.status === "sending" ? "sent" : c.status,
      scheduledAt: c.status === "scheduled" ? date : null,
      sentAt: isSent ? date : null,
      recipients: recipientIds.length,
      createdAt: new Date(date.getTime() - 2 * 86_400_000),
    });
    if (!recipientIds.length) continue;
    const openRate = c.openRate ?? 0.4;
    const clickRate = c.clickRate ?? 0.05;
    const sendRows = recipientIds.map((personId) => {
      const opened = rand() < openRate;
      const clicked = opened && rand() < clickRate / openRate;
      const openedAt = opened ? new Date(date.getTime() + rand() * 36 * 3_600_000) : null;
      return {
        campaignId: id,
        personId,
        email: "",
        subject: c.subject,
        status: "sent" as const,
        messageId: "demo",
        sentAt: date,
        openedAt,
        clickedAt: clicked && openedAt ? new Date(openedAt.getTime() + 60_000) : null,
        openCount: opened ? 1 + Math.floor(rand() * 2) : 0,
        clickCount: clicked ? 1 : 0,
        createdAt: date,
      };
    });
    for (let i = 0; i < sendRows.length; i += 200) await db.insert(s.emailSends).values(sendRows.slice(i, i + 200));
  }

  const welcomeSteps: s.AutomationStep[] = [
    { id: "s1", type: "email", subject: "Welcome to Northwind", bodyHtml: "<p>Hi {{first_name}}, thanks for signing up. Here's where to start.</p>" },
    { id: "s2", type: "wait", amount: 2, unit: "days" },
    {
      id: "c1",
      type: "condition",
      check: "opened_previous",
      yes: [{ id: "s3", type: "email", subject: "Your setup checklist", bodyHtml: "<p>Three things to set up this week.</p>" }],
      no: [
        { id: "s4", type: "email", subject: "Did this land in spam?", bodyHtml: "<p>Just checking our welcome email reached you.</p>" },
        { id: "s5", type: "add_tag", tag: "Retarget" },
      ],
    },
  ];
  await db.insert(s.automations).values({ name: "Welcome series", status: "on", trigger: { type: "subscribed" }, steps: welcomeSteps });

  /* -------------------------------- Website -------------------------------- */
  const POST_BODY = (title: string, excerpt: string) =>
    [
      `<p>${excerpt}</p>`,
      `<p>When we started Northwind, our marketing lived in six tabs: a CRM, a newsletter tool, a blog, an analytics script, an SEO suite and a social scheduler. Each one had its own copy of our customers, and none of them agreed.</p>`,
      `<h2>What changed</h2>`,
      `<p>Moving everything onto one customer record meant every page view, email open and social click landed in the same place. ${title.toLowerCase().includes("field notes") ? "These notes collect what we shipped and what we learned along the way." : "This post walks through how we did it and what we would do differently."}</p>`,
      `<p>The biggest surprise was how much time we got back. Reports that took an afternoon now take a minute, because the data is already joined.</p>`,
      `<h2>What's next</h2>`,
      `<p>We'll keep writing these notes as we go. If you have questions, reply to the newsletter; it lands in our CRM like everything else.</p>`,
    ].join("\n");
  const COVERS = [
    "linear-gradient(135deg,#fee9f6,#f7edfd)",
    "linear-gradient(135deg,#edf2fe,#e0f8f3)",
    "linear-gradient(135deg,#ffefd6,#fee9f6)",
    "linear-gradient(135deg,#e6f6eb,#edf2fe)",
  ];
  for (const [i, p] of POSTS.entries()) {
    const status = p.status === "failed" ? "published" : p.status;
    await db.insert(s.posts).values({
      title: p.title,
      slug: p.slug,
      excerpt: p.excerpt,
      html: POST_BODY(p.title, p.excerpt),
      cover: COVERS[i % COVERS.length],
      tag: p.tag,
      status,
      featured: p.featured,
      authorName: p.author,
      scheduledAt: status === "scheduled" ? rebase(p.publishedAt) : null,
      publishedAt: status === "published" ? rebase(p.publishedAt) : null,
      createdAt: new Date(rebase(p.publishedAt).getTime() - 3 * 86_400_000),
    });
  }

  /* -------------------------------- Analytics -------------------------------- */
  await db.insert(s.goals).values([
    { name: "Signed up", type: "event", value: "signup" },
    { name: "Booked a demo", type: "event", value: "demo-booked" },
    { name: "Viewed pricing", type: "path", value: "/pricing" },
  ]);

  const publishedSlugs = POSTS.filter((p) => p.status !== "draft" && p.status !== "scheduled").map((p) => `/blog/${p.slug}`);
  const PATHS: Array<[string, number]> = [
    ["/", 30],
    ["/pricing", 12],
    ["/blog", 8],
    ...publishedSlugs.map((p, i) => [p, Math.max(1, 9 - i)] as [string, number]),
    ["/features/crm", 6],
    ["/docs/self-hosting", 6],
    ["/changelog", 4],
    ["/about", 3],
    ["/signup", 4],
  ];
  const REFERRERS: Array<[string | null, number]> = [
    [null, 34],
    ["google.com", 28],
    ["linkedin.com", 10],
    ["news.ycombinator.com", 6],
    ["x.com", 5],
    ["github.com", 4],
    ["bing.com", 3],
    ["duckduckgo.com", 3],
    ["bsky.app", 2],
  ];
  const BROWSERS: Array<[string, number]> = [["Chrome", 58], ["Safari", 20], ["Firefox", 8], ["Edge", 7], ["Arc", 4], ["Brave", 3]];
  const OSES: Array<[string, number]> = [["macOS", 38], ["Windows", 30], ["iOS", 14], ["Android", 10], ["Linux", 8]];
  const COUNTRY_W: Array<[string, number]> = [["US", 34], ["DE", 12], ["GB", 10], ["IN", 7], ["FR", 6], ["CA", 5], ["NL", 5], ["BR", 4], ["ES", 4], ["SE", 3], ["JP", 3], ["AU", 3], ["PT", 2], ["IT", 2]];
  const HOURS = [0.18, 0.12, 0.09, 0.08, 0.09, 0.14, 0.28, 0.52, 0.82, 1, 1.04, 0.98, 0.9, 0.94, 0.98, 0.95, 0.86, 0.74, 0.62, 0.55, 0.5, 0.44, 0.36, 0.26];
  const WEEKDAY = [0.72, 1.05, 1.12, 1.1, 1.06, 0.95, 0.7];
  const TITLES: Record<string, string> = { "/": "Northwind Studio", "/pricing": "Pricing", "/blog": "Blog" };

  const rows: Array<typeof s.pageviews.$inferInsert> = [];
  const DAYS = 60;
  const today = new Date(real);
  today.setHours(0, 0, 0, 0);
  for (let d = DAYS - 1; d >= 0; d--) {
    const day = new Date(today.getTime() - d * 86_400_000);
    const trend = 150 + ((DAYS - d) / DAYS) * 110;
    let visitors = Math.round(trend * WEEKDAY[day.getDay()] * (0.9 + rand() * 0.2));
    if (d === 0) visitors = Math.round((visitors * real.getHours()) / 24);
    for (let v = 0; v < visitors; v++) {
      const visitorId = `v_${d}_${v}_${Math.floor(rand() * 1e9).toString(36)}`;
      const sessionsCount = rand() < 0.2 ? 2 : 1;
      const browser = pick(BROWSERS);
      const os = pick(OSES);
      const device = os === "iOS" || os === "Android" ? (rand() < 0.15 ? "tablet" : "mobile") : "desktop";
      const country = pick(COUNTRY_W);
      for (let sIdx = 0; sIdx < sessionsCount; sIdx++) {
        const sessionId = `${visitorId}_s${sIdx}`;
        let hour = 0;
        let r = rand() * HOURS.reduce((a, b) => a + b, 0);
        for (let h = 0; h < 24; h++) {
          r -= HOURS[h];
          if (r <= 0) {
            hour = h;
            break;
          }
        }
        let t = day.getTime() + hour * 3_600_000 + Math.floor(rand() * 3_600_000);
        if (t > real.getTime()) t = real.getTime() - Math.floor(rand() * 3_600_000);
        const ref = pick(REFERRERS);
        const utm = !ref && rand() < 0.12 ? { utmSource: "newsletter", utmMedium: "email", utmCampaign: "northwind-weekly" } : {};
        const pagesInSession = rand() < 0.38 ? 1 : 1 + Math.ceil(-Math.log(1 - rand()) * 1.6);
        for (let pIdx = 0; pIdx < pagesInSession; pIdx++) {
          const path = pick(PATHS);
          rows.push({
            visitorId,
            sessionId,
            type: "pageview",
            path,
            title: TITLES[path] ?? path.replace(/^\/blog\//, "").replace(/-/g, " "),
            referrer: pIdx === 0 ? ref : null,
            ...(pIdx === 0 ? utm : {}),
            browser,
            os,
            device,
            country,
            createdAt: new Date(t),
          });
          t += 20_000 + Math.floor(rand() * 150_000);
          if (t > real.getTime()) break;
        }
        const r2 = rand();
        const evt = r2 < 0.017 ? "signup" : r2 < 0.021 ? "demo-booked" : r2 < 0.07 ? "pricing-cta" : null;
        if (evt && t <= real.getTime()) {
          rows.push({ visitorId, sessionId, type: "event", name: evt, path: evt === "signup" ? "/signup" : "/pricing", browser, os, device, country, createdAt: new Date(t) });
        }
      }
    }
  }
  // Maya's identified visits (links analytics to her CRM record).
  const mayaVisitor = "v_maya_chen";
  const maya = (offsetMin: number, path: string, referrer: string | null = null) => ({
    visitorId: mayaVisitor,
    sessionId: `${mayaVisitor}_today`,
    type: "pageview" as const,
    path,
    title: path,
    referrer,
    browser: "Chrome",
    os: "macOS",
    device: "desktop",
    country: "DE",
    createdAt: new Date(real.getTime() - offsetMin * 60_000),
  });
  rows.push(maya(105, "/blog/replaced-six-tools-with-one", "google.com"), maya(102, "/pricing"), maya(98, "/features/crm"));
  for (let i = 0; i < rows.length; i += 500) await db.insert(s.pageviews).values(rows.slice(i, i + 500));
  await db.update(s.people).set({ visitorId: mayaVisitor }).where(sqlEq(s.people.id, mayaId));

  /* -------------------------------- SEO -------------------------------- */
  const tracked = new Set(["open source crm", "self hosted crm", "crm for startups", "email marketing open source", "open source marketing tools", "self hosted email marketing", "crm with email marketing", "how to choose a crm"]);
  for (const k of KEYWORDS) {
    const isTracked = tracked.has(k.keyword);
    const position = isTracked ? 2 + Math.floor(rand() * 24) : null;
    await db.insert(s.keywords).values({
      keyword: k.keyword,
      volume: k.volume,
      kd: k.kd,
      cpc: k.cpc,
      competition: k.competition,
      intent: k.intent,
      trend: k.trend,
      saved: true,
      tracked: isTracked,
      position,
      previousPosition: position ? Math.max(1, position + Math.round((rand() - 0.5) * 6)) : null,
      rankingUrl: isTracked ? "https://northwind.studio/blog/replaced-six-tools-with-one" : null,
      lastCheckedAt: isTracked ? new Date(real.getTime() - 9 * 3_600_000) : null,
      source: "demo",
    });
  }
  const auditId = crypto.randomUUID();
  const finished = rebase(AUDIT.finishedAt);
  await db.insert(s.audits).values({
    id: auditId,
    url: AUDIT.url,
    status: "done",
    maxPages: AUDIT.pageLimit,
    pagesCrawled: AUDIT.pagesCrawled,
    avgResponseMs: AUDIT.avgResponseMs,
    startedAt: new Date(finished.getTime() - 142_000),
    finishedAt: finished,
    createdAt: new Date(finished.getTime() - 142_000),
  });
  await db.insert(s.auditPages).values(
    PAGES.map((p) => ({
      auditId,
      url: `${AUDIT.url}${p.path}`,
      statusCode: p.status,
      title: p.title,
      wordCount: p.words,
      images: p.images,
      imagesMissingAlt: p.imagesMissingAlt,
      responseMs: p.speedMs,
      h1Count: 1,
    })),
  );
  await db.insert(s.auditIssues).values(
    ISSUES.flatMap((issue) =>
      issue.pages.map((pg) => ({ auditId, type: issue.id, severity: issue.severity, pageUrl: `${AUDIT.url}${pg.path}`, detail: pg.detail })),
    ),
  );

  /* -------------------------------- Social -------------------------------- */
  const channelIds = new Map<string, string>();
  const supported = new Set<string>(s.SOCIAL_NETWORKS);
  for (const c of CHANNELS) {
    if (!supported.has(c.network)) continue;
    const id = crypto.randomUUID();
    channelIds.set(c.id, id);
    await db.insert(s.channels).values({
      id,
      name: c.name,
      network: c.network as s.SocialNetwork,
      handle: c.handle,
      status: c.status === "reconnect" ? "needs_reconnect" : c.status === "disabled" ? "disabled" : "active",
      group: c.group,
      credentials: null,
    });
  }
  const socialRows = SOCIAL_POSTS.filter((p) => channelIds.has(p.channelId)).map((p) => {
    const at = rebase(p.at);
    return {
      channelId: channelIds.get(p.channelId)!,
      text: p.text,
      scheduledAt: at,
      // Demo channels have no credentials: queued posts stay drafts so nothing fails on its own.
      state: p.state === "queue" ? ("draft" as const) : p.state,
      tag: p.tag ?? null,
      method: p.method,
      publishedAt: p.state === "published" ? at : null,
      error: p.error ?? null,
      createdAt: new Date(at.getTime() - 86_400_000),
    };
  });
  await db.insert(s.socialPosts).values(socialRows);

  console.log(`[seed] demo workspace ready in ${Date.now() - started}ms (${rows.length} pageviews)`);
}

