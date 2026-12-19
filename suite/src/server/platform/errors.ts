import "server-only";

/**
 * Errors thrown by platform data functions. The REST API turns them into
 * `{ error: { code, message } }` responses; the MCP server turns them into `isError` tool results.
 */
export class PlatformError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = "PlatformError";
  }
}

export const notFound = (what: string) => new PlatformError(404, "not_found", `${what} not found.`);
export const invalid = (message: string, details?: unknown) => new PlatformError(422, "validation_error", message, details);
export const conflict = (message: string, details?: unknown) => new PlatformError(409, "conflict", message, details);
