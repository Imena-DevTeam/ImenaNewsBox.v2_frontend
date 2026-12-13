import { cache } from "react";
import {
  commentFromRead,
  sampleComments,
  type BlogComment,
} from "@/features/blogs/comments";
import { apiAuth } from "@/lib/api-auth";
import { authMode } from "@/lib/auth-mode";
import { commentsService } from "@/services/comments.service";
import type { Article } from "@/types/post";

/** The backend's largest page, and enough pages for any family story. */
const PAGE_SIZE = 100;
const MAX_PAGES = 10;

/**
 * A story's comments, oldest first (`GET /comments?post_id=`). **Server-only.**
 *
 * Null when the backend cannot be asked: the story still opens, and its
 * comments say they could not be loaded, rather than the whole page failing
 * over the part under the story.
 */
export const loadComments = cache(
  async (
    article: Pick<Article, "id" | "slug" | "sample">,
  ): Promise<BlogComment[] | null> => {
    const mode = authMode();
    if (mode === "off") return [];
    if (mode === "fixture" || article.sample) {
      return sampleComments(article.slug);
    }

    try {
      const auth = await apiAuth();
      const comments: BlogComment[] = [];
      for (let page = 1; page <= MAX_PAGES; page++) {
        const batch = await commentsService.list(
          article.id,
          page,
          PAGE_SIZE,
          auth,
        );
        comments.push(...batch.items.map(commentFromRead));
        if (comments.length >= batch.total || batch.items.length < PAGE_SIZE) {
          break;
        }
      }
      return comments;
    } catch {
      return null;
    }
  },
);
