"use client";

import { ArrowLeft, ArrowSquareOut, Check, CircleNotch, Lock, Sparkle, X } from "@phosphor-icons/react";
import { useEffect, useId, useState, useTransition, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { dateLabel, timeLabel } from "@/lib/datetime";
import { useToast } from "@/components/app/Toast";
import {
  aiDraftAction,
  connectBlueskyAction,
  connectMastodonAction,
  connectWebhookAction,
  testWebhookAction,
  updateChannelAction,
} from "@/app/app/social/actions";
import { API_APP_HELP, CONNECTABLE, METHODS, NEEDS_API_APP, NETWORKS, type ChannelView, type Network, type PostView } from "./config";
import { ChannelAvatar, NetworkGlyph } from "./network";

/* Dialogs for the social calendar: connect / reconnect, rename, confirm, post details, AI draft. */

export const fieldCls =
  "h-9 w-full rounded-[9px] bg-[var(--o-field)] px-2.5 text-[13px] text-[var(--o-ink)] shadow-[inset_0_0_0_1px_var(--o-line-2)] outline-none placeholder:text-[var(--o-ink-4)] focus:shadow-[inset_0_0_0_1px_var(--o-accent),0_0_0_3px_var(--o-accent-tint)]";
const labelCls = "mb-1 block text-xs font-medium text-[var(--o-ink-2)]";
const hintCls = "mt-1 text-xs text-[var(--o-ink-3)]";
export const inkBtn =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-[9px] bg-[#171717] px-4 text-[13px] font-medium text-white transition-[background-color,scale] duration-150 hover:bg-[#171717]/85 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50";
export const raisedBtn =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-[9px] bg-[var(--o-raised)] px-4 text-[13px] font-medium text-[var(--o-ink)] shadow-[var(--sh-o-raised)] transition-[background-color,scale] duration-150 hover:bg-white active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50";

export function Dialog({ title, sub, onClose, children, width = 560 }: { title: ReactNode; sub?: ReactNode; onClose: () => void; children: ReactNode; width?: number }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined}>
      <div className="absolute inset-0 animate-fade-in bg-[var(--o-scrim)] backdrop-blur-[6px] backdrop-saturate-[1.2]" onClick={onClose} aria-hidden />
      <div
        className="relative max-h-[calc(100dvh-32px)] max-w-full animate-pop overflow-y-auto rounded-[18px] bg-[var(--o-float-face)] p-6 shadow-[var(--sh-o-menu)] backdrop-blur-[28px] backdrop-saturate-[1.5]"
        style={{ width }}
      >
        <div className="flex items-center gap-2">
          <h2 className="min-w-0 text-[20px] leading-7 font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="ml-auto grid size-8 shrink-0 place-items-center rounded-[9px] text-[var(--o-ink-3)] hover:bg-[var(--o-hover)]">
            <X size={16} />
          </button>
        </div>
        {sub && <p className="mt-1 text-[13px] text-[var(--o-ink-2)]">{sub}</p>}
        {children}
      </div>
    </div>
  );
}

function FormError({ children }: { children: ReactNode }) {
  return children ? (
    <p role="alert" className="mt-3 rounded-[9px] bg-[rgba(192,54,44,.08)] px-3 py-2 text-[13px] text-[#c0362c]">
      {children}
    </p>
  ) : null;
}

function GroupField({ value, onChange, groups }: { value: string; onChange: (v: string) => void; groups: string[] }) {
  const id = useId();
  return (
    <label className="block">
      <span className={labelCls}>Group (optional)</span>
      <input className={fieldCls} value={value} onChange={(e) => onChange(e.target.value)} list={`${id}-groups`} placeholder="e.g. Founder accounts" maxLength={60} />
      <datalist id={`${id}-groups`}>
        {groups.map((g) => (
          <option key={g} value={g} />
        ))}
      </datalist>
    </label>
  );
}

const PICKER: Network[] = ["bluesky", "mastodon", "webhook", "linkedin", "x", "instagram", "threads", "youtube"];

