"use client";

import { CheckCircle, FileCsv, WarningCircle } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { formatNumber } from "@/lib/format";
import { finishImportAction, importChunkAction } from "@/app/app/crm/actions";
import { parseCsv } from "./csv-parse";
import { Dialog, FIELD, FormError } from "./Dialog";

type Target =
  | "ignore"
  | "firstName"
  | "lastName"
  | "fullName"
  | "email"
  | "company"
  | "jobTitle"
  | "stage"
  | "value"
  | "score"
  | "owner"
  | "city"
  | "country"
  | "tags"
  | "subscribed";

const TARGETS: Array<{ value: Target; label: string }> = [
  { value: "ignore", label: "Don't import" },
  { value: "email", label: "Email" },
  { value: "firstName", label: "First name" },
  { value: "lastName", label: "Last name" },
  { value: "fullName", label: "Full name" },
  { value: "company", label: "Company" },
  { value: "jobTitle", label: "Job title" },
  { value: "stage", label: "Stage" },
  { value: "value", label: "Lifetime value" },
  { value: "score", label: "Score (0–5)" },
  { value: "owner", label: "Owner" },
  { value: "city", label: "City" },
  { value: "country", label: "Country" },
  { value: "tags", label: "Tags" },
  { value: "subscribed", label: "Subscribed (yes/no)" },
];

const GUESSES: Array<[RegExp, Target]> = [
  [/^(e-?mail|email ?address|e-?mail ?address|mail)$/, "email"],
  [/^(first ?name|given ?name|first|forename)$/, "firstName"],
  [/^(last ?name|surname|family ?name|last)$/, "lastName"],
  [/^(name|full ?name|contact|contact ?name|person)$/, "fullName"],
  [/^(company|company ?name|organi[sz]ation|account|employer)$/, "company"],
  [/^(job ?title|title|position|role|job)$/, "jobTitle"],
  [/^(stage|lifecycle ?stage|status|lifecycle)$/, "stage"],
  [/^(lifetime ?value|value|ltv|revenue)$/, "value"],
  [/^(score|rating|lead ?score)$/, "score"],
  [/^(owner|contact ?owner|account ?owner)$/, "owner"],
  [/^(city|town)$/, "city"],
  [/^(country|country ?code)$/, "country"],
  [/^(tags?|labels?|lists?|segments?)$/, "tags"],
  [/^(subscribed|newsletter|opt[ -]?in|consent|email ?opt[ -]?in|marketing ?consent)$/, "subscribed"],
];

function guess(headers: string[]): Target[] {
  const used = new Set<Target>();
  return headers.map((h) => {
    const key = h.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
    const hit = GUESSES.find(([re, t]) => re.test(key) && !used.has(t))?.[1];
    if (!hit) return "ignore";
    used.add(hit);
    return hit;
  });
}

type Phase = { kind: "map" } | { kind: "running"; done: number } | { kind: "done"; created: number; updated: number; skipped: number; reasons: string[] };

const CHUNK = 500;

