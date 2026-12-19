"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { endSession, hasAnyUser, hashPassword, startSession, verifyPassword } from "@/server/auth";
import { setSettings } from "@/server/settings";

export type AuthState = { error?: string; email?: string; name?: string; workspace?: string } | undefined;

const safeNext = (v: FormDataEntryValue | null) => {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/app") ? s : "/app";
};

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export async function login(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  const email = String(formData.get("email") ?? "");
  if (!parsed.success) return { error: parsed.error.issues[0]?.message, email };
  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.email, parsed.data.email)).limit(1);
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return { error: "That email and password don't match an account.", email };
  }
  await startSession(user.id);
  redirect(safeNext(formData.get("next")));
}

const signupSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters for your password."),
  workspace: z.string().trim().min(1, "Name your workspace.").max(80),
});

/** Creates the first account (the workspace owner). Later accounts are added from Settings. */
export async function signup(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const raw = {
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    workspace: formData.get("workspace"),
  };
  const keep = { email: String(raw.email ?? ""), name: String(raw.name ?? ""), workspace: String(raw.workspace ?? "") };
  if (await hasAnyUser()) {
    return { error: "This workspace already has an owner. Sign in, or ask them to add you in Settings.", ...keep };
  }
  const parsed = signupSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message, ...keep };
  const db = await getDb();
  const [user] = await db
    .insert(users)
    .values({
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash: await hashPassword(parsed.data.password),
      role: "owner",
    })
    .returning({ id: users.id });
  await setSettings({ workspaceName: parsed.data.workspace });
  await startSession(user.id);
  redirect("/app");
}

export async function logout(): Promise<void> {
  await endSession();
  redirect("/login");
}