/** Add a channel, or reconnect one (`reconnect` set): network picker, then that network's form. */
export function ConnectDialog({ reconnect, groups, onClose, onConnected }: { reconnect?: ChannelView; groups: string[]; onClose: () => void; onConnected: (message: string) => void }) {
  const [network, setNetwork] = useState<Network | null>(reconnect?.network ?? null);
  const back = reconnect ? undefined : () => setNetwork(null);
  const title =
    reconnect && network === reconnect.network
      ? `${reconnect.connected ? "Reconnect" : "Connect"} ${reconnect.name}`
      : network === "webhook"
        ? "Connect a webhook"
        : network
          ? `Connect ${NETWORKS[network].label}`
          : "Add a channel";

  let body: ReactNode;
  if (!network) {
    body = (
      <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {PICKER.map((n) => {
          const ready = CONNECTABLE.includes(n);
          return (
            <button
              key={n}
              type="button"
              onClick={() => setNetwork(n)}
              className={cn(
                "flex h-[108px] flex-col items-center justify-center gap-2 rounded-[8px] bg-white px-2 text-[14px] font-medium shadow-[var(--sh-o-panel)] transition-[box-shadow,scale] duration-150 hover:shadow-[inset_0_0_0_1px_#8e4ec6] active:scale-[0.97]",
              )}
            >
              <span className={cn("grid size-8 place-items-center rounded-full bg-[var(--o-fill)]", !ready && "opacity-60 grayscale")}>
                <NetworkGlyph network={n} size={18} />
              </span>
              <span className={cn(!ready && "text-[var(--o-ink-2)]")}>{NETWORKS[n].label}</span>
              <span className={cn("-mt-1.5 text-center text-[11px] leading-[14px] font-normal", ready ? "text-[var(--o-ink-3)]" : "text-[#a65706]")}>
                {ready ? (n === "webhook" ? "Slack, Zapier, n8n" : "Ready to connect") : "Needs an API app"}
              </span>
            </button>
          );
        })}
      </div>
    );
  } else if (NEEDS_API_APP.includes(network)) {
    body = (
      <div className="mt-5">
        <div className="flex items-start gap-3 rounded-[12px] bg-white p-4 shadow-[var(--sh-o-panel)]">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--o-fill)]">
            <NetworkGlyph network={network} size={18} />
          </span>
          <div className="text-[13px]">
            <div className="font-semibold">{NETWORKS[network].label} needs an API app</div>
            <p className="mt-1 text-[var(--o-ink-2)]">{API_APP_HELP[network]}</p>
            <p className="mt-2 text-[var(--o-ink-2)]">
              Until then, connect a <b className="font-semibold">webhook</b> to a Zapier, Make or n8n flow that posts to {NETWORKS[network].label} for you; it receives every scheduled post as JSON.
            </p>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          {back && (
            <button type="button" className={raisedBtn} onClick={back}>
              <ArrowLeft size={14} />
              Back
            </button>
          )}
          <button type="button" className={inkBtn} onClick={() => setNetwork("webhook")}>
            Use a webhook instead
          </button>
        </div>
      </div>
    );
  } else if (network === "bluesky") {
    body = <BlueskyForm reconnect={reconnect} groups={groups} back={back} onDone={onConnected} />;
  } else if (network === "mastodon") {
    body = <MastodonForm reconnect={reconnect} groups={groups} back={back} onDone={onConnected} />;
  } else {
    body = <WebhookForm reconnect={reconnect?.network === "webhook" ? reconnect : undefined} groups={groups} back={back} onDone={onConnected} />;
  }

  return (
    <Dialog
      title={title}
      sub={
        !network
          ? "Pick a network. Credentials are stored on your MRKT server and never sent back to the browser."
          : network === "bluesky"
            ? "Use an app password, not your account password."
            : network === "mastodon"
              ? "Works with any Mastodon instance."
              : network === "webhook"
                ? "MRKT POSTs each post as JSON when it's due."
                : undefined
      }
      onClose={onClose}
      width={network && CONNECTABLE.includes(network) ? 480 : 560}
    >
      {body}
    </Dialog>
  );
}

function FormFooter({ back, pending, submitLabel, disabled, extra }: { back?: () => void; pending: boolean; submitLabel: string; disabled?: boolean; extra?: ReactNode }) {
  return (
    <div className="mt-5 flex items-center gap-2">
      {back && (
        <button type="button" className={raisedBtn} onClick={back} disabled={pending}>
          <ArrowLeft size={14} />
          Back
        </button>
      )}
      <span className="ml-auto" />
      {extra}
      <button type="submit" className={inkBtn} disabled={pending || disabled}>
        {pending && <CircleNotch size={14} className="animate-spin" />}
        {submitLabel}
      </button>
    </div>
  );
}

function SecretNote() {
  return (
    <p className="mt-3 flex items-center gap-1.5 text-xs text-[var(--o-ink-3)]">
      <Lock size={12} />
      Stored on your MRKT server only. Revoke it from the network at any time.
    </p>
  );
}