/** CSV import: column mapping, then upsert by email in chunks, then a report. */
export function ImportDialog({ file, onClose }: { file: { name: string; text: string }; onClose: () => void }) {
  const { toast } = useToast();
  const table = useMemo(() => parseCsv(file.text), [file.text]);
  const headers = table[0] ?? [];
  const body = table.slice(1);
  const [map, setMap] = useState<Target[]>(() => guess(headers));
  const [phase, setPhase] = useState<Phase>({ kind: "map" });
  const [error, setError] = useState<string | null>(null);
  const hasEmail = map.includes("email");

  const setTarget = (i: number, t: Target) =>
    setMap((m) => m.map((x, k) => (k === i ? t : t !== "ignore" && x === t ? "ignore" : x)));

  const run = async () => {
    setError(null);
    const rows = body.map((r) => {
      const o: Record<string, string> = {};
      map.forEach((t, k) => {
        if (t !== "ignore") o[t] = (r[k] ?? "").slice(0, 2000);
      });
      return o;
    });
    const totals = { created: 0, updated: 0, skipped: 0, reasons: [] as string[] };
    setPhase({ kind: "running", done: 0 });
    for (let i = 0; i < rows.length; i += CHUNK) {
      const res = await importChunkAction(rows.slice(i, i + CHUNK));
      if ("error" in res) {
        setError(`${res.error} ${i ? `The first ${formatNumber(i)} rows were imported.` : ""}`.trim());
        break;
      }
      totals.created += res.result.created;
      totals.updated += res.result.updated;
      totals.skipped += res.result.skipped;
      totals.reasons.push(...res.result.skippedReasons.map((r) => (i ? r.replace(/^Row (\d+)/, (_, n) => `Row ${Number(n) + i}`) : r)));
      setPhase({ kind: "running", done: Math.min(rows.length, i + CHUNK) });
    }
    await finishImportAction({ created: totals.created, updated: totals.updated, file: file.name.slice(0, 200) });
    setPhase({ kind: "done", created: totals.created, updated: totals.updated, skipped: totals.skipped, reasons: totals.reasons.slice(0, 6) });
    toast(`Imported ${formatNumber(totals.created + totals.updated)} people`);
  };

  const running = phase.kind === "running";

  if (!headers.length || !body.length) {
    return (
      <Dialog label="Import people" title="Import people" onClose={onClose}>
        <p className="mt-3 text-[13px] text-[var(--o-ink-2)]">
          <b className="font-medium text-[var(--o-ink)]">{file.name}</b> has no rows to import. Use a CSV file with a header row and one person per line.
        </p>
        <div className="mt-5 flex justify-end">
          <Button variant="raised" size="app" onClick={onClose}>
            Close
          </Button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      label="Import people"
      title="Import people"
      description={
        <span className="inline-flex items-center gap-1.5">
          <FileCsv size={16} className="text-[var(--o-ink-3)]" />
          {file.name} · {formatNumber(body.length)} {body.length === 1 ? "row" : "rows"}
        </span>
      }
      onClose={onClose}
      width={560}
      busy={running}
    >
      {phase.kind === "done" ? (
        <div className="mt-5">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--o-ink)]">
            <CheckCircle size={20} weight="fill" className="text-[#23794a]" />
            Import finished
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-[10px] bg-[var(--o-line)] shadow-[inset_0_0_0_1px_var(--o-line)]">
            {[
              ["Created", phase.created],
              ["Updated", phase.updated],
              ["Skipped", phase.skipped],
            ].map(([label, v]) => (
              <div key={label} className="bg-white px-4 py-3">
                <dt className="text-xs text-[var(--o-ink-3)]">{label}</dt>
                <dd className="text-lg font-semibold tracking-tight text-[var(--o-ink)] tabular-nums">{formatNumber(v as number)}</dd>
              </div>
            ))}
          </dl>
          {phase.reasons.length > 0 && (
            <ul className="mt-3 space-y-1 text-xs text-[var(--o-ink-3)]">
              {phase.reasons.map((r, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <WarningCircle size={14} className="mt-px shrink-0 text-[#a65706]" />
                  {r}
                </li>
              ))}
            </ul>
          )}
          <FormError>{error}</FormError>
          <div className="mt-5 flex justify-end">
            <Button variant="ink" size="app" onClick={onClose} autoFocus>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <>
          <p className="mt-4 text-[13px] text-[var(--o-ink-2)]">Match each column to a field. People are matched by email: existing people are updated, new emails are added.</p>
          <div className="mt-3 overflow-hidden rounded-[10px] bg-white shadow-[inset_0_0_0_1px_var(--o-line-2)]">
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_180px] items-center gap-3 px-3 py-2 text-xs font-medium text-[var(--o-ink-3)] shadow-[inset_0_-1px_0_var(--o-line)]">
              <span>Column</span>
              <span>Example</span>
              <span>Imports as</span>
            </div>
            <div className="max-h-[300px] overflow-y-auto">
              {headers.map((h, i) => (
                <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_180px] items-center gap-3 px-3 py-1.5 shadow-[inset_0_-1px_0_var(--o-line)] last:shadow-none">
                  <span className="truncate font-medium text-[var(--o-ink)]" title={h}>
                    {h || `Column ${i + 1}`}
                  </span>
                  <span className="truncate text-[var(--o-ink-3)]" title={body[0]?.[i]}>
                    {body.find((r) => r[i]?.trim())?.[i] ?? "—"}
                  </span>
                  <select value={map[i]} onChange={(e) => setTarget(i, e.target.value as Target)} disabled={running} className={FIELD} aria-label={`Field for ${h}`}>
                    {TARGETS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>
          {!hasEmail && <p className="mt-3 text-[13px] text-[#a65706]">Pick the column that holds email addresses. MRKT uses it to match people.</p>}
          <FormError>{error}</FormError>
          {running && (
            <div className="mt-4">
              <div className="h-1.5 overflow-hidden rounded-full bg-[var(--o-track)]">
                <div className="h-full rounded-full bg-[var(--o-accent)] transition-[width] duration-300" style={{ width: `${(phase.done / body.length) * 100}%` }} />
              </div>
              <p className="mt-1.5 text-xs text-[var(--o-ink-3)] tabular-nums">
                Imported {formatNumber(phase.done)} of {formatNumber(body.length)} rows…
              </p>
            </div>
          )}
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="raised" size="app" onClick={onClose} disabled={running}>
              Cancel
            </Button>
            <Button variant="ink" size="app" onClick={() => void run()} disabled={!hasEmail || running}>
              {running ? "Importing…" : `Import ${formatNumber(body.length)} ${body.length === 1 ? "row" : "rows"}`}
            </Button>
          </div>
        </>
      )}
    </Dialog>
  );
}
