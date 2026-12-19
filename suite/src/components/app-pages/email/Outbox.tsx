"use client";

import { EnvelopeSimple, Info, PencilSimpleLine, Trash, Tray } from "@phosphor-icons/react";
import Link from "next/link";
import { useState, useTransition, type CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { dateTimeLabel } from "@/lib/datetime";
import { formatNumber } from "@/lib/format";
import { useWorkspace } from "@/components/app/AppShell";
import { EmptyState, PageHead, Panel, PanelHead } from "@/components/app/Panel";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { TimeAgo } from "@/components/ui/TimeAgo";
import { clearOutboxAction } from "@/app/app/email/actions";
import { ConfirmDialog } from "./Dialog";
import type { OutboxData } from "./types";

/**
 * Outbox (Email): the dev mailbox. Lists stored messages with a sandboxed preview of the selected one.
 * Links in the preview go through click tracking, so clicking them records a click like a real inbox.
 */
export function Outbox({ data }: { data: OutboxData }) {
  const { workspace } = useWorkspace();
  const { toast } = useToast();
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const sel = data.selected;

  const clear = () =>
    start(async () => {
      const res = await clearOutboxAction();
      setConfirm(false);
      toast("error" in res ? res.error : "Outbox cleared");
    });

  return (
    <>
      <PageHead
        module="email"
        title="Outbox"
        count={formatNumber(data.total)}
        description="Emails MRKT sent that didn't go out over SMTP."
        actions={
          <Button variant="raised" size="app" onClick={() => setConfirm(true)} disabled={data.total === 0 || pending}>
            <Trash />
            Clear outbox
          </Button>
        }
      />

      <div className="mb-4 flex animate-enter items-start gap-3 rounded-[14px] bg-white px-5 py-3.5 text-[13px] shadow-[var(--sh-o-panel)]">
        <Info size={18} className="mt-px shrink-0 text-[var(--o-accent)]" />
        {data.mode === "outbox" ? (
          <p className="text-[var(--o-ink-2)]">
            <span className="font-medium text-[var(--o-ink)]">SMTP isn’t set up, so emails land here instead of inboxes.</span> Set{" "}
            <code className="rounded bg-[var(--o-fill)] px-1 font-mono text-[12px]">SMTP_URL</code> on the server to deliver real email. Links in a preview are tracked, so clicking
            one records a click.
          </p>
        ) : (
          <p className="text-[var(--o-ink-2)]">
            <span className="font-medium text-[var(--o-ink)]">SMTP is set up.</span> Only demo addresses on reserved domains (.example, .test) land here; everything else is delivered.
          </p>
        )}
      </div>

      {data.items.length === 0 ? (
        <Panel>
          <EmptyState
            icon={<Tray />}
            title="The outbox is empty"
            action={
              <Button variant="ink" size="app" href="/app/email/compose">
                <PencilSimpleLine />
                Write a campaign
              </Button>
            }
          >
            Campaigns, automation emails and test sends show up here while SMTP isn’t set up.
          </EmptyState>
        </Panel>
      ) : (
        <div className="grid animate-enter gap-4 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]" style={{ "--stagger": 1 } as CSSProperties}>
          <Panel className="overflow-hidden lg:sticky lg:top-4 lg:max-h-[calc(100dvh-120px)] lg:self-start lg:overflow-y-auto">
            <PanelHead title="Messages" count={data.total > data.items.length ? `${formatNumber(data.items.length)} of ${formatNumber(data.total)}` : formatNumber(data.total)} />
            <ul>
              {data.items.map((m) => {
                const on = sel?.id === m.id;
                return (
                  <li key={m.id} className="shadow-[inset_0_-1px_0_var(--o-line)] last:shadow-none">
                    <Link
                      href={`/app/email/outbox?m=${m.id}`}
                      replace
                      scroll={false}
                      aria-current={on ? "true" : undefined}
                      className={cn("block px-5 py-3 transition-colors", on ? "bg-[var(--o-sel)]" : "hover:bg-[var(--o-hover)]")}
                    >
                      <span className="flex items-baseline gap-3">
                        <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[var(--o-ink)]">{m.to}</span>
                        <TimeAgo date={m.createdAt} className="shrink-0 text-xs text-[var(--o-ink-3)] tabular-nums" />
                      </span>
                      <span className="mt-0.5 block truncate text-[13px] text-[var(--o-ink-2)]">{m.subject}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Panel>

          {sel ? (
            <Panel className="flex min-h-[640px] flex-col overflow-hidden">
              <div className="border-b border-[var(--o-line)] px-5 py-4">
                <h2 className="text-[15px] font-semibold text-[var(--o-ink)]">{sel.subject}</h2>
                <dl className="mt-2 grid grid-cols-[48px_1fr] gap-y-1 text-xs">
                  <dt className="text-[var(--o-ink-3)]">From</dt>
                  <dd className="truncate text-[var(--o-ink-2)]">{sel.from}</dd>
                  <dt className="text-[var(--o-ink-3)]">To</dt>
                  <dd className="truncate text-[var(--o-ink-2)]">{sel.to}</dd>
                  <dt className="text-[var(--o-ink-3)]">Sent</dt>
                  <dd className="text-[var(--o-ink-2)] tabular-nums" suppressHydrationWarning>
                    {dateTimeLabel(sel.createdAt, workspace.timezone)}
                  </dd>
                </dl>
              </div>
              <iframe
                key={sel.id}
                title={`Email to ${sel.to}`}
                srcDoc={sel.html}
                sandbox="allow-popups allow-popups-to-escape-sandbox"
                className="min-h-[560px] w-full flex-1 bg-[#f2f5f8]"
              />
            </Panel>
          ) : (
            <Panel>
              <EmptyState icon={<EnvelopeSimple />} title="Pick a message to preview it" />
            </Panel>
          )}
        </div>
      )}

      {confirm && (
        <ConfirmDialog title="Clear the outbox?" confirmLabel="Clear outbox" danger pending={pending} onConfirm={clear} onClose={() => setConfirm(false)}>
          All {formatNumber(data.total)} stored {data.total === 1 ? "message is" : "messages are"} deleted. Campaign stats and timelines stay as they are.
        </ConfirmDialog>
      )}
    </>
  );
}
