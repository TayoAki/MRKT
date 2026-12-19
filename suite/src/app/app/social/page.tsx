import type { Metadata } from "next";
import { SocialCalendar } from "@/components/app-pages/social/SocialCalendar";

export const metadata: Metadata = {
  title: "Social calendar · MRKT",
};

/** SITE_SPEC 7.12 — social calendar + composer (Postiz, light). `?compose=1` opens the composer. */
export default function SocialPage() {
  return <SocialCalendar />;
}