type FormProps = { reconnect?: ChannelView; groups: string[]; back?: () => void; onDone: (message: string) => void };

function BlueskyForm({ reconnect, groups, back, onDone }: FormProps) {
  const [identifier, setIdentifier] = useState(reconnect?.handle?.replace(/^@/, "") ?? "");
  const [appPassword, setAppPassword] = useState("");
  const [service, setService] = useState("https://bsky.social");
  const [group, setGroup] = useState("");
  const [advanced, setAdvanced] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      className="mt-5 space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        start(async () => {
          const res = await connectBlueskyAction({ identifier, appPassword, service, group, channelId: reconnect?.id });
          if ("error" in res) setError(res.error);
          else onDone(`${reconnect ? "Reconnected" : "Connected"} ${res.name} on Bluesky`);
        });
      }}
    >
      <label className="block">
        <span className={labelCls}>Handle or email</span>
        <input className={fieldCls} value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="ana.bsky.social" autoComplete="off" autoFocus required />
      </label>
      <label className="block">
        <span className={labelCls}>App password</span>
        <input className={fieldCls} type="password" value={appPassword} onChange={(e) => setAppPassword(e.target.value)} placeholder="xxxx-xxxx-xxxx-xxxx" autoComplete="off" required />
        <span className={cn(hintCls, "block")}>
          In Bluesky: Settings → Privacy and security → App passwords → Add.{" "}
          <a href="https://bsky.app/settings/app-passwords" target="_blank" rel="noreferrer" className="font-medium text-[var(--o-accent)] hover:underline">
            Open
          </a>
        </span>
      </label>
      {advanced ? (
        <label className="block">
          <span className={labelCls}>PDS service URL</span>
          <input className={fieldCls} value={service} onChange={(e) => setService(e.target.value)} placeholder="https://bsky.social" />
          <span className={cn(hintCls, "block")}>Only change this if your account lives on a self-hosted PDS.</span>
        </label>
      ) : (
        <button type="button" onClick={() => setAdvanced(true)} className="text-xs font-medium text-[var(--o-ink-2)] hover:text-[var(--o-ink)]">
          Self-hosted PDS?
        </button>
      )}
      {!reconnect && <GroupField value={group} onChange={setGroup} groups={groups} />}
      <SecretNote />
      <FormError>{error}</FormError>
      <FormFooter back={back} pending={pending} submitLabel={pending ? "Checking…" : reconnect ? "Reconnect" : "Connect Bluesky"} />
    </form>
  );
}

function MastodonForm({ reconnect, groups, back, onDone }: FormProps) {
  const [instance, setInstance] = useState(() => {
    const host = reconnect?.handle?.split("@").filter(Boolean)[1];
    return host ?? "";
  });
  const [token, setToken] = useState("");
  const [group, setGroup] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const base = instance.trim() ? (/^https?:\/\//.test(instance.trim()) ? instance.trim() : `https://${instance.trim()}`).replace(/\/+$/, "") : "";
  return (
    <form
      className="mt-5 space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        start(async () => {
          const res = await connectMastodonAction({ instance, token, group, channelId: reconnect?.id });
          if ("error" in res) setError(res.error);
          else onDone(`${reconnect ? "Reconnected" : "Connected"} ${res.name} on Mastodon`);
        });
      }}
    >
      <label className="block">
        <span className={labelCls}>Instance</span>
        <input className={fieldCls} value={instance} onChange={(e) => setInstance(e.target.value)} placeholder="mastodon.social" autoComplete="off" autoFocus required />
      </label>
      <label className="block">
        <span className={labelCls}>Access token</span>
        <input className={fieldCls} type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Paste “Your access token”" autoComplete="off" required />
        <span className={cn(hintCls, "block")}>
          In Mastodon: Preferences → Development → New application, with the <code className="font-mono text-[11px]">read:accounts</code> and{" "}
          <code className="font-mono text-[11px]">write:statuses</code> scopes.{" "}
          {base && (
            <a href={`${base}/settings/applications/new`} target="_blank" rel="noreferrer" className="font-medium text-[var(--o-accent)] hover:underline">
              Open
            </a>
          )}
        </span>
      </label>
      {!reconnect && <GroupField value={group} onChange={setGroup} groups={groups} />}
      <SecretNote />
      <FormError>{error}</FormError>
      <FormFooter back={back} pending={pending} submitLabel={pending ? "Checking…" : reconnect ? "Reconnect" : "Connect Mastodon"} />
    </form>
  );
}

