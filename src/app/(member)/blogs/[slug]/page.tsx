import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticleDetailView } from "@/features/blogs/components/ArticleDetailView";
import { loadArticle } from "@/app/(member)/_lib/posts";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const article = await loadArticle(slug).catch(() => null);
  if (!article) return { title: "Story not found" };
  return {
    title: article.title,
    description: article.summary || undefined,
    openGraph: {
      title: article.title,
      description: article.summary || undefined,
      type: "article",
    },
  };
}

/** One post, read by its slug (`GET /posts/{slug}`). */
export default async function MemberBlogArticlePage({ params }: Params) {
  const { slug } = await params;
  const article = await loadArticle(slug);
  if (!article) notFound();
  return <ArticleDetailView article={article} />;
}
