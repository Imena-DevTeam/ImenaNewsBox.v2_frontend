"use client";

import { FeaturedPost } from "./FeaturedPost";
import { PersonalisedGallery } from "@/features/dashboard/components/PersonalisedGallery";
import { cn } from "@/lib/cn";
import { useSearchQuery } from "@/hooks/useSearchQuery";
import type { BlogPost } from "@/types/post";

/** What the dashboard's search reads in a story. */
export function matchesStory(post: BlogPost, query: string): boolean {
  const q = query.trim().toLowerCase();
  return (
    !q ||
    [post.title, post.category ?? "", post.summary].some((field) =>
      field.toLowerCase().includes(q),
    )
  );
}

/**
 * The dashboard's article column: the newest story the search pill above
 * matches, then the photograph that leads into the gallery. When nothing
 * matches, the column says so in a sentence rather than reading as an error.
 *
 * `posts` is the newest few, from the server; null when the backend could
 * not be asked.
 */
export function PopularArticles({
  posts,
  className,
}: {
  posts: BlogPost[] | null;
  className?: string;
}) {
  const { query } = useSearchQuery();
  const searching = query.trim() !== "";
  const lead = posts?.find((post) => matchesStory(post, query));

  const empty =
    posts === null
      ? "The family blog could not be reached. Try again in a moment."
      : posts.length === 0
        ? "Nobody has published a story yet."
        : `Nothing in the family blog matches “${query.trim()}”. Try a word from the title, the category or the summary.`;

  return (
    <section aria-labelledby="popular-articles" className={cn(className)}>
      <h2
        id="popular-articles"
        className="text-h2-m text-member-ink md:text-h2"
      >
        Popular Articles and Blogs
      </h2>

      <p aria-live="polite" className="sr-only">
        {searching
          ? lead
            ? "1 article matches your search."
            : "No articles match your search."
          : ""}
      </p>

      {lead ? (
        <FeaturedPost post={lead} className="mt-6" />
      ) : (
        <p className="border-member-border text-body text-muted bg-member-tint mt-8 rounded-lg border px-6 py-12 text-center">
          {empty}
        </p>
      )}

      {lead || !searching ? <PersonalisedGallery className="mt-8" /> : null}
    </section>
  );
}
