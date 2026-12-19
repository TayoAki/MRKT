"use client";

import { useEffect, useLayoutEffect, type RefObject } from "react";

/**
 * Closes a transient overlay (menu, popover) on an outside pointer press or Escape, and when the
 * route is hidden by Activity (SITE_SPEC 9.3), so it never comes back open.
 */
export function useDismiss(open: boolean, refs: RefObject<HTMLElement | null>[], onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (refs.some((r) => r.current?.contains(t))) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, onClose]);
}

/** Runs `reset` when Activity hides the component (navigation away), per the Next.js 16 guide. */
export function useResetOnHide(reset: () => void) {
  useLayoutEffect(() => {
    return () => reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
