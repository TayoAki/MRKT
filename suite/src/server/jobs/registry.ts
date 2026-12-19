import "server-only";
import type { JobHandler } from "./queue";
import { emailHandlers } from "./handlers/email";
import { seoHandlers } from "./handlers/seo";
import { siteHandlers } from "./handlers/site";
import { socialHandlers } from "./handlers/social";

/** All job handlers by type. Each module owns its handlers file. */
export const HANDLERS: Record<string, JobHandler> = {
  ...emailHandlers,
  ...socialHandlers,
  ...siteHandlers,
  ...seoHandlers,
};
