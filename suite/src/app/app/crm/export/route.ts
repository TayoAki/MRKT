import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/server/auth";
import { exportPeople } from "@/server/crm/queries";
import { getSettings } from "@/server/settings";
import { STAGES, parseListParams } from "@/components/app-pages/crm/model";
import { dayKey } from "@/lib/datetime";

/**
 * CSV export of the people table. GET /app/crm/export?<view params> exports the current view
 * (every page, same filters and sort as the table). POST with a form field `ids` (comma
 * separated) exports just those people, for large selections. Signed-in users only.
 */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  return exportCsv(parseListParams(sp), parseIds(sp.get("ids")));
}

export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  const ids = parseIds(typeof form?.get("ids") === "string" ? (form!.get("ids") as string) : null);
  if (!ids.length) return new Response("No people selected.", { status: 400 });
  return exportCsv(parseListParams(request.nextUrl.searchParams), ids);
}

function parseIds(raw: string | null): string[] {
  return (raw ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^[\w-]{1,64}$/.test(s))
    .slice(0, 5000);
}

async function exportCsv(params: ReturnType<typeof parseListParams>, ids: string[]): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in to export people.", { status: 401 });
  const rows = await exportPeople(params, ids.length ? ids : undefined);
  const { timezone } = await getSettings();

  const head = ["First name", "Last name", "Email", "Company", "Job title", "Stage", "Lifetime value", "Score", "Owner", "City", "Country", "Tags", "Subscribed", "Last touch", "Last touch at", "Added"];
  const lines = [head, ...rows.map((p) => [
    p.firstName,
    p.lastName,
    p.email,
    p.company?.name ?? "",
    p.jobTitle,
    STAGES[p.stage].label,
    String(p.value),
    String(p.score),
    p.owner,
    p.city,
    p.country,
    p.tags.join("; "),
    p.subscribed ? "yes" : "no",
    p.lastTouch?.label ?? "",
    p.lastTouch ? p.lastTouch.at.toISOString() : "",
    dayKey(p.createdAt, timezone),
  ])];
  const csv = "\uFEFF" + lines.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
  const name = ids.length ? `people-selected-${rows.length}` : `people-${params.view}`;
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}-${dayKey(new Date(), timezone)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

/** RFC 4180 quoting, plus a guard against spreadsheet formula injection. */
function csvCell(value: string): string {
  let v = value ?? "";
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}
