"use server";

import { count, eq } from "drizzle-orm";
import { refresh, revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { apiKeys, sessions, users } from "@/db/schema";
import { hashPassword, requireUser, type CurrentUser } from "@/server/auth";
import { sendEmail } from "@/server/mailer";
import { generateApiKey } from "@/server/platform/api";
import { removeDemoContent } from "@/server/platform/demo";
import { canManageWorkspace, dataForSeoCredentials } from "@/server/platform/queries";
import { getSettings, setSettings } from "@/server/settings";

export type ActionResult<T = object> = ({ ok: true } & T) | { error: string };

const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? "Check the form and try again.";

function failure(err: unknown, fallback: string): { error: string } {
  console.error("[settings]", err);
  return { error: fallback };
}

const NEEDS_ADMIN = "Only owners and admins can change this.";

/* ------------------------------------------------------------------ */
/* Workspace                                                           */
/* ------------------------------------------------------------------ */

const isTimeZone = (tz: string) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

const workspaceSchema = z.object({
  workspaceName: z.string().trim().min(1, "Name your workspace.").max(80, "Keep the workspace name under 80 characters."),
  siteDomain: z
    .string()
    .trim()
    .toLowerCase()
    .transform((v) => v.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, ""))
    .refine((v) => v === "" || /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(v), "Enter a domain like example.com."),
  timezone: z.string().refine(isTimeZone, "Pick a time zone from the list."),
  newsletterName: z.string().trim().max(80, "Keep the newsletter name under 80 characters."),
  fromName: z.string().trim().min(1, "Enter a sender name.").max(80),
  fromEmail: z.string().trim().toLowerCase().email("Enter a valid sender email address."),
  postalAddress: z.string().trim().max(300, "Keep the postal address under 300 characters."),
});

export type WorkspaceInput = z.input<typeof workspaceSchema>;

export async function saveWorkspace(input: WorkspaceInput): Promise<ActionResult> {
  const user = await requireUser();
  if (!canManageWorkspace(user)) return { error: NEEDS_ADMIN };
  const parsed = workspaceSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  try {
    await setSettings(parsed.data);
    // The shell (sidebar name/domain, time zone) and every page read these.
    revalidatePath("/app", "layout");
    return { ok: true };
  } catch (err) {
    return failure(err, "Couldn't save the workspace settings. Try again.");
  }
}

/* ------------------------------------------------------------------ */
/* Email                                                               */
/* ------------------------------------------------------------------ */

export async function sendTestEmail(): Promise<ActionResult<{ mode: "smtp" | "outbox"; to: string }>> {
  const user = await requireUser();
  try {
    const s = await getSettings();
    const from = s.fromName ? `"${s.fromName.replace(/"/g, "")}" <${s.fromEmail}>` : s.fromEmail;
    const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const html = `<div style="font-family:system-ui,-apple-system,sans-serif;font-size:15px;line-height:1.5;color:#0e1318">
<p>Hi ${esc(user.name.split(" ")[0] ?? "")},</p>
<p>This is a test email from <b>${esc(s.workspaceName)}</b> on MRKT. If you can read this, sending works.</p>
<p style="color:#5a6370;font-size:13px">Sent as ${esc(from)}${s.postalAddress ? ` · ${esc(s.postalAddress)}` : ""}</p>
</div>`;
    const res = await sendEmail({
      to: user.email,
      from,
      subject: `Test email from ${s.workspaceName}`,
      html,
      text: `This is a test email from ${s.workspaceName} on MRKT. If you can read this, sending works.`,
    });
    revalidatePath("/app/email/outbox");
    return { ok: true, mode: res.mode, to: user.email };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[settings] test email", err);
    return { error: `The mail server rejected the test email: ${message.slice(0, 160)}` };
  }
}

/* ------------------------------------------------------------------ */
/* Integrations                                                        */
/* ------------------------------------------------------------------ */

const dataForSeoSchema = z.object({
  login: z.string().trim().min(1, "Enter your DataForSEO login.").max(200),
  password: z.string().max(200).optional(),
});

export async function saveDataForSeo(input: z.input<typeof dataForSeoSchema>): Promise<ActionResult> {
  const user = await requireUser();
  if (!canManageWorkspace(user)) return { error: NEEDS_ADMIN };
  const parsed = dataForSeoSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  try {
    const s = await getSettings();
    const password = parsed.data.password?.trim() ?? "";
    if (!password && !s.dataforseoPassword) return { error: "Enter your DataForSEO API password." };
    await setSettings({ dataforseoLogin: parsed.data.login, ...(password ? { dataforseoPassword: password } : {}) });
    refresh();
    return { ok: true };
  } catch (err) {
    return failure(err, "Couldn't save the DataForSEO credentials. Try again.");
  }
}

