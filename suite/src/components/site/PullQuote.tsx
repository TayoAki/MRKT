import { LogoMark } from "@/components/ui/parts";
import { ScenePlayer } from "./ScenePlayer";

/** SITE_SPEC 6.6 — MailCheap pull-quote layout, used for a principle (not a testimonial). */
export function PullQuote() {
  return (
    <figure className="mx-auto max-w-[50rem] px-4 pt-16 pb-14 text-center sm:pt-24 sm:pb-20">
      {/* The marker band wipes in once the quote is on screen. */}
      <ScenePlayer threshold={0.6}>
        <blockquote className="font-display text-[1.625rem] leading-[1.2] font-[420] tracking-[-0.02em] text-balance sm:text-[2.125rem]">
          “Your customer shouldn’t live in <span className="text-highlight">six different databases</span>.”
        </blockquote>
      </ScenePlayer>
      <figcaption className="mt-6 flex items-center justify-center gap-2.5 text-sm text-muted-foreground">
        <LogoMark size={36} className="shadow-border" />
        The idea behind MRKT
      </figcaption>
    </figure>
  );
}
