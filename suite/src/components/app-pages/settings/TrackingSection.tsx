"use client";

import { Panel, PanelHead } from "@/components/app/Panel";
import { CopyField, Lede } from "./ui";

/** Website tracking snippet (served by /t.js) and the JS API. */
export function TrackingSection({ snippet, siteId, appUrlFromEnv, baseUrl }: { snippet: string; siteId: string; appUrlFromEnv: boolean; baseUrl: string }) {
  return (
    <Panel>
      <PanelHead title="Tracking">
        <span className="text-xs text-[var(--o-ink-3)]">
          Site ID <code className="font-mono text-[12px] text-[var(--o-ink-2)]">{siteId}</code>
        </span>
      </PanelHead>
      <div className="grid gap-4 p-5">
        <Lede>
          Paste this snippet into the <code className="font-mono text-[12px]">&lt;head&gt;</code> of every page on your website. It records page views for
          Analytics without cookies and links visitors to contacts when they identify themselves.
        </Lede>
        <CopyField value={snippet} multiline />
        {!appUrlFromEnv && (
          <p className="text-xs text-[var(--o-ink-3)]">
            The address comes from this browser tab ({baseUrl}). Set <code className="font-mono">MRKT_APP_URL</code> to MRKT&apos;s public URL so links in emails
            and this snippet always use it.
          </p>
        )}
        <div className="grid gap-2 rounded-[9px] bg-[var(--o-fill)] p-4 shadow-[inset_0_0_0_1px_var(--o-line)]">
          <div className="text-xs font-medium text-[var(--o-ink-2)]">Track events and identify visitors</div>
          <dl className="grid gap-2 text-[13px] sm:grid-cols-[minmax(0,260px)_1fr] sm:gap-x-4">
            <dt>
              <code className="font-mono text-[12px] text-[var(--o-ink)]">mrkt.track(&quot;signup&quot;)</code>
            </dt>
            <dd className="text-[var(--o-ink-2)]">Records a custom event (use it for goals). Add properties with a second argument: <code className="font-mono text-[12px]">mrkt.track(&quot;signup&quot;, {"{ plan: \"pro\" }"})</code>.</dd>
            <dt>
              <code className="font-mono text-[12px] text-[var(--o-ink)]">mrkt.identify(&quot;ana@example.com&quot;)</code>
            </dt>
            <dd className="text-[var(--o-ink-2)]">Links the current visitor to the contact with that email, so their page views show on the CRM timeline.</dd>
          </dl>
        </div>
      </div>
    </Panel>
  );
}
