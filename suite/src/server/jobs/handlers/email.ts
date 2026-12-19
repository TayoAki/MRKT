import "server-only";
import type { JobHandler } from "../queue";

/** Owner: Email module. Implements email.send_campaign, email.post_newsletter, automation.trigger, automation.continue. */
export const emailHandlers: Record<string, JobHandler> = {};
