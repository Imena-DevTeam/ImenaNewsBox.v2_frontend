"use client";

import { useMemo, useState } from "react";
import { NotebookPen } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import type { BlogPost } from "@/types/post";
import { BlogCard } from "./BlogCard";

const ALL = "All";

/** The categories the posts are in, A to Z. A category is free text, so the
    row is whatever the writers have used, not a fixed list. */
export function categoriesOf(posts: BlogPost[]): string[] {
  const names = new Set(
    posts.flatMap((post) => (post.category ? [post.category] : [])),
  );
  return [...names].sort((a, b) => a.localeCompare(b));
}

/**
 * The category row and the stories under it: the only part of the blogs
 * page that needs the browser, for the one piece of state deciding which
 * category is open.
 */
export function BlogFeed({ posts: all }: { posts: BlogPost[] }) {
  const [category, setCategory] = useState(ALL);
  const categories = useMemo(() => [ALL, ...categoriesOf(all)], [all]);

  const posts = useMemo(
    () =>
      category === ALL ? all : all.filter((post) => post.category === category),
    [all, category],
  );

  if (all.length === 0) {
    return (
      <div className="border-member-border bg-member-tint mx-4 mt-8 rounded-lg border px-6 py-14 text-center lg:mx-10">
        <span className="bg-surface text-brand shadow-menu rounded-pill mx-auto grid size-14 place-items-center">
          <NotebookPen aria-hidden className="size-6" />
        </span>
        <p className="text-h4-m md:text-h4 text-member-ink mt-5">
          No stories yet
        </p>
        <p className="text-body-sm text-muted mx-auto mt-2 max-w-sm">
          Nobody has published one so far.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="mt-6 px-4 lg:px-10">
        <div
          role="group"
          aria-labelledby="blog-categories"
          className="flex flex-wrap items-center gap-2.5"
        >
          <span
            id="blog-categories"
            className="bg-brand inline-flex min-h-9 items-center gap-2 rounded-full px-5 py-1.5 text-sm font-semibold text-white shadow-xs"
          >
            Categories
            <span aria-hidden="true">&rarr;</span>
          </span>
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              aria-pressed={category === item}
              className={cn(
                "rounded-pill min-h-9 px-4 py-1.5 text-sm font-semibold transition-colors duration-150",
                category === item
                  ? "bg-brand text-surface shadow-xs"
                  : "bg-brand/10 text-brand hover:bg-brand/15",
              )}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {posts.length === 0 ? (
        <div className="border-member-border bg-member-tint mx-4 mt-8 rounded-lg border px-6 py-14 text-center lg:mx-10">
          <span className="bg-surface text-brand shadow-menu rounded-pill mx-auto grid size-14 place-items-center">
            <NotebookPen aria-hidden className="size-6" />
          </span>
          <p className="text-h4-m md:text-h4 text-member-ink mt-5">
            No {category.toLowerCase()} stories yet
          </p>
          <p className="text-body-sm text-muted mx-auto mt-2 max-w-sm">
            Nobody has written one up so far. The rest of the family&rsquo;s
            stories are a click away.
          </p>
          <Button
            variant="brand"
            size="sm"
            className="mt-6"
            onClick={() => setCategory(ALL)}
          >
            View all stories
          </Button>
        </div>
      ) : (
        /* A short result is centred rather than left hanging in the first
           columns of a three-column grid. */
        <div
          className={cn(
            "mx-auto mt-8 grid gap-6 px-4 sm:grid-cols-2 lg:px-10",
            posts.length >= 3 && "lg:grid-cols-3",
            posts.length === 2 && "max-w-4xl",
            posts.length === 1 && "max-w-md sm:grid-cols-1",
          )}
        >
          {posts.map((post) => (
            <BlogCard key={post.slug} post={post} />
          ))}
        </div>
      )}
    </>
  );
}
