import type { Metadata } from "next";
import { AutomationCanvas } from "@/components/app-pages/email/AutomationCanvas";

export const metadata: Metadata = { title: "Welcome series · Automations · MRKT" };

/** SITE_SPEC 7.6 — automation canvas, full-bleed (no PageHead). */
export default function AutomationsPage() {
  return <AutomationCanvas />;
}
