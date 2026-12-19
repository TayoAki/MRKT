"use client";

import { Check, Copy, Sparkle } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { addKeywords } from "@/app/app/seo/actions";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { countryDef, languageDef, normalizeKeyword, type CountryCode, type LanguageCode } from "./constants";
import { Dialog, FIELD, Field } from "./Dialog";
import { Checkbox, copyText } from "./optic";

function parseList(text: string): string[] {
  return [...new Set(text.split(/[,\n;]+/).map(normalizeKeyword).filter(Boolean))];
}

/** "Add keywords": manual entry (comma or newline separated), saved to the keyword list. */
export function AddKeywordsDialog({
  onClose,
  providerConfigured,
  country,
  language,
  defaultTrack = false,
}: {
  onClose: () => void;
  providerConfigured: boolean;
  country: CountryCode;
  language: LanguageCode;
  defaultTrack?: boolean;
}) {
  const { toast } = useToast();
  const [text, setText] = useState("");
  const [track, setTrack] = useState(defaultTrack);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLTextAreaElement>(null);
  const list = parseList(text);
  const c = countryDef(country);

  useEffect(() => {
    ref.current?.focus();
  }, []);

  const submit = () => {
    if (!list.length || pending) return;
    setError(null);
    start(async () => {
      const res = await addKeywords({ text, track, country, language });
      if ("error" in res) {
        setError(res.error);
        return;
      }
      const parts = [`Added ${res.added} ${res.added === 1 ? "keyword" : "keywords"}`];
      if (res.existing) parts.push(`${res.existing} already saved`);
      if (res.note) parts.push(res.note);
      toast(parts.join(" · "));
      onClose();
    });
  };

  return (
    <Dialog
      title="Add keywords"
      description="Paste or type keywords, separated by commas or new lines."
      onClose={onClose}
    >
      <form
        className="mt-5 grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field label="Keywords" hint={list.length ? `${list.length} ${list.length === 1 ? "keyword" : "keywords"}` : undefined}>
          <textarea
            ref={ref}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                submit();
              }
            }}
            rows={6}
            placeholder={"crm for agencies\nself hosted newsletter, email automation"}
            className={cn(FIELD, "h-auto min-h-32 resize-y py-2 leading-5")}
          />
        </Field>
        <div className="flex items-center gap-2.5">
          <Checkbox label="Track rankings" checked={track} onChange={(next) => setTrack(next)} />
          <span className="text-[13px] text-[var(--o-ink)]">Track rankings for these keywords</span>
        </div>
        <p className="text-xs text-[var(--o-ink-3)]">
          {providerConfigured ? (
            <>
              Search volume and difficulty come from DataForSEO for {c.flag} {c.label} · {languageDef(language).label}.
            </>
          ) : (
            <>
              No keyword data provider is connected, so keywords are saved without search data.{" "}
              <Link href="/app/settings" className="text-[var(--o-accent)] hover:underline">
                Connect one in Settings
              </Link>
              .
            </>
          )}
        </p>
        {error && (
          <p role="alert" className="text-[13px] font-medium text-[var(--o-bad)]">
            {error}
          </p>
        )}
        <div className="mt-2 flex justify-end gap-2">
          <Button variant="raised" size="app" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="ink" size="app" disabled={!list.length || pending}>
            {pending ? "Adding…" : list.length > 1 ? `Add ${list.length} keywords` : "Add keyword"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Shows an AI-drafted post brief (or the loading state while it is written). */
export function BriefDialog({ keywords, text, onClose }: { keywords: string[]; text: string | null; onClose: () => void }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  return (
    <Dialog
      title="Post brief"
      description={keywords.length === 1 ? `For “${keywords[0]}”` : `For ${keywords.length} keywords: ${keywords.slice(0, 3).join(", ")}${keywords.length > 3 ? "…" : ""}`}
      onClose={onClose}
      className="w-[620px]"
    >
      <div className="mt-4 min-h-0 flex-1 overflow-y-auto rounded-[9px] bg-[var(--o-fill)] px-3.5 py-3 [scrollbar-width:thin]">
        {text === null ? (
          <p className="flex items-center gap-2 text-[var(--o-ink-2)]">
            <Sparkle size={16} className="animate-pulse text-[var(--o-accent)]" />
            Drafting a brief…
          </p>
        ) : (
          <pre className="font-sans text-[13px] leading-5 whitespace-pre-wrap text-[var(--o-ink)]">{text}</pre>
        )}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="raised" size="app" onClick={onClose}>
          Close
        </Button>
        <Button
          variant="ink"
          size="app"
          disabled={text === null}
          onClick={() => {
            if (!text) return;
            void copyText(text);
            setCopied(true);
            toast("Brief copied");
          }}
        >
          {copied ? <Check weight="bold" /> : <Copy />}
          Copy brief
        </Button>
      </div>
    </Dialog>
  );
}
