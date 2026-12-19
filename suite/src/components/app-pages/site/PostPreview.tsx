"use client";

import { Desktop, DeviceMobile, Lock, X } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { Seg } from "@/components/ui/Seg";
import { Avatar } from "@/components/ui/parts";
import { POST_PROSE, POST_SLUG } from "./editor-content";

/** Post preview: the article as northwind.studio renders it, in a desktop or phone frame. Esc closes. */
export function PostPreview({
  html,
  title,
  excerpt,
  feature,
  onClose,
}: {
  html: string;
  title: string;
  excerpt: string;
  feature: boolean;
  onClose: () => void;
}) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const clean = html.replace(/\scontenteditable="(true|false)"/g, "").replace(/<p><br><\/p>$/, "");
  const mobile = device === "mobile";

  return (
    <div role="dialog" aria-modal="true" aria-label="Post preview" className="fixed inset-0 z-50 flex animate-fade-in flex-col bg-[var(--o-ground)]">
      <div className="flex h-14 shrink-0 items-center gap-3 px-4">
        <p className="text-[15px] font-semibold">Preview</p>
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
        <button type="button" onClick={onClose} aria-label="Close preview" className="grid size-9 place-items-center rounded-full text-[var(--o-ink-2)] hover:bg-[var(--o-hover)]">
          <X size={18} />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
        <div
          className={cn(
            "mx-auto overflow-hidden bg-white shadow-frame transition-[max-width,border-radius] duration-300",
            mobile ? "max-w-[390px] rounded-[32px]" : "max-w-[1080px] rounded-2xl",
          )}
        >
          {!mobile && (
            <div className="flex h-10 items-center gap-2 border-b border-[var(--o-line)] px-4">
              <span className="flex gap-1.5">
                <span className="size-2.5 rounded-full bg-[#e5e5e5]" />
                <span className="size-2.5 rounded-full bg-[#e5e5e5]" />
                <span className="size-2.5 rounded-full bg-[#e5e5e5]" />
              </span>
              <span className="mx-auto flex items-center gap-1.5 rounded-md bg-[#f5f5f5] px-3 py-1 font-mono text-[11px] text-[#737373]">
                <Lock size={10} />
                northwind.studio/blog/{POST_SLUG}/
              </span>
            </div>
          )}
          <nav className="flex h-16 items-center gap-6 px-6 font-sans text-[14px] sm:px-10">
            <span className="font-semibold tracking-tight">Northwind Studio</span>
            {!mobile && (
              <span className="ml-auto flex items-center gap-6 text-[#626d79]">
                <span>Blog</span>
                <span>Customers</span>
                <span>About</span>
                <span className="rounded-full bg-[#c2298a] px-4 py-1.5 font-semibold text-white">Subscribe</span>
              </span>
            )}
          </nav>
          <article className={cn("mx-auto px-6 pt-12 pb-20", mobile ? "" : "max-w-[720px]")}>
            <p className="text-center font-sans text-[13px] font-semibold tracking-wide text-[#c2298a] uppercase">Product</p>
            <h1 className={cn("mt-3 text-center font-sans font-bold tracking-[-0.02em] text-[#15171a]", mobile ? "text-[32px] leading-[1.15]" : "text-[48px] leading-[1.1]")}>
              {title || "Untitled"}
            </h1>
            {excerpt && <p className="mx-auto mt-4 max-w-[600px] text-center font-sans text-[19px] leading-[1.5] text-[#626d79]">{excerpt}</p>}
            <p className="mt-6 flex items-center justify-center gap-2 font-sans text-[13px] text-[#626d79]">
              <Avatar name="Ana Ruiz" size={28} />
              <span className="font-semibold text-[#15171a]">Ana Ruiz</span>· Dec 17, 2026 · 7 min read
            </p>
            {feature && <div className="mt-10 aspect-[16/8] rounded-md bg-[linear-gradient(135deg,#fee9f6,#f6c6e4_45%,#e99ccb)]" />}
            <div
              className={cn("mt-12 text-[19px] leading-[1.65] text-[#15171a]", POST_PROSE)}
              style={{ fontFamily: "Georgia, serif" }}
              dangerouslySetInnerHTML={{ __html: clean }}
            />
          </article>
        </div>
      </div>
    </div>
  );
}
