"use client";

import { FileX } from "@phosphor-icons/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { EmptyState, Panel } from "@/components/app/Panel";
import { Button } from "@/components/ui/Button";
import { PostEditor } from "./PostEditor";
import type { EditorPost, PublishOptions } from "./types";

/**
 * Keeps one editor "session" per post. A new post gets its id on the first save; the URL then
 * becomes `?id=` through `history.replaceState` (no server round trip, no remount). Navigating to
 * another post, or to a fresh `/app/site/editor`, starts a new session (a remount with that page's data).
 */
export function EditorHost({
  post,
  missing,
  options,
  defaultAuthor,
}: {
  post: EditorPost | null;
  missing: boolean;
  options: PublishOptions;
  defaultAuthor: string;
}) {
  const router = useRouter();
  const urlId = useSearchParams().get("id");
  const [session, setSession] = useState({ n: 0, id: post?.id ?? urlId, synced: true });
  // Hidden by Activity (navigated away): a late first save must not rewrite the URL.
  const visible = useRef(false);
  useLayoutEffect(() => {
    visible.current = true;
    return () => {
      visible.current = false;
    };
  }, []);

  // Back/forward can restore a cached page whose data predates the post's id (it was created on
  // that page): fetch fresh data for the URL before starting the session.
  const stale = session.synced && urlId !== session.id && urlId !== null && post?.id !== urlId && !missing;
  useEffect(() => {
    if (stale) router.refresh();
  }, [stale, urlId, router]);

  if (!session.synced) {
    // Waiting for our own replaceState to reach useSearchParams.
    if (urlId === session.id) setSession({ ...session, synced: true });
  } else if (urlId !== session.id && !stale) {
    setSession({ n: session.n + 1, id: urlId, synced: true });
  }

  function onCreated(id: string) {
    if (!visible.current) return;
    setSession((s) => ({ ...s, id, synced: false }));
    const params = new URLSearchParams(window.location.search);
    params.set("id", id);
    // `null` state: Next.js then syncs the new URL into its router (useSearchParams, refresh()).
    window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`);
  }

  if (missing && session.n === 0) {
    return (
      <div className="px-6 pt-10">
        <Panel>
          <EmptyState
            icon={<FileX />}
            title="This post doesn't exist"
            action={
              <div className="flex gap-2">
                <Button variant="raised" size="app" href="/app/site">
                  Back to posts
                </Button>
                <Button variant="ink" size="app" href="/app/site/editor" className="rounded-full px-4">
                  New post
                </Button>
              </div>
            }
          >
            It may have been deleted. Pick another post from the list or start a new one.
          </EmptyState>
        </Panel>
      </div>
    );
  }

  if (stale) return null;

  return <PostEditor key={session.n} initial={post} options={options} defaultAuthor={defaultAuthor} onCreated={onCreated} />;
}
