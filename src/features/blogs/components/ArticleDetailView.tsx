import { PageHeader } from "@/components/layout/PageHeader";
import { FamilyTagline } from "@/components/layout/FamilyTagline";
import type { Article } from "@/types/post";
import type { BlogComment } from "../comments";
import { ArticleAuthorBar } from "./ArticleAuthorBar";
import { ArticleBody } from "./ArticleBody";
import { ArticleComments } from "./ArticleComments";
import { ArticleHeader } from "./ArticleHeader";
import { ArticleHeroMedia } from "./ArticleHeroMedia";
import { ArticleReactions, type Reader } from "./ArticleReactions";
import { CelebrationOrnaments } from "./CelebrationOrnaments";

/** One story, from its category pill to the comments. */
export function ArticleDetailView({
  article,
  comments,
  commentsUnavailable = false,
  reader,
}: {
  article: Article;
  comments: BlogComment[];
  /** The comments could not be loaded; the story still shows. */
  commentsUnavailable?: boolean;
  reader: Reader;
}) {
  return (
    <div className="min-w-0">
      <PageHeader title="Blogs" subtitle="Stories From Our Family" as="p" />

      <article className="relative mx-auto mt-8 max-w-5xl md:mt-10">
        <CelebrationOrnaments />
        <ArticleHeader category={article.category} />
        <div className="mt-5">
          <ArticleHeroMedia article={article} />
        </div>
        <ArticleBody article={article} />
        <ArticleReactions
          postId={article.id}
          slug={article.slug}
          likes={article.likes}
          liked={article.likedByMe}
          comments={comments}
          reader={reader}
        >
          <ArticleAuthorBar article={article} />
          <ArticleComments unavailable={commentsUnavailable} />
        </ArticleReactions>
        {article.sample ? (
          <p className="text-caption text-muted mt-6 font-normal">
            Sample story. The family blog is not connected, so this text, its
            numbers and its comments are placeholders, and nothing you add is
            kept.
          </p>
        ) : null}
      </article>

      <FamilyTagline className="mt-16 sm:mt-24" />
    </div>
  );
}
