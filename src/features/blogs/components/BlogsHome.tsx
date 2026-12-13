import { Photo as Image } from "@/components/ui/Photo";
import Link from "next/link";
import { SectionHeading } from "@/components/layout/SectionHeading";
import { PopperOrnament } from "@/components/ui/Ornaments";
import { PageHeader } from "@/components/layout/PageHeader";
import { FamilyTagline } from "@/components/layout/FamilyTagline";
import { ROUTES } from "@/constants/routes";
import { placeholderFor } from "@/types/media";
import type { BlogPost } from "@/types/post";
import { BlogFeed } from "./BlogFeed";

/**
 * The family's stories.
 *
 * A **server component**: only the category row and the grid under it need
 * the browser, and that is `BlogFeed`. The cover story is the newest post
 * with a picture, and opens it.
 *
 * `posts` is null when the backend could not be asked, which reads
 * differently from a blog nobody has written in yet.
 */
export function BlogsHome({ posts }: { posts: BlogPost[] | null }) {
  const lead = posts?.find((post) => post.cover);

  return (
    <div className="min-w-0 space-y-12 md:space-y-16">
      <PageHeader title="Blogs" subtitle="Stories From Our Family" />

      {lead?.cover ? (
        <Link
          href={`${ROUTES.BLOGS}/${lead.slug}`}
          className="group shadow-member focus-visible:outline-brand relative mx-auto block w-full max-w-200 overflow-hidden rounded-lg"
        >
          <Image
            src={lead.cover.src}
            alt={lead.cover.alt}
            priority
            fill
            placeholder={placeholderFor(lead.cover.src)}
            sizes="(min-width: 1024px) 800px, 100vw"
            style={{ objectPosition: lead.cover.position }}
            className="object-cover transition-transform duration-500 group-hover:scale-102 motion-reduce:transition-none"
          />
          {/* The frame's shape, which `fill` leaves to the parent. */}
          <span aria-hidden className="block aspect-29/20 sm:aspect-9/5" />
          <span
            aria-hidden
            className="from-member-ink/65 via-member-ink/10 absolute inset-0 bg-gradient-to-t to-transparent"
          />
          <span className="text-surface absolute inset-x-0 bottom-0 p-4 sm:p-8">
            <span className="text-h4-m sm:text-h3 md:text-h2 font-heading block max-w-2xl leading-tight font-bold uppercase">
              {lead.title}
            </span>
            {lead.summary ? (
              <span className="text-caption sm:text-body-sm mt-2 line-clamp-3 block max-w-2xl font-semibold">
                {lead.summary}
              </span>
            ) : null}
          </span>
        </Link>
      ) : null}

      <section aria-labelledby="recent-posts" className="space-y-10">
        <SectionHeading
          id="recent-posts"
          before={<PopperOrnament />}
          after={<PopperOrnament className="-scale-x-100" />}
        >
          Recent posts
        </SectionHeading>

        {posts === null ? (
          <p
            role="alert"
            className="border-member-border bg-member-tint text-body text-muted mx-4 rounded-lg border px-6 py-12 text-center lg:mx-10"
          >
            The family blog could not be reached. Try again in a moment.
          </p>
        ) : (
          <BlogFeed posts={posts} />
        )}
      </section>

      <FamilyTagline className="mt-4" />
    </div>
  );
}
