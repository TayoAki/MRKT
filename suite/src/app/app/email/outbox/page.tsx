import type { Metadata } from "next";
import { Outbox } from "@/components/app-pages/email/Outbox";
import { requireUser } from "@/server/auth";
import { getOutbox } from "@/server/email/queries";

export const metadata: Metadata = { title: "Outbox · MRKT" };
export const instant = false;

/** Dev mailbox: every email sent while SMTP isn't set up (and every demo address) lands here. `?m=` picks one. */
export default async function OutboxPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser();
  const { m } = await searchParams;
  const data = await getOutbox(typeof m === "string" ? m : null);
  return (
    <div className="px-6 pb-8">
      <Outbox data={data} />
    </div>
  );
}
