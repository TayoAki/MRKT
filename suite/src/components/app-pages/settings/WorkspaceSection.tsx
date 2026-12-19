"use client";

import { useMemo, useState, useTransition } from "react";
import { saveWorkspace } from "@/app/app/settings/actions";
import { Panel, PanelHead } from "@/components/app/Panel";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { dateTimeLabel } from "@/lib/datetime";
import { FIELD, Field, PanelFoot, TEXTAREA } from "./ui";

export type WorkspaceValues = {
  workspaceName: string;
  siteDomain: string;
  timezone: string;
  newsletterName: string;
  fromName: string;
  fromEmail: string;
  postalAddress: string;
};

/** Workspace identity, time zone and sender defaults (saved with setSettings). */
export function WorkspaceSection({
  initial,
  timeZones,
  now,
  canManage,
}: {
  initial: WorkspaceValues;
  timeZones: string[];
  now: Date;
  canManage: boolean;
}) {
  const { toast } = useToast();
  const [saved, setSaved] = useState(initial);
  const [form, setForm] = useState(initial);
  const [pending, startTransition] = useTransition();
  const set = <K extends keyof WorkspaceValues>(k: K, v: WorkspaceValues[K]) => setForm((f) => ({ ...f, [k]: v }));
  const dirty = (Object.keys(form) as Array<keyof WorkspaceValues>).some((k) => form[k] !== saved[k]);

  // Group zones by region for a shorter scan ("Europe/Berlin" → Europe).
  const groups = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const tz of timeZones) {
      const region = tz.includes("/") ? tz.split("/")[0] : "Other";
      map.set(region, [...(map.get(region) ?? []), tz]);
    }
    return [...map.entries()];
  }, [timeZones]);

  const save = () =>
    startTransition(async () => {
      const res = await saveWorkspace(form);
      if ("error" in res) {
        toast(res.error);
        return;
      }
      setSaved(form);
      toast("Workspace settings saved");
    });

  return (
    <Panel>
      <PanelHead title="Workspace" />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (canManage && dirty && !pending) save();
        }}
      >
        <fieldset disabled={!canManage || pending} className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Workspace name">
            <input className={FIELD} value={form.workspaceName} onChange={(e) => set("workspaceName", e.target.value)} maxLength={80} required />
          </Field>
          <Field label="Site domain" hint="Your public website. Used by SEO audits and links in emails.">
            <input className={FIELD} value={form.siteDomain} onChange={(e) => set("siteDomain", e.target.value)} placeholder="example.com" spellCheck={false} />
          </Field>
          <Field label="Time zone" hint={`Every date in MRKT uses it. Now: ${dateTimeLabel(now, form.timezone)}`}>
            <select className={FIELD} value={form.timezone} onChange={(e) => set("timezone", e.target.value)}>
              {groups.map(([region, zones]) => (
                <optgroup key={region} label={region}>
                  {zones.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz.replace(/_/g, " ")}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>
          <Field label="Newsletter name" hint="Shown on your blog's subscribe form and in email footers.">
            <input className={FIELD} value={form.newsletterName} onChange={(e) => set("newsletterName", e.target.value)} maxLength={80} />
          </Field>
          <Field label="From name">
            <input className={FIELD} value={form.fromName} onChange={(e) => set("fromName", e.target.value)} maxLength={80} required />
          </Field>
          <Field label="From email" hint="Campaigns and automations are sent from this address.">
            <input className={FIELD} type="email" value={form.fromEmail} onChange={(e) => set("fromEmail", e.target.value)} required spellCheck={false} />
          </Field>
          <Field label="Postal address" hint="Added to every email footer, as anti-spam laws require." className="sm:col-span-2">
            <textarea className={TEXTAREA} rows={2} value={form.postalAddress} onChange={(e) => set("postalAddress", e.target.value)} maxLength={300} />
          </Field>
        </fieldset>
        <PanelFoot note={canManage ? (dirty ? "You have unsaved changes." : undefined) : "Only owners and admins can change workspace settings."}>
          {canManage && dirty && (
            <Button variant="quiet" size="app" onClick={() => setForm(saved)} disabled={pending}>
              Discard
            </Button>
          )}
          <Button type="submit" variant="ink" size="app" disabled={!canManage || !dirty || pending}>
            {pending ? "Saving…" : "Save changes"}
          </Button>
        </PanelFoot>
      </form>
    </Panel>
  );
}
