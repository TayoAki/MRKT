import type { Metadata } from "next";
import { AutomationCanvas } from "@/components/app-pages/email/AutomationCanvas";
import { requireUser } from "@/server/auth";
import { getAutomationsData } from "@/server/email/queries";

export const metadata: Metadata = { title: "Automations · MRKT" };
export const instant = false;

/** SITE_SPEC 7.6 — automation canvas, full-bleed (no PageHead). `?id=` picks the automation. */
export default async function AutomationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser();
  const { id } = await searchParams;
  const data = await getAutomationsData(typeof id === "string" ? id : null);
  return <AutomationCanvas key={data.current?.id ?? "none"} data={data} />;
}
