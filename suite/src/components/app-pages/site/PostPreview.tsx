"use client";

import { ArrowSquareOut, Desktop, DeviceMobile, Lock, X } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { Seg } from "@/components/ui/Seg";

/**
 * Post preview: the real public page (`/blog/<slug>` when live, the signed-in `/blog/preview/<id>`
 * for drafts) in a desktop or phone frame. Esc closes.
 */
export function PostPreview({
  url,
  domain,
  slug,
  published,
  onClose,
}: {
  url: string;
  domain: string;
  slug: string;
  published: boolean;
  onClose: () => void;
}) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const mobile = device === "mobile";

  return (
    <div role="dialog" aria-modal="true" aria-label="Post preview" className="fixed inset-0 z-50 flex animate-fade-in flex-col bg-[var(--o-ground)]">
      <div className="flex h-14 shrink-0 items-center gap-3 px-4">
        <p className="text-[15px] font-semibold">
          Preview
          {!published && <span className="ml-2 text-[13px] font-normal text-[var(--o-ink-3)]">Only you can see this draft</span>}
        </p>
        <Seg
          className="mx-auto"
          value={device}
          onChange={setDevice}
          ariaLabel="Device"
          options={[
            { value: "desktop", label: "Desktop", icon: <Desktop size={14} /> },
            { value: "mobile", label: "Mobile", icon: <DeviceMobile size={14} /> },
          ]}
        />
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="flex h-8 items-center gap-1.5 rounded-[9px] px-2.5 text-[13px] font-medium text-[var(--o-ink-2)] hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]"
        >
          <ArrowSquareOut size={14} />
          <span className="max-sm:hidden">Open in new tab</span>
        </a>
        <button type="button" onClick={onClose} aria-label="Close preview" className="grid size-9 place-items-center rounded-full text-[var(--o-ink-2)] hover:bg-[var(--o-hover)]">
          <X size={18} />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col px-4 pb-6">
        <div
          className={cn(
            "mx-auto flex min-h-0 w-full flex-1 flex-col overflow-hidden bg-white shadow-frame transition-[max-width,border-radius] duration-300",
            mobile ? "max-w-[390px] rounded-[32px]" : "max-w-[1080px] rounded-2xl",
          )}
        >
          {!mobile && (
            <div className="flex h-10 shrink-0 items-center gap-2 border-b border-[var(--o-line)] px-4">
              <span className="flex gap-1.5">
                <span className="size-2.5 rounded-full bg-[#e5e5e5]" />
                <span className="size-2.5 rounded-full bg-[#e5e5e5]" />
                <span className="size-2.5 rounded-full bg-[#e5e5e5]" />
              </span>
              <span className="mx-auto flex items-center gap-1.5 rounded-md bg-[#f5f5f5] px-3 py-1 font-mono text-[11px] text-[#737373]">
                <Lock size={10} />
                {domain}/blog/{slug}/
              </span>
            </div>
          )}
          <iframe key={url} src={url} title="Post preview" className="min-h-0 w-full flex-1 border-0 bg-white" />
        </div>
      </div>
    </div>
  );
}
