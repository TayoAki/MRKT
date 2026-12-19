import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/server/auth";
import { blogSite, morePosts, previewPost } from "@/server/site/blog";
import { Article, SignupSection } from "../../_components/Article";

export const instant = false;

export const metadata: Metadata = { title: "Preview", robots: { index: false, follow: false } };

const LABEL = { draft: "Draft", scheduled: "Scheduled", published: "Published" } as const;

/** Signed-in preview of any post (drafts included). Not tracked by analytics. */
export default async function PostPreviewPage({ params }: PageProps<"/blog/preview/[id]">) {
  await requireUser();
  const { id } = await params;
  const post = await previewPost(id);
  if (!post) notFound();
  const [site, more] = await Promise.all([blogSite(), morePosts(post.id)]);
  const path = `/blog/${post.slug}`;
  return (
    <>
      <div className="border-b border-[#f99c00]/30 bg-[#fff7c2] text-[13px] text-[#ad6200]">
        <div className="mx-auto flex max-w-[72rem] flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 sm:px-6 lg:px-8">
          <span className="font-semibold">Preview · {LABEL[post.status]}</span>
          <span>Only signed-in teammates can see this page.</span>
          <Link href={`/app/site/editor?id=${post.id}`} target="_top" className="ml-auto font-medium underline underline-offset-2">
            Back to the editor
          </Link>
        </div>
      </div>
      <Article post={post} site={site} more={more} path={path} />
      <SignupSection site={site} path={path} />
    </>
  );
}
