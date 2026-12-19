"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ModuleIcon } from "@/components/ui/ModuleIcon";
import { MODULES, MODULE_ORDER, type ModuleId } from "@/lib/modules";
import { useReducedMotion } from "./useInView";

const EASE = "cubic-bezier(0.65,0,0.35,1)";
const ITEMS: ModuleId[] = MODULE_ORDER;
const WORDS: ModuleId[] = [...ITEMS, ITEMS[0]];

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function Word({ id }: { id: ModuleId }) {
  return (
    <span className="flex h-[1.1em] items-center justify-center gap-[0.17em] whitespace-nowrap">
      <ModuleIcon
        module={id}
        className="align-[calc(0.5cap_-_0.39em)] drop-shadow-[0_0.04em_0.08em_rgb(0_0_0/0.18)]"
        style={{ width: "0.78em", height: "0.78em", fontSize: "inherit", borderRadius: "0.22em" }}
      />
      {MODULES[id].noun}
    </span>
  );
}

/**
 * Postiz rotating slot (SITE_SPEC 6.1): a width-morphing, masked word column. Widths are
 * measured from hidden copies with a ResizeObserver so the centered line re-flows smoothly.
 */
export function RotatingWord() {
  const reduced = useReducedMotion();
  const measureRef = useRef<HTMLSpanElement>(null);
  const [widths, setWidths] = useState<number[] | null>(null);
  const [index, setIndex] = useState(0);
  const [instant, setInstant] = useState(false);

  useIsoLayoutEffect(() => {
    const box = measureRef.current;
    if (!box) return;
    const read = () => {
      const next = Array.from(box.children).map((c) => (c as HTMLElement).getBoundingClientRect().width);
      if (next.every((w) => w > 0)) setWidths(next);
    };
    read();
    const ro = new ResizeObserver(read);
    Array.from(box.children).forEach((c) => ro.observe(c));
    // Web fonts can swap in after the first measurement.
    document.fonts?.ready.then(read).catch(() => {});
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!widths || reduced) return;
    if (index === WORDS.length - 1) {
      // On the cloned first word: wait for the slide to finish, then jump back without transitions.
      const t = window.setTimeout(() => {
        setInstant(true);
        setIndex(0);
      }, 600);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(
      () => {
        setInstant(false);
        setIndex((i) => i + 1);
      },
      index === 0 ? 4000 : 2800,
    );
    return () => window.clearTimeout(t);
  }, [index, widths, reduced]);

  if (reduced) return <span>marketing</span>;

  const measured = widths !== null;
  const slot: CSSProperties = {
    width: measured ? `${widths[index % ITEMS.length]}px` : "auto",
    height: "1.1em",
    padding: "0.24em 0",
    margin: "-0.24em 0",
    boxSizing: "content-box",
    transition: instant ? "none" : `width 600ms ${EASE}`,
    maskImage: "linear-gradient(to bottom, transparent 0, #000 0.12em, #000 calc(100% - 0.12em), transparent 100%)",
    WebkitMaskImage: "linear-gradient(to bottom, transparent 0, #000 0.12em, #000 calc(100% - 0.12em), transparent 100%)",
  };

  return (
    <span aria-hidden className="relative inline-block overflow-hidden align-top" style={slot}>
      {measured ? (
        <span
          className="absolute inset-x-0 flex flex-col"
          style={{
            top: "0.24em",
            rowGap: "0.4em",
            transform: `translateY(calc(-1.5em * ${index}))`,
            transition: instant ? "none" : `transform 600ms ${EASE}`,
          }}
        >
          {WORDS.map((id, i) => (
            <Word key={i} id={id} />
          ))}
        </span>
      ) : (
        <Word id={ITEMS[0]} />
      )}
      {/* Hidden copies used only for measuring. */}
      <span ref={measureRef} className="pointer-events-none invisible absolute top-0 left-0 flex w-max flex-col">
        {ITEMS.map((id) => (
          <span key={id} className="inline-flex w-max">
            <Word id={id} />
          </span>
        ))}
      </span>
    </span>
  );
}
