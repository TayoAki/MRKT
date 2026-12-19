import type { Metadata } from "next";
import { PostEditor } from "@/components/app-pages/site/PostEditor";

export const metadata: Metadata = { title: "Editor · MRKT" };

/** SITE_SPEC 7.8 — post editor (Koenig column) + publish flow, full-bleed (no PageHead). */
export default function PostEditorPage() {
  return <PostEditor />;
}
