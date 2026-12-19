import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { getDb } from "@/db";
import { outbox } from "@/db/schema";

/**
 * Outgoing email. If SMTP_URL is set (e.g. smtps://user:pass@smtp.example.com:465), mail goes
 * through that server. Otherwise every message is stored in the `outbox` table and can be read
 * in the app at /app/email/outbox, so the whole flow works without a mail provider.
 */

let transporter: Transporter | null | undefined;

function getTransport(): Transporter | null {
  if (transporter !== undefined) return transporter;
  const url = process.env.SMTP_URL;
  transporter = url ? nodemailer.createTransport(url) : null;
  return transporter;
}

export function mailMode(): "smtp" | "outbox" {
  return process.env.SMTP_URL ? "smtp" : "outbox";
}

export type OutgoingEmail = {
  to: string;
  from: string;
  subject: string;
  html: string;
  text?: string;
  headers?: Record<string, string>;
};

/** RFC 2606 / 6761 reserved names: demo data uses these, and they are never delivered over SMTP. */
export function isReservedAddress(email: string): boolean {
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  return /(^|\.)(example|test|invalid|localhost)$/.test(domain) || /^example\.(com|net|org)$/.test(domain);
}

/** Sends one email. Returns a message id. Throws on SMTP failure. Reserved demo addresses always go to the outbox. */
export async function sendEmail(mail: OutgoingEmail): Promise<{ messageId: string; mode: "smtp" | "outbox" }> {
  const t = getTransport();
  if (t && !isReservedAddress(mail.to)) {
    const info = await t.sendMail({
      to: mail.to,
      from: mail.from,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      headers: mail.headers,
    });
    return { messageId: String(info.messageId ?? ""), mode: "smtp" };
  }
  const db = await getDb();
  const [row] = await db
    .insert(outbox)
    .values({ to: mail.to, from: mail.from, subject: mail.subject, html: mail.html })
    .returning({ id: outbox.id });
  return { messageId: `outbox:${row.id}`, mode: "outbox" };
}
