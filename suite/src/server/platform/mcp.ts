import "server-only";
import { z } from "zod";
import { PERSON_STAGES } from "@/db/schema";
import { getSettings } from "@/server/settings";
import { actorOf, describeIssues, paginated, type ApiPrincipal } from "./api";
import {
  analyticsSummary,
  analyticsSummarySchema,
  campaignListSchema,
  contactCreateSchema,
  contactListSchema,
  createContact,
  createPostDraft,
  dealListSchema,
  getCampaignReport,
  getContact,
  keywordListSchema,
  listCampaigns,
  listChannels,
  listContacts,
  listDeals,
  listKeywords,
  postDraftSchema,
  scheduleSocialPost,
  socialPostSchema,
  updateContact,
} from "./data";
import { PlatformError } from "./errors";

/**
 * MCP (Model Context Protocol) server for MRKT: stateless Streamable HTTP, JSON responses.
 * Handles initialize, notifications, ping, tools/list and tools/call. Tools reuse the REST API's
 * data functions; social posts created here are marked `method: "mcp"`.
 */

export const MCP_PROTOCOL_VERSION = "2025-06-18";
export const SUPPORTED_PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const SERVER_INFO = { name: "mrkt", title: "MRKT", version: "1.0.0" };

/* ------------------------------------------------------------------ */
/* Tools                                                               */
/* ------------------------------------------------------------------ */

type Annotations = { readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean; openWorldHint?: boolean };

type Tool<S extends z.ZodType = z.ZodType> = {
  name: string;
  title: string;
  description: string;
  input: S;
  annotations: Annotations;
  run: (args: z.output<S>, auth: ApiPrincipal) => Promise<unknown>;
};

const tool = <S extends z.ZodType>(t: Tool<S>) => t as unknown as Tool;

const page = (def = 25) => ({
  limit: z.number().int().min(1).max(100).default(def).describe(`Max results (1-100, default ${def}).`),
  offset: z.number().int().min(0).default(0).describe("Results to skip, for paging."),
});

const READ: Annotations = { readOnlyHint: true, openWorldHint: false };

