"use client";

import { useRef, type CSSProperties, type ReactNode } from "react";
import { useInView, useReducedMotion } from "./useInView";

/**
 * Umami scene recipe: keyframe animations inside play only while the scene is in view.
 * Renders `data-playing="false"` on the server so nothing runs before it is seen
 * (globals.css pauses every animation under `[data-playing=false]`).
 */
export function ScenePlayer({
  children,
  className,
  style,
  threshold = 0.35,
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  threshold?: number;
  as?: "div" | "ol" | "pre";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { threshold });
  const reduced = useReducedMotion();
  const playing = inView || reduced;
  return (
    <Tag ref={ref as never} data-playing={playing ? "true" : "false"} className={className} style={style}>
      {children}
    </Tag>
  );
}
