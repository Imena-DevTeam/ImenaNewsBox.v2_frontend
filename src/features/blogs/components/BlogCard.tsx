import Image from "next/image";
import { CalendarDays, Heart, MessageCircle } from "lucide-react";
import { TransitionLink } from "@/components/ui/TransitionLink";
import { ROUTES } from "@/constants/routes";
import { coverTransitionName } from "@/lib/transition-names";
import { imenaCrest } from "@/lib/images";
import { placeholderFor } from "@/types/media";
import type { BlogPost } from "@/types/post";
import { formatPostDate } from "../data";

/** One story in the grid. Counts show only on a sample story, which has
    them: likes and comments have no endpoint. */
export function BlogCard({ post }: { post: BlogPost }) {
  const counted = post.likes !== null && post.comments !== null;
  return (
    <article className="border-member-border bg-surface shadow-member @container overflow-hidden rounded-lg border">
      <TransitionLink
        href={`${ROUTES.BLOGS}/${post.slug}`}
        className="group focus-visible:outline-brand block @xl:grid @xl:grid-cols-2"
      >
        <div
          className="relative aspect-9/5 overflow-hidden @xl:aspect-auto @xl:h-full"
          style={{ viewTransitionName: coverTransitionName(post.slug) }}
        >
          {post.cover ? (
            <Image
              src={post.cover.src}
              alt={post.cover.alt}
              fill
              placeholder={placeholderFor(post.cover.src)}
              sizes="(min-width: 1024px) 30vw, (min-width: 640px) 50vw, 100vw"
              style={{ objectPosition: post.cover.position }}
              className="object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <span className="bg-member-tint absolute inset-0 grid place-items-center">
              <Image
                src={imenaCrest}
                alt=""
                sizes="6rem"
                className="h-auto w-24"
              />
            </span>
          )}
          {post.publishedAt ? (
            <span
              className={`text-caption absolute bottom-3 left-3 flex items-center gap-1 ${post.cover ? "text-surface drop-shadow-sm" : "text-muted"}`}
            >
              <CalendarDays aria-hidden className="size-3" />
              {formatPostDate(post.publishedAt)}
            </span>
          ) : null}
        </div>

        <div className="p-4 @sm:p-5 @xl:p-6">
          {post.category || post.readMinutes ? (
            <p className="text-caption text-brand flex items-center gap-2 font-bold tracking-wide uppercase">
              {post.category}
              {post.readMinutes ? (
                <span className="text-muted normal-case">
                  {post.category ? "· " : ""}
                  {post.readMinutes} min read
                </span>
              ) : null}
            </p>
          ) : null}
          <h3 className="font-member-serif text-member-ink text-h4 mt-3 leading-tight font-bold">
            {post.title}
          </h3>
          <p className="text-body-sm text-muted mt-3 line-clamp-3">
            {post.summary}
          </p>

          <div className="mt-4 flex items-center justify-between gap-3">
            {counted ? (
              <div className="flex gap-2">
                <span className="rounded-pill bg-member-tint text-caption text-muted flex items-center gap-1.5 px-2.5 py-1">
                  <Heart aria-hidden className="text-member-heart size-3.5" />
                  {post.likes}
                </span>
                <span className="rounded-pill bg-member-tint text-caption text-muted flex items-center gap-1.5 px-2.5 py-1">
                  <MessageCircle aria-hidden className="text-brand size-3.5" />
                  {post.comments}
                </span>
              </div>
            ) : (
              <span />
            )}
            <span className="text-caption text-brand font-bold">Read more</span>
          </div>
        </div>
      </TransitionLink>
    </article>
  );
}
