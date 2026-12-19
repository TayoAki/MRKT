import "server-only";
import type { JobHandler } from "../queue";
import { publishSocialPost, socialFromPost } from "@/server/social/service";

/** Owner: Social module. Implements social.publish, social.from_post. */
export const socialHandlers: Record<string, JobHandler> = {
  /** Publish one queued social post to its channel. Payload: { socialPostId }. */
  "social.publish": async (payload) => {
    const socialPostId = typeof payload.socialPostId === "string" ? payload.socialPostId : "";
    if (!socialPostId) return;
    await publishSocialPost(socialPostId);
  },
  /** Queue announcement posts for a website post. Payload: { postId, channelIds: string[] }. */
  "social.from_post": async (payload) => {
    const postId = typeof payload.postId === "string" ? payload.postId : "";
    const channelIds = Array.isArray(payload.channelIds) ? payload.channelIds.filter((x): x is string => typeof x === "string") : [];
    if (!postId || !channelIds.length) return;
    await socialFromPost({ postId, channelIds });
  },
};