const TOOLS: Tool[] = [
  tool({
    name: "list_contacts",
    title: "List contacts",
    description:
      "List CRM contacts (people), newest first. Filter by a search query (name or email), lifecycle stage, tag or company. Returns contacts with company, stage, tags, email subscription and last touch, plus pagination.",
    input: contactListSchema.extend(page()),
    annotations: READ,
    run: async ({ limit, offset, ...filter }) => {
      const { data, total } = await listContacts(filter, { limit, offset });
      return paginated(data, total, { limit, offset });
    },
  }),
  tool({
    name: "get_contact",
    title: "Get a contact",
    description: "Get one contact by id or email, with their company, deals, latest notes and cross-module activity timeline (emails opened, pages viewed, stage changes).",
    input: z.strictObject({ contact: z.string().trim().min(1).max(254).describe("Contact id or email address.") }),
    annotations: READ,
    run: async ({ contact }) => getContact(contact),
  }),
  tool({
    name: "create_contact",
    title: "Create a contact",
    description:
      "Create a CRM contact. Email is required and must be unique. Pass `company` (a name) to link or create a company. Set `subscribed: true` only when the person agreed to receive email; it starts 'subscribed' automations.",
    input: contactCreateSchema,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    run: async (args, auth) => createContact(args, actorOf(auth, "mcp")),
  }),
  tool({
    name: "update_contact_stage",
    title: "Update a contact's stage",
    description: `Move a contact to a lifecycle stage (${PERSON_STAGES.join(", ")}). Logs the change on their timeline and starts any automation triggered by that stage.`,
    input: z.strictObject({
      contact: z.string().trim().min(1).max(254).describe("Contact id or email address."),
      stage: z.enum(PERSON_STAGES).describe("New lifecycle stage."),
    }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    run: async ({ contact, stage }, auth) => updateContact(contact, { stage }, actorOf(auth, "mcp")),
  }),
  tool({
    name: "list_deals",
    title: "List deals",
    description: "List pipeline deals (recently updated first) with amount, stage, close date, company and contact. Optionally filter by stage, company or contact. Includes the total open pipeline amount.",
    input: dealListSchema.extend(page()),
    annotations: READ,
    run: async ({ limit, offset, ...filter }) => {
      const { data, total, openAmount } = await listDeals(filter, { limit, offset });
      return { ...paginated(data, total, { limit, offset }), summary: { openAmount } };
    },
  }),
  tool({
    name: "list_campaigns",
    title: "List email campaigns",
    description: "List email campaigns (most recent first) with status, schedule and delivery stats: sends, delivered, unique opens/clicks, open rate, click rate, unsubscribes. Rates are fractions (0.52 = 52%).",
    input: campaignListSchema.extend(page(20)),
    annotations: READ,
    run: async ({ limit, offset, ...filter }) => {
      const { data, total } = await listCampaigns(filter, { limit, offset });
      return paginated(data, total, { limit, offset });
    },
  }),
  tool({
    name: "get_campaign_report",
    title: "Get a campaign report",
    description: "Full report for one email campaign: settings, delivery stats, open and click rates, unsubscribes, the most clicked links and a plain-text preview of the body.",
    input: z.strictObject({ id: z.string().trim().min(1).max(64).describe("Campaign id (from list_campaigns).") }),
    annotations: READ,
    run: async ({ id }) => getCampaignReport(id),
  }),
  tool({
    name: "create_post_draft",
    title: "Create a website post draft",
    description:
      "Create a draft blog post on the website. Never publishes: a teammate reviews and publishes it in the editor. Pass the body as `html` or as plain `text` (blank lines separate paragraphs). Returns the post and its editor link.",
    input: postDraftSchema,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    run: async (args, auth) => createPostDraft(args, actorOf(auth, "mcp")),
  }),
  tool({
    name: "schedule_social_post",
    title: "Schedule a social post",
    description:
      "Schedule a post on one social channel (get ids from list_channels; only channels with canPost: true can post). It is published automatically at `scheduledAt` (ISO 8601 with a time zone offset); omit it to publish right away. Text must fit the channel's characterLimit.",
    input: socialPostSchema,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    run: async (args, auth) => scheduleSocialPost(args, actorOf(auth, "mcp")),
  }),
  tool({
    name: "list_channels",
    title: "List social channels",
    description: "List social channels with id, name, network, handle, status, canPost (connected and active) and characterLimit.",
    input: z.strictObject({}),
    annotations: READ,
    run: async () => ({ data: await listChannels() }),
  }),
  tool({
    name: "get_analytics_summary",
    title: "Get website analytics",
    description:
      "Website traffic for a date range (default the last 30 days), the same numbers as the Analytics dashboard: unique visitors, visits, page views, bounce rate (fraction), average visit length, change vs the previous period, visitors right now, top pages, referrers, channels, countries, goal conversions and a per-day (or per-hour) series.",
    input: analyticsSummarySchema,
    annotations: READ,
    run: async (args) => analyticsSummary(args),
  }),
  tool({
    name: "list_keywords",
    title: "List SEO keywords",
    description: "List saved and tracked SEO keywords (highest search volume first) with volume, difficulty (KD 0-100), CPC, intent, current and previous Google position and ranking URL.",
    input: keywordListSchema.extend(page()),
    annotations: READ,
    run: async ({ limit, offset, ...filter }) => {
      const { data, total } = await listKeywords(filter, { limit, offset });
      return paginated(data, total, { limit, offset });
    },
  }),
];

const BY_NAME = new Map(TOOLS.map((t) => [t.name, t]));

function inputSchema(schema: z.ZodType): Record<string, unknown> {
  const json = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" }) as Record<string, unknown>;
  delete json.$schema;
  return json;
}

let toolList: Array<Record<string, unknown>> | null = null;
export function listTools() {
  if (!toolList) {
    toolList = TOOLS.map((t) => ({
      name: t.name,
      title: t.title,
      description: t.description,
      inputSchema: inputSchema(t.input),
      annotations: { title: t.title, ...t.annotations },
    }));
  }
  return toolList;
}

type ToolResult = { content: Array<{ type: "text"; text: string }>; isError?: boolean };

const textResult = (value: unknown, isError = false): ToolResult => ({
  content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }],
  ...(isError ? { isError: true } : {}),
});

