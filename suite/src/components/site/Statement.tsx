import Link from "next/link";
import { ArrowNudge } from "@/components/ui/Button";
import { CONTAINER } from "./SectionLabel";

/** SITE_SPEC 6.3 — Ghost statement paragraph, two-tone. */
export function Statement() {
  return (
    <section className="bg-site pt-20 pb-16 sm:pt-28">
      <div className={CONTAINER}>
        <p className="max-w-[56rem] font-display text-[1.75rem] leading-[1.25] font-[420] tracking-[-0.02em] sm:text-[2.5rem] lg:text-[2.75rem]">
          MRKT is one app for the whole marketing job: get found, win people over and keep them.
          <span className="text-muted-foreground">
            {" "}
            Six focused tools, rebuilt around a single customer record, so nothing gets lost between tabs.
          </span>
        </p>
        <Link
          href="#modules"
          className="group mt-8 inline-flex items-center gap-2 text-[17px] font-medium underline-offset-4 hover:underline"
        >
          See how the modules fit together
          <ArrowNudge />
        </Link>
      </div>
    </section>
  );
}
