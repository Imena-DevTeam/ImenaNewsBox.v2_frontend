import { Heart, MessageCircle } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { ROUTES } from "@/constants/routes";
import { cn } from "@/lib/cn";
import type { BlogPost } from "@/types/post";

/**
 * The story the dashboard leads with, sitting plainly on the page: the
 * gallery card below it carries the column's imagery, so it has no cover.
 * Counts show only on a sample story, which has them.
 */
export function FeaturedPost({
  post,
  className,
}: {
  post: BlogPost;
  className?: string;
}) {
  const counted = post.likes !== null && post.comments !== null;

  return (
    <article aria-label={post.title} className={className}>
      {post.category || post.readMinutes ? (
        <p className="text-caption text-brand">
          {post.category?.toUpperCase()}
          {post.readMinutes ? (
            <span className="text-muted">
              {post.category ? " · " : ""}
              {post.readMinutes} min read
            </span>
          ) : null}
        </p>
      ) : null}

      <h3 className="font-member-serif text-h3-m text-member-ink md:text-h2 mt-4">
        {post.title}
      </h3>

      {post.summary ? (
        <p className="text-body-sm text-muted mt-4">{post.summary}</p>
      ) : null}

      {/* The action closes the card with the counts, rather than floating
          beside the title over an empty column. */}
      <div
        className={cn(
          "mt-6 flex flex-wrap items-center gap-4 pt-5",
          counted ? "justify-between" : "justify-end",
        )}
      >
        {counted ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-pill bg-member-tint text-body-sm flex items-center gap-2 px-4 py-2 font-semibold">
              <Heart aria-hidden className="text-member-heart size-4" />
              {post.likes}
              <span className="sr-only">family reactions</span>
            </span>
            <span className="rounded-pill bg-member-tint text-body-sm flex items-center gap-2 px-4 py-2 font-semibold">
              <MessageCircle aria-hidden className="text-brand size-4" />
              {post.comments}
              <span className="sr-only">family comments</span>
            </span>
          </div>
        ) : null}
        <ButtonLink
          href={`${ROUTES.BLOGS}/${post.slug}`}
          variant="brand"
          className="rounded-field"
        >
          View Blog
        </ButtonLink>
      </div>
    </article>
  );
}
