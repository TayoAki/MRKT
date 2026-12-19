import "server-only";
import type { JobHandler } from "../queue";

/** Owner: Website module. Implements site.publish_scheduled. */
export const siteHandlers: Record<string, JobHandler> = {};