export async function callTool(name: string, args: unknown, auth: ApiPrincipal): Promise<ToolResult | null> {
  const t = BY_NAME.get(name);
  if (!t) return null;
  const parsed = t.input.safeParse(args ?? {});
  if (!parsed.success) {
    const { message, details } = describeIssues(parsed.error);
    return textResult({ error: { code: "validation_error", message, details } }, true);
  }
  try {
    return textResult(await t.run(parsed.data, auth));
  } catch (err) {
    if (err instanceof PlatformError) return textResult({ error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) } }, true);
    console.error(`[mcp] ${name}`, err);
    return textResult({ error: { code: "internal_error", message: "The tool failed on the server. Try again." } }, true);
  }
}

/* ------------------------------------------------------------------ */
/* JSON-RPC                                                            */
/* ------------------------------------------------------------------ */

type JsonRpcId = string | number | null;
type JsonRpcResponse = { jsonrpc: "2.0"; id: JsonRpcId; result?: unknown; error?: { code: number; message: string; data?: unknown } };

export const rpcError = (id: JsonRpcId, code: number, message: string, data?: unknown): JsonRpcResponse => ({
  jsonrpc: "2.0",
  id,
  error: { code, message, ...(data !== undefined ? { data } : {}) },
});

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const validId = (v: unknown): v is string | number => typeof v === "string" || (typeof v === "number" && Number.isFinite(v));

async function instructions(): Promise<string> {
  const s = await getSettings();
  return (
    `MRKT is the marketing workspace of ${s.workspaceName} (${s.siteDomain}): CRM contacts and deals, email campaigns, ` +
    `the website blog, analytics, SEO keywords and social scheduling. Use the list_* tools to find ids before acting. ` +
    `Writes are recorded on the activity timeline as coming from this API key. Website posts are created as drafts only.`
  );
}

/**
 * Handles one JSON-RPC message. Returns the response, or null for notifications and
 * client responses (which get no reply).
 */
export async function handleMessage(msg: unknown, auth: ApiPrincipal): Promise<JsonRpcResponse | null> {
  if (!isObject(msg) || msg.jsonrpc !== "2.0") {
    return rpcError(isObject(msg) && validId(msg.id) ? msg.id : null, -32600, "Invalid Request: expected a JSON-RPC 2.0 message.");
  }
  // A response from the client (we never send requests, so ignore it).
  if (!("method" in msg) && ("result" in msg || "error" in msg)) return null;
  if (typeof msg.method !== "string") return rpcError(validId(msg.id) ? msg.id : null, -32600, "Invalid Request: method must be a string.");
  const isNotification = !("id" in msg);
  if (!isNotification && !validId(msg.id)) return rpcError(null, -32600, "Invalid Request: id must be a string or number.");
  const id = isNotification ? null : (msg.id as string | number);
  const params = isObject(msg.params) ? msg.params : {};

  if (isNotification) return null; // notifications/initialized, notifications/cancelled, …

  switch (msg.method) {
    case "initialize": {
      const requested = typeof params.protocolVersion === "string" ? params.protocolVersion : MCP_PROTOCOL_VERSION;
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: SUPPORTED_PROTOCOL_VERSIONS.includes(requested) ? requested : MCP_PROTOCOL_VERSION,
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER_INFO,
          instructions: await instructions(),
        },
      };
    }
    case "ping":
      return { jsonrpc: "2.0", id, result: {} };
    case "tools/list":
      return { jsonrpc: "2.0", id, result: { tools: listTools() } };
    case "tools/call": {
      if (typeof params.name !== "string") return rpcError(id, -32602, "Invalid params: `name` is required.");
      if (params.arguments !== undefined && !isObject(params.arguments)) return rpcError(id, -32602, "Invalid params: `arguments` must be an object.");
      const result = await callTool(params.name, params.arguments ?? {}, auth);
      if (!result) return rpcError(id, -32602, `Unknown tool: ${params.name}`);
      return { jsonrpc: "2.0", id, result };
    }
    case "resources/list":
      return { jsonrpc: "2.0", id, result: { resources: [] } };
    case "prompts/list":
      return { jsonrpc: "2.0", id, result: { prompts: [] } };
    default:
      return rpcError(id, -32601, `Method not found: ${msg.method}`);
  }
}
