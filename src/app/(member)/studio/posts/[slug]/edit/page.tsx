import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { ROUTES } from "@/constants/routes";
import { categoriesOf, formatPostDate } from "@/features/blogs/data";
import { toMarkup } from "@/features/studio/markup";
import { StudioTabs } from "@/features/studio/components/StudioTabs";
import { PostEditor } from "@/features/studio/components/PostEditor";
import { loadArticle, loadPosts } from "@/app/(member)/_lib/posts";

export const metadata: Metadata = {
  title: "Edit Post",
  description: "Correct a post on the family blog.",
};

/**
 * Correct a published post. It is read by its slug, as the blog reads it,
 * and written back by its Sanity id, which never changes. Its words arrive
 * as the editor's marks, so headings, lists and links written in the Studio
 * go back as they came. A body holding more than the editor can show (a
 * picture, a style of the Studio's own) is left alone: the editor says so
 * and does not write it back.
 */
export default async function StudioEditPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [article, posts] = await Promise.all([loadArticle(slug), loadPosts()]);
  if (!article) notFound();

  return (
    <div className="section-enter min-w-0 pb-12">
      <PageHeader title="POSTS" />
      <span aria-hidden className="accent-bar bg-brand mt-3" />
      <p className="text-body-sm text-muted mt-2">
        Published
        {article.publishedAt ? ` · ${formatPostDate(article.publishedAt)}` : ""}
        {article.author ? ` · by ${article.author.name}` : ""}
      </p>

      <div className="mt-6">
        <StudioTabs />
      </div>

      <Link
        href={ROUTES.STUDIO_POSTS}
        className="text-body-sm text-muted hover:text-brand focus-visible:outline-brand transition-fast mt-6 inline-flex items-center gap-2"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Back to the posts
      </Link>

      <div className="mt-6">
        <PostEditor
          post={{
            id: article.id,
            slug: article.slug,
            title: article.title,
            category: article.category ?? "",
            summary: article.summary,
            body: toMarkup(article.body),
            date: article.publishedAt?.slice(0, 10) ?? "",
            cover: article.cover,
            bodyLosses: article.bodyLosses,
          }}
          categories={categoriesOf(posts ?? [])}
        />
      </div>
    </div>
  );
}
