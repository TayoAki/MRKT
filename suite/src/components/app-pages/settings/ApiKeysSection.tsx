"use client";

import { Key, Plus, Warning } from "@phosphor-icons/react";
import { useState, useTransition } from "react";
import { createApiKey, revokeApiKey } from "@/app/app/settings/actions";
import { EmptyState, Panel, PanelHead } from "@/components/app/Panel";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { TimeAgo } from "@/components/ui/TimeAgo";
import { ConfirmDialog, CopyField, Dialog, FIELD, Field, Lede } from "./ui";

export type ApiKeyRow = { id: string; name: string; prefix: string; createdLabel: string; createdBy: string | null; lastUsedAt: Date | null };

function CreateKeyDialog({ onClose }: { onClose: () => void }) {
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [created, setCreated] = useState<{ key: string; name: string } | null>(null);
  const [pending, startTransition] = useTransition();

  if (created) {
    return (
      <Dialog title="Copy your new API key" onClose={onClose} width={520}>
        <div className="mt-3 grid gap-4">
          <p className="flex gap-2 rounded-[9px] bg-[rgba(166,87,6,.09)] px-3 py-2 text-[13px] text-[var(--o-warn)]">
            <Warning size={16} weight="fill" className="mt-0.5 shrink-0" />
            This is the only time the full key is shown. Store it somewhere safe; if you lose it, revoke it and create a new one.
          </p>
          <Field label={created.name}>
            <CopyField value={created.key} multiline />
          </Field>
          <div className="flex justify-end">
            <Button variant="ink" size="app" onClick={onClose} data-autofocus>
              Done
            </Button>
          </div>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog title="Create an API key" onClose={onClose} busy={pending}>
      <form
        className="mt-5 grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          startTransition(async () => {
            const res = await createApiKey({ name });
            if ("error" in res) return toast(res.error);
            setCreated({ key: res.key, name: name.trim() });
          });
        }}
      >
        <Field label="Name" hint="Where the key is used, so you know what breaks if you revoke it.">
          <input className={FIELD} value={name} onChange={(e) => setName(e.target.value)} placeholder="Zapier, Claude Desktop, website signup form…" maxLength={60} required />
        </Field>
        <div className="mt-3 flex justify-end gap-2">
          <Button variant="raised" size="app" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" variant="ink" size="app" disabled={pending || !name.trim()}>
            {pending ? "Creating…" : "Create key"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** API keys for the REST API and the MCP server. The full key is shown once. */
export function ApiKeysSection({ keys, canManage, baseUrl }: { keys: ApiKeyRow[]; canManage: boolean; baseUrl: string }) {
  const { toast } = useToast();
  const [creating, setCreating] = useState(false);
  const [revoking, setRevoking] = useState<ApiKeyRow | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <Panel>
      <PanelHead title="API keys" count={keys.length}>
        {canManage && (
          <Button variant="raised" size="app" onClick={() => setCreating(true)}>
            <Plus />
            Create key
          </Button>
        )}
      </PanelHead>
      <div className="grid gap-3 p-5 shadow-[inset_0_-1px_0_var(--o-line)]">
        <Lede>
          Keys give full access to this workspace through the REST API and the MCP server for AI agents. Send them as{" "}
          <code className="font-mono text-[12px]">Authorization: Bearer mrkt_…</code>.
        </Lede>
        <dl className="grid gap-x-4 gap-y-1.5 text-[13px] sm:grid-cols-[110px_minmax(0,1fr)]">
          <dt className="text-[var(--o-ink-3)]">REST API</dt>
          <dd>
            <code className="font-mono text-[12px] break-all text-[var(--o-ink)]">{baseUrl}/api/v1</code>
          </dd>
          <dt className="text-[var(--o-ink-3)]">MCP server</dt>
          <dd>
            <code className="font-mono text-[12px] break-all text-[var(--o-ink)]">{baseUrl}/api/mcp</code>
            <span className="text-[var(--o-ink-3)]"> · Streamable HTTP</span>
          </dd>
        </dl>
      </div>
      {keys.length === 0 ? (
        <EmptyState
          icon={<Key />}
          title="No API keys"
          action={
            canManage ? (
              <Button variant="ink" size="app" onClick={() => setCreating(true)}>
                <Plus />
                Create key
              </Button>
            ) : undefined
          }
        >
          Create a key to connect Zapier, your website&apos;s signup form or an AI agent.
        </EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead>
              <tr className="h-10 text-xs text-[var(--o-ink-3)] shadow-[inset_0_-1px_0_var(--o-line)]">
                <th className="pl-5 font-medium">Name</th>
                <th className="w-[140px] font-medium">Key</th>
                <th className="w-[180px] font-medium">Created</th>
                <th className="w-[130px] font-medium">Last used</th>
                <th className="w-[100px] pr-5" aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {keys.map((k) => (
                <tr key={k.id} className="h-12 shadow-[inset_0_-1px_0_var(--o-line)] last:shadow-none hover:bg-[var(--o-hover)]">
                  <td className="pl-5 font-medium text-[var(--o-ink)]">{k.name}</td>
                  <td>
                    <code className="font-mono text-[12px] text-[var(--o-ink-2)]">{k.prefix}…</code>
                  </td>
                  <td className="text-[var(--o-ink-2)]">
                    {k.createdLabel}
                    {k.createdBy && <span className="text-[var(--o-ink-3)]"> · {k.createdBy}</span>}
                  </td>
                  <td className="text-[var(--o-ink-2)]">{k.lastUsedAt ? <TimeAgo date={k.lastUsedAt} /> : <span className="text-[var(--o-ink-3)]">Never</span>}</td>
                  <td className="pr-5 text-right">
                    {canManage && (
                      <Button variant="quiet" size="xs" className="text-[var(--o-bad)]! hover:text-[var(--o-bad)]!" onClick={() => setRevoking(k)}>
                        Revoke
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {creating && <CreateKeyDialog onClose={() => setCreating(false)} />}
      {revoking && (
        <ConfirmDialog
          title={`Revoke “${revoking.name}”?`}
          confirmLabel="Revoke key"
          busy={pending}
          onClose={() => setRevoking(null)}
          onConfirm={() =>
            startTransition(async () => {
              const res = await revokeApiKey({ id: revoking.id });
              if ("error" in res) return toast(res.error);
              toast(`Revoked ${revoking.name}`);
              setRevoking(null);
            })
          }
        >
          Anything using <code className="font-mono text-[12px]">{revoking.prefix}…</code> stops working immediately. This can&apos;t be undone.
        </ConfirmDialog>
      )}
    </Panel>
  );
}
