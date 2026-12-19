"use client";

import { MagnifyingGlass, Sparkle } from "@phosphor-icons/react";
import { useState, useTransition } from "react";
import { clearDataForSeo, saveDataForSeo, testDataForSeo } from "@/app/app/settings/actions";
import { Panel, PanelHead } from "@/components/app/Panel";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { FIELD, Field, StatusLine } from "./ui";

type DataForSeo = { source: "env" | "settings" | "none"; login: string; hasSavedPassword: boolean; savedLogin: string };

function RowIcon({ children, color }: { children: React.ReactNode; color: string }) {
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-[9px] text-white [&_svg]:size-4" style={{ background: color }}>
      {children}
    </span>
  );
}

/** Third-party services: DataForSEO (keyword + rank data) and Claude (AI writing help). */
export function IntegrationsSection({ dataforseo, ai, canManage }: { dataforseo: DataForSeo; ai: { enabled: boolean; model: string }; canManage: boolean }) {
  const { toast } = useToast();
  const [login, setLogin] = useState(dataforseo.savedLogin);
  const [password, setPassword] = useState("");
  const [replacing, setReplacing] = useState(!dataforseo.hasSavedPassword);
  const [pending, startTransition] = useTransition();
  const [testing, startTest] = useTransition();

  const status =
    dataforseo.source === "env" ? (
      <StatusLine tone="good">Connected · environment</StatusLine>
    ) : dataforseo.source === "settings" ? (
      <StatusLine tone="good">Connected · saved here</StatusLine>
    ) : (
      <StatusLine tone="neutral">Not connected</StatusLine>
    );

  const save = () =>
    startTransition(async () => {
      const res = await saveDataForSeo({ login, password: replacing ? password : undefined });
      if ("error" in res) return toast(res.error);
      setPassword("");
      setReplacing(false);
      toast("DataForSEO credentials saved");
    });

  const remove = () =>
    startTransition(async () => {
      const res = await clearDataForSeo();
      if ("error" in res) return toast(res.error);
      setLogin("");
      setPassword("");
      setReplacing(true);
      toast("Saved DataForSEO credentials removed");
    });

  const test = () =>
    startTest(async () => {
      const res = await testDataForSeo();
      if ("error" in res) return toast(res.error);
      toast(res.balance !== null ? `Connected as ${res.login} · balance $${res.balance.toFixed(2)}` : `Connected as ${res.login}`);
    });

  const canSave = canManage && login.trim().length > 0 && (!replacing || password.length > 0) && (login.trim() !== dataforseo.savedLogin || replacing);

  return (
    <Panel>
      <PanelHead title="Integrations" />
      <div className="p-5 shadow-[inset_0_-1px_0_var(--o-line)]">
        <div className="flex flex-wrap items-start gap-3">
          <RowIcon color="#f76a15">
            <MagnifyingGlass weight="bold" />
          </RowIcon>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-semibold text-[var(--o-ink)]">DataForSEO</div>
            <p className="mt-0.5 max-w-[560px] text-[13px] text-[var(--o-ink-2)]">
              Keyword ideas, search volumes and rank tracking in SEO. Pay-as-you-go; use the API login and password from your DataForSEO dashboard.
            </p>
          </div>
          {status}
        </div>

        {dataforseo.source === "env" && (
          <p className="mt-4 rounded-[9px] bg-[var(--o-fill)] px-3 py-2 text-xs text-[var(--o-ink-2)] shadow-[inset_0_0_0_1px_var(--o-line)]">
            Using <code className="font-mono">DATAFORSEO_LOGIN</code> (<span className="font-medium">{dataforseo.login}</span>) and{" "}
            <code className="font-mono">DATAFORSEO_PASSWORD</code> from the server environment. They take precedence over credentials saved below.
          </p>
        )}

        <form
          className="mt-4 grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSave && !pending) save();
          }}
        >
          <Field label="API login">
            <input className={FIELD} value={login} onChange={(e) => setLogin(e.target.value)} placeholder="you@company.com" autoComplete="off" spellCheck={false} disabled={!canManage || pending} />
          </Field>
          <Field label="API password">
            {replacing ? (
              <input
                className={FIELD}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={dataforseo.hasSavedPassword ? "New password" : "API password"}
                autoComplete="new-password"
                disabled={!canManage || pending}
              />
            ) : (
              <div className="flex h-8 items-center gap-2 rounded-[9px] bg-[var(--o-fill)] pr-1 pl-2.5 shadow-[inset_0_0_0_1px_var(--o-line-2)]">
                <StatusLine tone="good">Saved</StatusLine>
                <span className="font-mono text-[12px] tracking-widest text-[var(--o-ink-3)]">••••••••</span>
                {canManage && (
                  <Button variant="quiet" size="xs" className="ml-auto" onClick={() => setReplacing(true)}>
                    Replace
                  </Button>
                )}
              </div>
            )}
          </Field>
          <div className="flex flex-wrap items-center justify-end gap-2 sm:col-span-2">
            {canManage && (dataforseo.savedLogin || dataforseo.hasSavedPassword) && (
              <Button variant="quiet" size="app" className="mr-auto text-[var(--o-bad)]! hover:text-[var(--o-bad)]!" onClick={remove} disabled={pending}>
                Remove saved credentials
              </Button>
            )}
            {replacing && dataforseo.hasSavedPassword && (
              <Button
                variant="quiet"
                size="app"
                onClick={() => {
                  setReplacing(false);
                  setPassword("");
                }}
              >
                Keep saved password
              </Button>
            )}
            <Button variant="raised" size="app" onClick={test} disabled={testing || dataforseo.source === "none"}>
              {testing ? "Checking…" : "Test connection"}
            </Button>
            <Button type="submit" variant="ink" size="app" disabled={!canSave || pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
          </div>
        </form>
      </div>

      <div className="flex flex-wrap items-start gap-3 p-5">
        <RowIcon color="#0e1318">
          <Sparkle weight="fill" />
        </RowIcon>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-semibold text-[var(--o-ink)]">AI writing help</div>
          <p className="mt-0.5 max-w-[560px] text-[13px] text-[var(--o-ink-2)]">
            Drafts subject lines, excerpts and social posts with Claude ({ai.model}).{" "}
            {ai.enabled ? (
              <>
                Configured with <code className="font-mono text-[12px]">ANTHROPIC_API_KEY</code> on the server.
              </>
            ) : (
              <>
                Set <code className="font-mono text-[12px]">ANTHROPIC_API_KEY</code> in the server environment and restart MRKT to turn it on. Everything else works
                without it.
              </>
            )}
          </p>
        </div>
        {ai.enabled ? <StatusLine tone="good">On</StatusLine> : <StatusLine tone="neutral">Off</StatusLine>}
      </div>
    </Panel>
  );
}
