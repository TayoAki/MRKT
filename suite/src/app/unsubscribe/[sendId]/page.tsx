import type { Metadata } from "next";
import { unsubscribeInfo } from "@/server/email/tracking";
import { getSettings } from "@/server/settings";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false, follow: false } };
export const instant = false;

function mask(email: string): string {
  const [user, domain] = email.split("@");
  if (!domain) return email;
  const shown = user.length <= 2 ? user[0] : `${user.slice(0, 2)}`;
  return `${shown}${"•".repeat(Math.max(2, Math.min(6, user.length - shown.length)))}@${domain}`;
}

/** Public unsubscribe page (paper surface). The button POSTs to ./one-click, which works without JS. */
export default async function UnsubscribePage({
  params,
  searchParams,
}: {
  params: Promise<{ sendId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ sendId }, sp, settings] = await Promise.all([params, searchParams, getSettings()]);
  const info = sendId === "preview" ? null : await unsubscribeInfo(sendId);
  const name = info?.newsletterName ?? (settings.newsletterName || settings.workspaceName);
  const done = sp.done === "1" || (info?.found && !info.subscribed);

  let title: string;
  let body: React.ReactNode;
  let form = false;
  if (!info) {
    title = "This is a test email";
    body = <>Unsubscribe links work in the emails your subscribers receive. Nothing changed.</>;
  } else if (!info.found) {
    title = "This link doesn’t work";
    body = <>It may be incomplete or out of date. To stop getting emails, reply to any of them and ask to be removed.</>;
  } else if (done) {
    title = "You’re unsubscribed";
    body = (
      <>
        <span className="font-medium text-foreground">{mask(info.email ?? "")}</span> won’t get {name} anymore. It can take a moment for emails
        already on their way to stop.
      </>
    );
  } else {
    title = `Unsubscribe from ${name}?`;
    body = (
      <>
        <span className="font-medium text-foreground">{mask(info.email ?? "")}</span> will stop getting {name}
        {info.subject ? <> and emails like “{info.subject}”</> : null}.
      </>
    );
    form = true;
  }

  return (
    <main className="relative isolate flex min-h-dvh flex-col items-center justify-center px-4 py-16">
      <div className="absolute inset-x-0 top-0 -z-10 h-[36rem] bg-dots" />
      <p className="mb-8 text-[15px] font-semibold tracking-tight">{settings.workspaceName}</p>
      <div className="w-full max-w-sm animate-enter rounded-3xl bg-card p-7 shadow-float">
        <h1 className="font-display text-[2rem] leading-[1.05] font-[460] tracking-[-0.03em]">{title}</h1>
        <p className="mt-3 text-[15px] leading-6 text-muted-foreground">{body}</p>
        {form && (
          <form method="post" action={`/unsubscribe/${encodeURIComponent(sendId)}/one-click`} className="mt-6">
            <button
              type="submit"
              className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary text-[15px] font-medium text-primary-foreground transition-[background-color,scale] duration-150 hover:bg-primary/80 active:scale-[0.98]"
            >
              Unsubscribe
            </button>
          </form>
        )}
      </div>
      {settings.postalAddress && <p className="mt-6 text-sm text-muted-foreground">{settings.postalAddress}</p>}
    </main>
  );
}
