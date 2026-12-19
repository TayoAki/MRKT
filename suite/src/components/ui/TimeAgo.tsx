"use client";

import { useEffect, useState } from "react";
import { relativeLabel } from "@/lib/datetime";
import { useWorkspace } from "@/components/app/AppShell";

/**
 * Relative time ("12 min ago") for real dates inside /app. Renders with the workspace time zone,
 * tolerates server/client clock differences, and refreshes every minute.
 */
export function TimeAgo({ date, className }: { date: Date | string | number; className?: string }) {
  const { workspace } = useWorkspace();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  const d = date instanceof Date ? date : new Date(date);
  return (
    <time dateTime={d.toISOString()} className={className} suppressHydrationWarning>
      {relativeLabel(d, now, workspace.timezone)}
    </time>
  );
}
