import "server-only";
import { asc, count, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { apiKeys, campaigns, people, posts, socialPosts, users } from "@/db/schema";
import { AI_MODEL, aiEnabled } from "@/server/ai";
import type { CurrentUser } from "@/server/auth";
import { mailMode } from "@/server/mailer";
import { getSettings } from "@/server/settings";

/** Read models for the Settings page. Never returns secrets (passwords, key hashes, SMTP credentials). */

export const canManageWorkspace = (u: Pick<CurrentUser, "role">) => u.role === "owner" || u.role === "admin";

/** The SMTP server host from SMTP_URL, without credentials. */
function smtpHost(): string | null {
  const raw = process.env.SMTP_URL;
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return u.port ? `${u.hostname}:${u.port}` : u.hostname;
  } catch {
    return "configured";
  }
}

export type DataForSeoStatus = {
  source: "env" | "settings" | "none";
  login: string;
  hasSavedPassword: boolean;
  savedLogin: string;
};

export async function dataForSeoStatus(): Promise<DataForSeoStatus> {
  const s = await getSettings();
  const envLogin = process.env.DATAFORSEO_LOGIN ?? "";
  const envPassword = process.env.DATAFORSEO_PASSWORD ?? "";
  const hasSavedPassword = Boolean(s.dataforseoPassword);
  if (envLogin && envPassword) return { source: "env", login: envLogin, hasSavedPassword, savedLogin: s.dataforseoLogin };
  if (s.dataforseoLogin && s.dataforseoPassword) return { source: "settings", login: s.dataforseoLogin, hasSavedPassword, savedLogin: s.dataforseoLogin };
  return { source: "none", login: "", hasSavedPassword, savedLogin: s.dataforseoLogin };
}

/** Active DataForSEO credentials (env first). Server-only. */
export async function dataForSeoCredentials(): Promise<{ login: string; password: string } | null> {
  const envLogin = process.env.DATAFORSEO_LOGIN;
  const envPassword = process.env.DATAFORSEO_PASSWORD;
  if (envLogin && envPassword) return { login: envLogin, password: envPassword };
  const s = await getSettings();
  if (s.dataforseoLogin && s.dataforseoPassword) return { login: s.dataforseoLogin, password: s.dataforseoPassword };
  return null;
}

let tzList: string[] | null = null;
function timeZones(): string[] {
  if (!tzList) {
    const all = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
    tzList = all.includes("UTC") ? all : ["UTC", ...all];
  }
  return tzList;
}

export async function getSettingsPageData(user: CurrentUser) {
  const db = await getDb();
  const settings = await getSettings();
  const [team, keys, dataforseo, demoCounts] = await Promise.all([
    db
      .select({ id: users.id, name: users.name, email: users.email, role: users.role, createdAt: users.createdAt })
      .from(users)
      .orderBy(asc(users.createdAt), asc(users.email)),
    db
      .select({
        id: apiKeys.id,
        name: apiKeys.name,
        prefix: apiKeys.prefix,
        createdAt: apiKeys.createdAt,
        lastUsedAt: apiKeys.lastUsedAt,
        createdBy: users.name,
      })
      .from(apiKeys)
      .leftJoin(users, eq(users.id, apiKeys.createdBy))
      .orderBy(desc(apiKeys.createdAt)),
    dataForSeoStatus(),
    settings.demoData
      ? Promise.all([
          db.select({ n: count() }).from(people),
          db.select({ n: count() }).from(campaigns),
          db.select({ n: count() }).from(posts),
          db.select({ n: count() }).from(socialPosts),
        ]).then(([[p], [c], [w], [s]]) => ({ people: p?.n ?? 0, campaigns: c?.n ?? 0, posts: w?.n ?? 0, socialPosts: s?.n ?? 0 }))
      : Promise.resolve(null),
  ]);
  const owners = team.filter((t) => t.role === "owner").length;

  return {
    me: { id: user.id, role: user.role, email: user.email, canManage: canManageWorkspace(user) },
    workspace: {
      workspaceName: settings.workspaceName,
      siteDomain: settings.siteDomain,
      timezone: settings.timezone,
      newsletterName: settings.newsletterName,
      fromName: settings.fromName,
      fromEmail: settings.fromEmail,
      postalAddress: settings.postalAddress,
    },
    timeZones: timeZones(),
    email: { mode: mailMode(), smtpHost: smtpHost() },
    tracking: { siteId: settings.trackingSiteId, appUrlFromEnv: Boolean(process.env.MRKT_APP_URL) },
    dataforseo,
    ai: { enabled: aiEnabled(), model: AI_MODEL },
    team: team.map((t) => ({ ...t, isMe: t.id === user.id, lastOwner: t.role === "owner" && owners <= 1 })),
    apiKeys: keys,
    demo: settings.demoData ? demoCounts : null,
  };
}

export type SettingsPageData = Awaited<ReturnType<typeof getSettingsPageData>>;
