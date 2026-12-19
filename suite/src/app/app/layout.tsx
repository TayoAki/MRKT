import { count, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { getDb } from "@/db";
import { people, posts } from "@/db/schema";
import { AppShell } from "@/components/app/AppShell";
import { formatNumber } from "@/lib/format";
import { requireUser } from "@/server/auth";
import { getSettings } from "@/server/settings";
import { logout } from "../(auth)/actions";

export const metadata: Metadata = {
  title: "MRKT",
};

// Every /app page reads the session and the database at request time.
export const instant = false;

export default async function AppLayout({ children }: LayoutProps<"/app">) {
  const user = await requireUser();
  const settings = await getSettings();
  const db = await getDb();
  const [[peopleCount], [postCount]] = await Promise.all([
    db.select({ n: count() }).from(people),
    db.select({ n: count() }).from(posts).where(eq(posts.status, "published")),
  ]);
  return (
    <AppShell
      user={user}
      workspace={{
        name: settings.workspaceName,
        domain: settings.siteDomain,
        timezone: settings.timezone,
        demoData: settings.demoData,
      }}
      counts={{
        "/app/crm": formatNumber(peopleCount?.n ?? 0),
        "/app/site": formatNumber(postCount?.n ?? 0),
      }}
      logoutAction={logout}
    >
      {children}
    </AppShell>
  );
}
