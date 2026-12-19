"use client";

import { Check, Copy, X } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { useDashboard } from "./analytics-state";

/** Modal shell used by the analytics dialogs (same face as the CRM's "New person"). */
export function Dialog({ label, title, onClose, width = 420, children }: { label: string; title: string; onClose: () => void; width?: number; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  return (
    <>
      <div className="fixed inset-0 z-40 animate-fade-in bg-[var(--o-scrim)] backdrop-blur-[6px] backdrop-saturate-[1.2]" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="fixed top-[12vh] left-1/2 z-50 max-h-[80vh] max-w-[calc(100vw-24px)] -translate-x-1/2 animate-pop overflow-y-auto rounded-[18px] bg-[var(--o-float-face)] p-6 text-[13px] shadow-[var(--sh-o-menu)] backdrop-blur-[28px] [--gap:0ms]"
        style={{ width }}
      >
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-[15px] font-semibold text-[var(--o-ink)]">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="-mt-1 -mr-2 grid size-8 shrink-0 place-items-center rounded-[9px] text-[var(--o-ink-3)] hover:bg-[var(--o-hover)]">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </>
  );
}

function CodeBlock({ code, label }: { code: string; label: string }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return (
    <div className="relative rounded-[9px] bg-[var(--o-fill)] shadow-[inset_0_0_0_1px_var(--o-line)]">
      <pre className="overflow-x-auto px-3.5 py-3 pr-24 font-mono text-[12px] leading-5 whitespace-pre-wrap break-all text-[var(--o-ink)]">{code}</pre>
      <Button
        variant="raised"
        size="sm"
        className="absolute top-2 right-2"
        aria-label={`Copy ${label}`}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            toast(`${label.charAt(0).toUpperCase()}${label.slice(1)} copied`);
            if (timer.current) clearTimeout(timer.current);
            timer.current = setTimeout(() => setCopied(false), 1600);
          } catch {
            toast("Couldn't copy. Select the text and copy it instead.");
          }
        }}
      >
        {copied ? <Check weight="bold" /> : <Copy />}
        {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  );
}

/** "Install tracking": the snippet for the site's <head>, plus the event and identify API. */
export function InstallDialog() {
  const { site, installOpen, setInstallOpen } = useDashboard();
  if (!installOpen) return null;
  const snippet = `<script defer src="${site.scriptUrl}" data-site="${site.siteId}"></script>`;
  const api = `// Count a conversion (props are optional)\nmrkt.track("signup", { plan: "pro" });\n\n// Link this visitor to a CRM contact\nmrkt.identify("jane@company.com");`;

  return (
    <Dialog label="Install tracking" title="Install tracking" onClose={() => setInstallOpen(false)} width={560}>
      <p className="mt-1.5 text-[var(--o-ink-2)]">
        Add this snippet to the <code className="font-mono text-[12px]">&lt;head&gt;</code> of every page on <b className="font-semibold text-[var(--o-ink)]">{site.domain}</b>. It sets no cookies and
        stores no personal data.
      </p>
      <div className="mt-4">
        <CodeBlock code={snippet} label="snippet" />
      </div>

      <h3 className="mt-6 text-[13px] font-semibold text-[var(--o-ink)]">Events and known visitors</h3>
      <p className="mt-1 text-[var(--o-ink-2)]">
        Custom events count toward event goals. Identifying a visitor by email links their visits to an existing contact&apos;s timeline.
      </p>
      <div className="mt-3">
        <CodeBlock code={api} label="example" />
      </div>

      <ul className="mt-5 grid gap-1.5 text-xs text-[var(--o-ink-3)]">
        <li>Single-page apps are tracked automatically on every route change.</li>
        <li>Visitors with Do Not Track turned on aren&apos;t counted.</li>
        <li>
          Testing locally? Add <code className="font-mono">data-allow-localhost</code> to the script tag.
        </li>
      </ul>

      <div className="mt-6 flex justify-end">
        <Button variant="ink" size="app" onClick={() => setInstallOpen(false)}>
          Done
        </Button>
      </div>
    </Dialog>
  );
}
