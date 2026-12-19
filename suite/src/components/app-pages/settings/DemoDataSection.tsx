"use client";

import { Database } from "@phosphor-icons/react";
import { useState, useTransition } from "react";
import { removeDemoData } from "@/app/app/settings/actions";
import { Panel, PanelHead } from "@/components/app/Panel";
import { useToast } from "@/components/app/Toast";
import { formatNumber } from "@/lib/format";
import { ConfirmDialog, DangerButton, Lede, PanelFoot } from "./ui";

export type DemoCounts = { people: number; campaigns: number; posts: number; socialPosts: number };

/** Shown while the seeded Northwind Studio demo content is still in the workspace. */
export function DemoDataSection({ counts, canManage }: { counts: DemoCounts; canManage: boolean }) {
  const { toast } = useToast();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <Panel>
      <PanelHead title="Demo data">
        <span className="inline-flex items-center gap-1.5 text-xs text-[var(--o-ink-3)]">
          <Database size={14} />
          Sample workspace
        </span>
      </PanelHead>
      <div className="p-5">
        <Lede>
          This workspace came with sample content so you can explore every module: {formatNumber(counts.people)} contacts, {formatNumber(counts.campaigns)} campaigns,{" "}
          {formatNumber(counts.posts)} website posts, {formatNumber(counts.socialPosts)} social posts, plus deals, analytics, keywords and an audit. Demo
          contacts use <code className="font-mono text-[12px]">.example</code> addresses, so no email ever reaches a real person.
        </Lede>
        <Lede className="mt-2">
          When you&apos;re ready to start for real, remove it. Your team, settings and API keys stay; everything else is deleted.
        </Lede>
      </div>
      <PanelFoot note={canManage ? undefined : "Only owners and admins can remove the demo data."}>
        <DangerButton onClick={() => setConfirming(true)} disabled={!canManage}>
          Remove demo data
        </DangerButton>
      </PanelFoot>
      {confirming && (
        <ConfirmDialog
          title="Remove all demo data?"
          confirmLabel="Remove demo data"
          busy={pending}
          onClose={() => setConfirming(false)}
          onConfirm={() =>
            startTransition(async () => {
              const res = await removeDemoData();
              if ("error" in res) {
                toast(res.error);
                return;
              }
              setConfirming(false);
              toast("Demo data removed. Your workspace is empty and ready.");
            })
          }
        >
          This permanently deletes every contact, company, deal, campaign, automation, post, social post, analytics event, keyword and audit in this workspace,
          including anything you added. Your team, settings and API keys are kept. This can&apos;t be undone.
        </ConfirmDialog>
      )}
    </Panel>
  );
}
