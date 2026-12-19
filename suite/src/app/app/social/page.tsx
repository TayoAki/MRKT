import type { Metadata } from "next";
import { io } from "next/cache";
import { SocialCalendar } from "@/components/app-pages/social/SocialCalendar";
import { dayKeyOf, fromWall, parseDayKey, parseView, toWall, visibleRange } from "@/components/app-pages/social/dates";
import { requireUser } from "@/server/auth";
import { getSettings } from "@/server/settings";
import { listChannels, listPosts } from "@/server/social/queries";

export const instant = false;

export const metadata: Metadata = {
  title: "Social calendar · MRKT",
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * SITE_SPEC 7.12 — social calendar + composer (Postiz, light).
 * `?view=day|week|month&date=YYYY-MM-DD` picks the visible range; `?compose=1` opens the composer.
 */
export default async function SocialPage({ searchParams }: PageProps<"/app/social">) {
  await requireUser();
  const sp = await searchParams;
  const settings = await getSettings();
  const tz = settings.timezone;
  await io(); // request time, not prerender time
  const now = new Date();
  const view = parseView(one(sp.view));
  const cursor = parseDayKey(one(sp.date)) ?? toWall(now, tz);
  const range = visibleRange(view, cursor);
  const [channels, posts] = await Promise.all([listChannels(), listPosts({ from: fromWall(range.from, tz), to: fromWall(range.to, tz) })]);

  return (
    <SocialCalendar
      view={view}
      date={dayKeyOf(cursor)}
      timezone={tz}
      serverNow={now}
      channels={channels}
      posts={posts}
      compose={one(sp.compose) === "1"}
      siteDomain={settings.siteDomain}
    />
  );
}