function WebhookForm({ reconnect, groups, back, onDone }: FormProps) {
  const [name, setName] = useState(reconnect?.name ?? "");
  const [url, setUrl] = useState("");
  const [group, setGroup] = useState("");
  const [error, setError] = useState("");
  const [tested, setTested] = useState<{ url: string; status: number } | null>(null);
  const [testing, startTest] = useTransition();
  const [pending, start] = useTransition();
  const ok = tested !== null && tested.url === url.trim();
  return (
    <form
      className="mt-5 space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ok) return;
        setError("");
        start(async () => {
          const res = await connectWebhookAction({ url, name, group, channelId: reconnect?.id });
          if ("error" in res) setError(res.error);
          else onDone(`${reconnect ? "Reconnected" : "Connected"} the ${res.name} webhook`);
        });
      }}
    >
      {!reconnect && (
        <label className="block">
          <span className={labelCls}>Name</span>
          <input className={fieldCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Team Slack" maxLength={80} autoFocus required />
        </label>
      )}
      <label className="block">
        <span className={labelCls}>Webhook URL</span>
        <input
          className={fieldCls}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://hooks.slack.com/services/…"
          autoComplete="off"
          autoFocus={!!reconnect}
          required
          inputMode="url"
        />
        <span className={cn(hintCls, "block")}>
          Each post arrives as <code className="font-mono text-[11px]">POST {"{ text, scheduledAt, channel, url }"}</code>. Slack incoming webhooks post the{" "}
          <code className="font-mono text-[11px]">text</code>.
        </span>
      </label>
      {!reconnect && <GroupField value={group} onChange={setGroup} groups={groups} />}
      <div className="flex items-center gap-2 rounded-[9px] bg-[var(--o-fill)] px-3 py-2 text-[13px]">
        {ok ? (
          <>
            <Check size={14} weight="bold" className="text-[#23794a]" />
            <span className="text-[#23794a]">Test delivered ({tested!.status}).</span>
            <span className="text-[var(--o-ink-3)]">Check it arrived, then add the channel.</span>
          </>
        ) : (
          <span className="text-[var(--o-ink-2)]">Send a test post first, so you know the URL works.</span>
        )}
        <button
          type="button"
          className={cn(raisedBtn, "ml-auto h-7 px-2.5 text-[12px]")}
          disabled={testing || !url.trim()}
          onClick={() => {
            setError("");
            const u = url.trim();
            startTest(async () => {
              const res = await testWebhookAction({ url: u, name: name || reconnect?.name });
              if ("error" in res) {
                setTested(null);
                setError(res.error);
              } else setTested({ url: u, status: res.status });
            });
          }}
        >
          {testing && <CircleNotch size={12} className="animate-spin" />}
          {ok ? "Send again" : "Send test"}
        </button>
      </div>
      <FormError>{error}</FormError>
      <FormFooter back={back} pending={pending} disabled={!ok} submitLabel={reconnect ? "Save URL" : "Add channel"} />
    </form>
  );
}

/** Rename a channel and move it between groups. */
export function RenameDialog({ channel, groups, onClose, onSaved }: { channel: ChannelView; groups: string[]; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(channel.name);
  const [group, setGroup] = useState(channel.group ?? "");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <Dialog title="Rename channel" sub={`${NETWORKS[channel.network].label}${channel.handle ? ` · ${channel.handle}` : ""}`} onClose={onClose} width={420}>
      <form
        className="mt-5 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          setError("");
          start(async () => {
            const res = await updateChannelAction({ id: channel.id, name, group });
            if ("error" in res) setError(res.error);
            else onSaved();
          });
        }}
      >
        <label className="block">
          <span className={labelCls}>Name</span>
          <input className={fieldCls} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus required />
        </label>
        <GroupField value={group} onChange={setGroup} groups={groups} />
        <FormError>{error}</FormError>
        <FormFooter pending={pending} submitLabel="Save" extra={<button type="button" className={raisedBtn} onClick={onClose}>Cancel</button>} />
      </form>
    </Dialog>
  );
}

export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  pending,
  onConfirm,
  onClose,
}: {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  pending?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog title={title} onClose={onClose} width={420}>
      <div className="mt-2 text-[13px] text-[var(--o-ink-2)]">{children}</div>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className={raisedBtn} onClick={onClose} disabled={pending}>
          Cancel
        </button>
        <button type="button" className={cn(inkBtn, "bg-[#c0362c] hover:bg-[#c0362c]/85")} onClick={onConfirm} disabled={pending} autoFocus>
          {pending && <CircleNotch size={14} className="animate-spin" />}
          {confirmLabel}
        </button>
      </div>
    </Dialog>
  );
}

