"use client";

import { useMemo, useState } from "react";
import { Photo as Image } from "@/components/ui/Photo";
import Link from "next/link";
import { Folder, Search, UserRound } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { CONTROL, Picker } from "@/components/ui/Picker";
import { ROUTES } from "@/constants/routes";
import { categoriesOf } from "@/features/blogs/data";
import { cn } from "@/lib/cn";
import type { BlogPost, PostCover } from "@/types/post";
import { entryDay } from "../archive";
import { draftHref, useDrafts } from "../drafts";

type Order = "newest" | "oldest";
type Status = "all" | "published" | "draft";

interface Entry {
  key: string;
  draft: boolean;
  title: string;
  summary: string;
  category: string | null;
  /** ISO: the post's date, or when the draft was last saved. */
  date: string | null;
  href: string;
  /** The story on the blog; drafts have none. */
  readHref: string | null;
  author: string | null;
  cover: PostCover | null;
}

function fromPost(post: BlogPost): Entry {
  return {
    key: `post-${post.slug}`,
    draft: false,
    title: post.title,
    summary: post.summary,
    category: post.category,
    date: post.publishedAt,
    href: `${ROUTES.STUDIO_POSTS}/${post.slug}/edit`,
    readHref: `${ROUTES.BLOGS}/${post.slug}`,
    author: post.author?.name ?? null,
    cover: post.cover,
  };
}

/**
 * The family's written record, newest first, one card to an entry: the
 * blog's published posts, and the drafts kept on this device.
 *
 * Only the drafts are marked, because a published post is the norm. The
 * title opens the editor; "Read it" opens the story as the family sees it.
 *
 * There is no selecting and deleting in bulk. Deleting a post takes it off
 * the blog for everybody and cannot be undone, so it is done one post at a
 * time, from the post itself, behind a confirmation.
 */
export function PostsArchive({ posts }: { posts: BlogPost[] | null }) {
  const drafts = useDrafts();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [status, setStatus] = useState<Status>("all");
  const [order, setOrder] = useState<Order>("newest");

  const entries = useMemo(
    () => [
      ...(drafts ?? []).map((draft): Entry => ({
        key: `draft-${draft.id}`,
        draft: true,
        title: draft.title.trim() || "Untitled draft",
        summary: draft.summary,
        category: draft.category.trim() || null,
        date: draft.savedAt,
        href: draftHref(draft.id),
        readHref: null,
        author: null,
        cover: null,
      })),
      ...(posts ?? []).map(fromPost),
    ],
    [drafts, posts],
  );

  const categories = useMemo(() => categoriesOf(entries), [entries]);

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const kept = entries.filter((entry) => {
      if (category !== "All" && entry.category !== category) return false;
      if (status === "draft" && !entry.draft) return false;
      if (status === "published" && entry.draft) return false;
      if (!needle) return true;
      return (
        entry.title.toLowerCase().includes(needle) ||
        entry.summary.toLowerCase().includes(needle)
      );
    });
    return [...kept].sort((a, b) => {
      const run = (a.date ?? "").localeCompare(b.date ?? "");
      return order === "newest" ? -run : run;
    });
  }, [entries, query, category, status, order]);

  const draftCount = drafts?.length ?? 0;

  return (
    <div className="flex flex-col gap-5">
      {posts === null ? (
        <p
          role="alert"
          className="border-member-border bg-member-panel text-body-sm text-member-ink rounded-md border px-5 py-4"
        >
          The family blog could not be reached, so its posts are not listed. The
          drafts on this device are.
        </p>
      ) : null}

      <div className="flex flex-col gap-3">
        <div>
          <label htmlFor="posts-search" className="sr-only">
            Search posts
          </label>
          <div className="relative">
            <Search
              aria-hidden
              className="text-muted pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2"
            />
            <input
              autoComplete="off"
              id="posts-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by title or summary"
              className={cn(CONTROL, "w-full pl-11")}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Picker
            id="posts-category"
            label="Filter by category"
            value={category}
            onChange={setCategory}
          >
            <option value="All">All categories</option>
            {categories.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Picker>

          <Picker
            id="posts-status"
            label="Filter by status"
            value={status}
            onChange={(next) => setStatus(next as Status)}
          >
            <option value="all">Any status</option>
            <option value="published">Published</option>
            <option value="draft">Drafts on this device</option>
          </Picker>

          <Picker
            id="posts-order"
            label="Order posts"
            value={order}
            onChange={(next) => setOrder(next as Order)}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </Picker>
        </div>
      </div>

      <p role="status" aria-live="polite" className="text-body-sm text-muted">
        {shown.length} of {entries.length} posts
        {draftCount > 0
          ? `, ${draftCount} draft${draftCount === 1 ? "" : "s"} on this device`
          : ""}
      </p>

      {shown.length === 0 ? (
        <div className="border-member-border bg-member-panel rounded-md border">
          {entries.length === 0 ? (
            <EmptyState
              title="Nothing written yet."
              description="A post you publish goes on the family blog. A draft stays on this device until then."
            />
          ) : (
            <EmptyState
              title="No posts match that."
              description="Try a different search, or clear the filters."
            />
          )}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {shown.map((entry) => {
            const day = entry.date ? entryDay(entry.date) : null;
            return (
              <li
                key={entry.key}
                className="border-member-border bg-surface hover:border-brand transition-fast rounded-md border"
              >
                <div className="flex items-center gap-4 p-4">
                  <p className="w-10 shrink-0 text-center leading-tight">
                    {day ? (
                      <>
                        <span className="text-h3-m text-member-ink block font-bold tabular-nums">
                          {day.day}
                        </span>
                        <span className="text-caption text-muted block tracking-widest uppercase">
                          {day.month}
                        </span>
                      </>
                    ) : (
                      <span className="text-caption text-muted">Undated</span>
                    )}
                  </p>

                  <div className="border-member-border min-w-0 flex-1 self-stretch border-l pl-5">
                    <Link
                      href={entry.href}
                      className="focus-visible:outline-brand group"
                    >
                      <span className="text-h4-m text-member-ink group-hover:text-brand transition-fast block text-balance">
                        {entry.title}
                      </span>
                    </Link>

                    <p className="text-body-sm text-muted mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5">
                      {entry.category ? (
                        <span className="flex items-center gap-1.5">
                          <Folder aria-hidden className="size-4" />
                          {entry.category}
                        </span>
                      ) : null}
                      {entry.author ? (
                        <span className="flex items-center gap-1.5">
                          <UserRound aria-hidden className="size-4" />
                          {entry.author}
                        </span>
                      ) : null}
                      {entry.draft ? (
                        <span className="text-caption bg-member-tint text-brand rounded-full px-2.5 py-1 font-semibold">
                          Draft on this device
                        </span>
                      ) : null}
                      {entry.readHref ? (
                        <Link
                          href={entry.readHref}
                          className="text-caption text-brand hover:text-brand-hover focus-visible:outline-brand font-semibold"
                        >
                          Read it
                          <span className="sr-only"> on the family blog</span>
                        </Link>
                      ) : null}
                    </p>
                  </div>

                  {entry.cover ? (
                    <Image
                      src={entry.cover.src}
                      alt=""
                      width={80}
                      height={80}
                      style={
                        entry.cover.position
                          ? { objectPosition: entry.cover.position }
                          : undefined
                      }
                      className="hidden size-20 shrink-0 rounded-md object-cover sm:block"
                    />
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
