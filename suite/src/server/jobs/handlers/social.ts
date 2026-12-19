import "server-only";
import type { JobHandler } from "../queue";

/** Owner: Social module. Implements social.publish, social.from_post. */
export const socialHandlers: Record<string, JobHandler> = {};
