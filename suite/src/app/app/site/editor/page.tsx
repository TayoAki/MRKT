import type { Metadata } from "next";
import { Suspense } from "react";
import { EditorHost } from "@/components/app-pages/site/EditorHost";
import { requireUser } from "@/server/auth";
import { getEditorPost, publishOptions } from "@/server/site/queries";

export const instant = false;

export const metadata: Metadata = { title: "Editor · MRKT" };

/**
 * SITE_SPEC 7.8 — post editor (Koenig column) + publish flow, full-bleed (no PageHead).
 * `?id=` opens a post; without it the editor starts a new draft on the first keystroke.
 */
export default async function PostEditorPage({ searchParams }: PageProps<"/app/site/editor">) {
  const user = await requireUser();
  const sp = await searchParams;
  const id = typeof sp.id === "string" && sp.id.length <= 64 ? sp.id : null;
  const [post, options] = await Promise.all([id ? getEditorPost(id) : null, publishOptions()]);
  return (
    <Suspense fallback={null}>
      <EditorHost post={post} missing={Boolean(id && !post)} options={options} defaultAuthor={user.name} />
    </Suspense>
  );
}
