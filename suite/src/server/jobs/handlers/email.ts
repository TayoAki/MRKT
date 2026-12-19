import "server-only";
import type { JobHandler } from "../queue";
import { handleContinue, handleTrigger } from "@/server/email/automations";
import { postNewsletter, sendCampaign } from "@/server/email/send";

/**
 * Owner: Email module.
 *   email.send_campaign   {campaignId, actor?}  send a campaign in `scheduled`/`sending` (resumable)
 *   email.post_newsletter {postId, actor?}      email a published website post to all subscribers
 *   automation.trigger    {trigger, personId}   start runs in matching automations that are on
 *   automation.continue   {runId}               resume a run after a wait
 */
export const emailHandlers: Record<string, JobHandler> = {
  "email.send_campaign": async (p) => {
    if (typeof p.campaignId !== "string") throw new Error("campaignId is required");
    await sendCampaign(p.campaignId, typeof p.actor === "string" ? p.actor : undefined);
  },
  "email.post_newsletter": async (p) => {
    if (typeof p.postId !== "string") throw new Error("postId is required");
    await postNewsletter(p.postId, typeof p.actor === "string" ? p.actor : undefined);
  },
  "automation.trigger": (p) => handleTrigger(p),
  "automation.continue": (p) => handleContinue(p),
};