/** What MRKT really knows about a post: when and where it went out, and the live link. */
export function StatsDialog({ post, channel, timezone, onClose }: { post: PostView; channel?: ChannelView; timezone: string; onClose: () => void }) {
  const row = "grid grid-cols-[120px_1fr] items-baseline gap-3 py-2 shadow-[inset_0_-1px_0_var(--o-line)] last:shadow-none";
  return (
    <Dialog title="Post details" onClose={onClose} width={480}>
      <p className="mt-3 line-clamp-4 rounded-[10px] bg-[var(--o-canvas)] p-3 text-[13px] whitespace-pre-line">{post.text}</p>
      <dl className="mt-3 text-[13px]">
        {channel && (
          <div className={row}>
            <dt className="text-[var(--o-ink-3)]">Channel</dt>
            <dd className="flex items-center gap-2">
              <ChannelAvatar channel={channel} size={20} radius={6} badge={12} />
              {channel.name} <span className="text-[var(--o-ink-3)]">· {NETWORKS[channel.network].label}</span>
            </dd>
          </div>
        )}
        <div className={row}>
          <dt className="text-[var(--o-ink-3)]">Published</dt>
          <dd>{post.publishedAt ? `${dateLabel(post.publishedAt, timezone)}, ${timeLabel(post.publishedAt, timezone)}` : "Not yet"}</dd>
        </div>
        <div className={row}>
          <dt className="text-[var(--o-ink-3)]">Scheduled for</dt>
          <dd>
            {dateLabel(post.scheduledAt, timezone)}, {timeLabel(post.scheduledAt, timezone)}
          </dd>
        </div>
        <div className={row}>
          <dt className="text-[var(--o-ink-3)]">Created via</dt>
          <dd>{METHODS[post.method]?.label ?? post.method}</dd>
        </div>
        <div className={row}>
          <dt className="text-[var(--o-ink-3)]">Live post</dt>
          <dd>
            {post.externalUrl ? (
              <a href={post.externalUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium break-all text-[var(--o-accent)] hover:underline">
                Open on {channel ? NETWORKS[channel.network].label : "the network"}
                <ArrowSquareOut size={13} />
              </a>
            ) : (
              <span className="text-[var(--o-ink-3)]">{channel?.network === "webhook" ? "The webhook didn\u2019t return a link." : "No link recorded."}</span>
            )}
          </dd>
        </div>
      </dl>
      <p className="mt-3 text-xs text-[var(--o-ink-3)]">{"MRKT doesn't collect likes, reposts or impressions from the networks yet, so there are no engagement numbers here."}</p>
    </Dialog>
  );
}

/** "Draft a post with AI" from a short brief; hands the text to the composer. */
export function AiDraftDialog({ limit, onClose, onDraft }: { limit: number; onClose: () => void; onDraft: (text: string) => void }) {
  const { toast } = useToast();
  const [brief, setBrief] = useState("");
  const [pending, start] = useTransition();
  return (
    <Dialog
      title={
        <span className="flex items-center gap-2">
          <Sparkle size={18} weight="fill" className="text-[#d6409f]" />
          Draft a post with AI
        </span>
      }
      sub={`Describe the post in a sentence or two. The draft opens in the composer (up to ${limit.toLocaleString("en-US")} characters).`}
      onClose={onClose}
      width={480}
    >
      <form
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await aiDraftAction({ brief, limit });
            if ("error" in res) toast(res.error);
            else onDraft(res.text);
          });
        }}
      >
        <textarea
          value={brief}
          onChange={(e) => setBrief(e.target.value)}
          autoFocus
          rows={4}
          maxLength={2000}
          placeholder="e.g. Announce our webinar on owning your marketing data, Thursday 4 PM CET, link https://…"
          className={cn(fieldCls, "h-auto resize-none py-2 leading-5")}
        />
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className={raisedBtn} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={cn(inkBtn, "bg-[#d6409f] hover:bg-[#c2298a]")} disabled={pending || brief.trim().length < 3}>
            {pending ? <CircleNotch size={14} className="animate-spin" /> : <Sparkle size={14} weight="fill" />}
            {pending ? "Drafting…" : "Draft post"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
