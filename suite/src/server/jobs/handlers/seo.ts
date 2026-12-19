import "server-only";
import type { JobHandler } from "../queue";

/** Owner: SEO module. Implements seo.run_audit, seo.check_ranks. */
export const seoHandlers: Record<string, JobHandler> = {};
