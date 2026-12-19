import type { Metadata } from "next";
import { Composer } from "@/components/app-pages/email/Composer";

export const metadata: Metadata = { title: "New campaign · MRKT" };

/** SITE_SPEC 7.5 — campaign composer, full width (no PageHead). */
export default function ComposePage() {
  return <Composer />;
}