export async function clearDataForSeo(): Promise<ActionResult> {
  const user = await requireUser();
  if (!canManageWorkspace(user)) return { error: NEEDS_ADMIN };
  try {
    await setSettings({ dataforseoLogin: "", dataforseoPassword: "" });
    refresh();
    return { ok: true };
  } catch (err) {
    return failure(err, "Couldn't remove the credentials. Try again.");
  }
}

/** Calls DataForSEO's free account endpoint with the active credentials. */
export async function testDataForSeo(): Promise<ActionResult<{ balance: number | null; login: string }>> {
  await requireUser();
  const creds = await dataForSeoCredentials();
  if (!creds) return { error: "Add a DataForSEO login and password first." };
  try {
    const res = await fetch("https://api.dataforseo.com/v3/appendix/user_data", {
      headers: { Authorization: `Basic ${Buffer.from(`${creds.login}:${creds.password}`).toString("base64")}` },
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    if (res.status === 401) return { error: "DataForSEO rejected that login and password." };
    if (!res.ok) return { error: `DataForSEO answered with HTTP ${res.status}. Try again later.` };
    const body = (await res.json()) as { status_code?: number; status_message?: string; tasks?: Array<{ result?: Array<{ money?: { balance?: number } }> }> };
    if (body.status_code && body.status_code !== 20000) return { error: `DataForSEO: ${body.status_message ?? "request failed"}.` };
    const balance = body.tasks?.[0]?.result?.[0]?.money?.balance;
    return { ok: true, balance: typeof balance === "number" ? balance : null, login: creds.login };
  } catch (err) {
    console.error("[settings] dataforseo test", err);
    return { error: "Couldn't reach DataForSEO from this server. Check the network and try again." };
  }
}

/* ------------------------------------------------------------------ */
/* Team                                                                */
/* ------------------------------------------------------------------ */

const ROLES = ["owner", "admin", "member"] as const;
type Role = (typeof ROLES)[number];

const memberSchema = z.object({
  name: z.string().trim().min(1, "Enter their name.").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  role: z.enum(ROLES),
  password: z.string().min(8, "Use at least 8 characters for the temporary password.").max(200),
});

async function ownerCount(): Promise<number> {
  const db = await getDb();
  const [row] = await db.select({ n: count() }).from(users).where(eq(users.role, "owner"));
  return row?.n ?? 0;
}

/** Loads the target and checks the actor may change them. */
async function loadTarget(actor: CurrentUser, userId: string) {
  if (!canManageWorkspace(actor)) return { error: NEEDS_ADMIN } as const;
  const db = await getDb();
  const [target] = await db.select({ id: users.id, name: users.name, email: users.email, role: users.role }).from(users).where(eq(users.id, userId)).limit(1);
  if (!target) return { error: "That teammate no longer exists." } as const;
  if (target.role === "owner" && actor.role !== "owner") return { error: "Only an owner can change another owner." } as const;
  return { target } as const;
}

export async function addMember(input: z.input<typeof memberSchema>): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  if (!canManageWorkspace(user)) return { error: NEEDS_ADMIN };
  const parsed = memberSchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  if (parsed.data.role === "owner" && user.role !== "owner") return { error: "Only an owner can add another owner." };
  try {
    const db = await getDb();
    const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.email, parsed.data.email)).limit(1);
    if (exists) return { error: "Someone with that email is already on the team." };
    const [row] = await db
      .insert(users)
      .values({ name: parsed.data.name, email: parsed.data.email, role: parsed.data.role, passwordHash: await hashPassword(parsed.data.password) })
      .returning({ id: users.id });
    refresh();
    return { ok: true, id: row.id };
  } catch (err) {
    return failure(err, "Couldn't add the teammate. Try again.");
  }
}

export async function changeRole(input: { userId: string; role: Role }): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = z.object({ userId: z.string().min(1).max(64), role: z.enum(ROLES) }).safeParse(input);
  if (!parsed.success) return { error: "Pick a role." };
  const loaded = await loadTarget(user, parsed.data.userId);
  if ("error" in loaded) return { error: loaded.error ?? NEEDS_ADMIN };
  const { target } = loaded;
  const role = parsed.data.role;
  if (role === target.role) return { ok: true };
  if (role === "owner" && user.role !== "owner") return { error: "Only an owner can make someone an owner." };
  if (target.role === "owner" && (await ownerCount()) <= 1) return { error: "The workspace needs at least one owner. Make someone else an owner first." };
  try {
    const db = await getDb();
    await db.update(users).set({ role }).where(eq(users.id, target.id));
    // The shell shows the signed-in user's role.
    if (target.id === user.id) revalidatePath("/app", "layout");
    else refresh();
    return { ok: true };
  } catch (err) {
    return failure(err, "Couldn't change the role. Try again.");
  }
}

