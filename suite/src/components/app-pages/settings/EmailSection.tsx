"use client";

import { EnvelopeSimple, Tray } from "@phosphor-icons/react";
import Link from "next/link";
import { useTransition } from "react";
import { sendTestEmail } from "@/app/app/settings/actions";
import { Panel, PanelHead } from "@/components/app/Panel";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { CopyField, Lede, PanelFoot, StatusLine } from "./ui";

/** Email delivery status (SMTP or the built-in Outbox) and a test send. */
export function EmailSection({ mode, smtpHost, myEmail }: { mode: "smtp" | "outbox"; smtpHost: string | null; myEmail: string }) {
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();

  const test = () =>
    startTransition(async () => {
      const res = await sendTestEmail();
      if ("error" in res) toast(res.error);
      else toast(res.mode === "smtp" ? `Test email sent to ${res.to}` : `Test email saved to the Outbox`);
    });

  return (
    <Panel>
      <PanelHead title="Email sending">
        {mode === "smtp" ? <StatusLine tone="good">SMTP connected</StatusLine> : <StatusLine tone="warn">Outbox only</StatusLine>}
      </PanelHead>
      <div className="grid gap-4 p-5">
        {mode === "smtp" ? (
          <Lede>
            Campaigns, automations and test emails go out through <b className="font-medium text-[var(--o-ink)]">{smtpHost}</b> (from{" "}
            <code className="font-mono text-[12px]">SMTP_URL</code>). Demo addresses on reserved domains such as <code className="font-mono text-[12px]">.example</code> and{" "}
            <code className="font-mono text-[12px]">.test</code> are never delivered; they land in the{" "}
            <Link href="/app/email/outbox" className="text-[var(--o-accent)] hover:underline">
              Outbox
            </Link>
            .
          </Lede>
        ) : (
          <>
            <Lede>
              No mail server is configured, so nothing leaves this server: every email MRKT sends is stored in the{" "}
              <Link href="/app/email/outbox" className="font-medium text-[var(--o-accent)] hover:underline">
                Outbox
              </Link>
              , where you can read it exactly as recipients would. To deliver real email, set <code className="font-mono text-[12px]">SMTP_URL</code> in the
              server&apos;s environment and restart MRKT:
            </Lede>
            <CopyField value="SMTP_URL=smtps://user:pass@smtp.example.com:465" className="max-w-[520px]" />
            <p className="text-xs text-[var(--o-ink-3)]">
              Any SMTP provider works (Postmark, Amazon SES, Resend, Mailgun, your own server). Use <code className="font-mono">smtp://</code> with port 587 for STARTTLS.
            </p>
          </>
        )}
      </div>
      <PanelFoot note={`The test goes to ${myEmail}.`}>
        {mode === "outbox" && (
          <Button variant="quiet" size="app" href="/app/email/outbox">
            <Tray />
            Open Outbox
          </Button>
        )}
        <Button variant="raised" size="app" onClick={test} disabled={pending}>
          <EnvelopeSimple />
          {pending ? "Sending…" : "Send a test email"}
        </Button>
      </PanelFoot>
    </Panel>
  );
}
