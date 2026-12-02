import { cache } from "react";
import { sampleArticle, samplePosts } from "@/features/blogs/data";
import { articleFromRead, postFromSummary } from "@/features/blogs/wire";
import { apiAuth } from "@/lib/api-auth";
import { authMode } from "@/lib/auth-mode";
import { postsService } from "@/services/posts.service";
import { ApiError } from "@/types/api";
import type { Article, BlogPost } from "@/types/post";

/**
 * The family blog (`GET /posts`), read on the server. **Server-only.**
 *
 * The backend caches its reads from Sanity, so walking the list costs it
 * little; `cache` makes it one walk per request however many parts of the
 * page ask.
 */

/** The backend's largest page. */
const PAGE_SIZE = 100;
const MAX_PAGES = 20;

/**
 * Every published post, newest first. Throws when the backend cannot be
 * asked: each reader decides what that means for its page.
 */
const allPosts = cache(async (): Promise<BlogPost[]> => {
  const mode = authMode();
  if (mode === "fixture") return samplePosts();
  if (mode === "off") return [];

  const auth = await apiAuth();
  const posts: BlogPost[] = [];
  let seen = 0;
  for (let page = 1; page <= MAX_PAGES; page++) {
    const batch = await postsService.list({ page, limit: PAGE_SIZE }, auth);
    seen += batch.items.length;
    posts.push(...batch.items.flatMap((item) => postFromSummary(item) ?? []));
    if (seen >= batch.total || batch.items.length < PAGE_SIZE) break;
  }
  return posts;
});

/** Every published post, or null when the backend cannot be asked, so the
    page says so rather than showing an empty blog. */
export const loadPosts = cache(async (): Promise<BlogPost[] | null> => {
  try {
    return await allPosts();
  } catch {
    return null;
  }
});

/**
 * One post with its words. Null when there is no such post: the backend
 * answers 404 `post_not_found`, and 422 for a slug that cannot be one. A
 * backend that cannot be reached is neither, so that throws, and the page's
 * error boundary says so.
 */
export const loadArticle = cache(
  async (slug: string): Promise<Article | null> => {
    const mode = authMode();
    if (mode === "fixture") return sampleArticle(slug);
    if (mode === "off") return null;

    try {
      return articleFromRead(
        await postsService.bySlug(slug, await apiAuth()),
        slug,
      );
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.status === 404 || error.status === 422)
      ) {
        return null;
      }
      throw error;
    }
  },
);