export async function resetMemberPassword(input: { userId: string; password: string }): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = z
    .object({ userId: z.string().min(1).max(64), password: z.string().min(8, "Use at least 8 characters for the new password.").max(200) })
    .safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const loaded = await loadTarget(user, parsed.data.userId);
  if ("error" in loaded) return { error: loaded.error ?? NEEDS_ADMIN };
  if (loaded.target.id === user.id) return { error: "You can't reset your own password here." };
  try {
    const db = await getDb();
    await db.update(users).set({ passwordHash: await hashPassword(parsed.data.password) }).where(eq(users.id, loaded.target.id));
    // Sign them out everywhere so the new password takes effect.
    await db.delete(sessions).where(eq(sessions.userId, loaded.target.id));
    return { ok: true };
  } catch (err) {
    return failure(err, "Couldn't reset the password. Try again.");
  }
}

export async function removeMember(input: { userId: string }): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = z.object({ userId: z.string().min(1).max(64) }).safeParse(input);
  if (!parsed.success) return { error: "Pick a teammate." };
  if (parsed.data.userId === user.id) return { error: "You can't remove yourself." };
  const loaded = await loadTarget(user, parsed.data.userId);
  if ("error" in loaded) return { error: loaded.error ?? NEEDS_ADMIN };
  if (loaded.target.role === "owner" && (await ownerCount()) <= 1) return { error: "You can't remove the last owner." };
  try {
    const db = await getDb();
    // Sessions cascade; API keys they created stay (created_by is set to null).
    await db.delete(users).where(eq(users.id, loaded.target.id));
    refresh();
    return { ok: true };
  } catch (err) {
    return failure(err, "Couldn't remove the teammate. Try again.");
  }
}

/* ------------------------------------------------------------------ */
/* API keys                                                            */
/* ------------------------------------------------------------------ */

export async function createApiKey(input: { name: string }): Promise<ActionResult<{ key: string; prefix: string; id: string }>> {
  const user = await requireUser();
  if (!canManageWorkspace(user)) return { error: "Only owners and admins can create API keys." };
  const parsed = z.object({ name: z.string().trim().min(1, "Name the key, e.g. Zapier.").max(60, "Keep the name under 60 characters.") }).safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  try {
    const db = await getDb();
    const { key, prefix, keyHash } = generateApiKey();
    const [row] = await db.insert(apiKeys).values({ name: parsed.data.name, prefix, keyHash, createdBy: user.id }).returning({ id: apiKeys.id });
    refresh();
    return { ok: true, key, prefix, id: row.id };
  } catch (err) {
    return failure(err, "Couldn't create the key. Try again.");
  }
}

export async function revokeApiKey(input: { id: string }): Promise<ActionResult> {
  const user = await requireUser();
  if (!canManageWorkspace(user)) return { error: "Only owners and admins can revoke API keys." };
  const parsed = z.object({ id: z.string().min(1).max(64) }).safeParse(input);
  if (!parsed.success) return { error: "Pick a key." };
  try {
    const db = await getDb();
    const res = await db.delete(apiKeys).where(eq(apiKeys.id, parsed.data.id));
    if (!res.rowsAffected) return { error: "That key was already revoked." };
    refresh();
    return { ok: true };
  } catch (err) {
    return failure(err, "Couldn't revoke the key. Try again.");
  }
}

/* ------------------------------------------------------------------ */
/* Demo data                                                           */
/* ------------------------------------------------------------------ */

export async function removeDemoData(): Promise<ActionResult<{ deleted: number }>> {
  const user = await requireUser();
  if (!canManageWorkspace(user)) return { error: "Only owners and admins can remove the demo data." };
  try {
    const s = await getSettings();
    if (!s.demoData) return { error: "The demo data is already gone." };
    const db = await getDb();
    const counts = await removeDemoContent(db);
    revalidatePath("/app", "layout");
    return { ok: true, deleted: Object.values(counts).reduce((a, b) => a + b, 0) };
  } catch (err) {
    return failure(err, "Couldn't remove the demo data. Nothing was deleted.");
  }
}
