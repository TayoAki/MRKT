import "server-only";
import { runScheduledPublish } from "@/server/site/posts";
import type { JobHandler } from "../queue";

/** Owner: Website module. Implements site.publish_scheduled. */
export const siteHandlers: Record<string, JobHandler> = {
  /** { postId, publish?, email, audience?, channelIds } — publish a scheduled post and queue its newsletter/social follow-ups. */
  "site.publish_scheduled": runScheduledPublish,
};
