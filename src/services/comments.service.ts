import type { ApiAuth } from "@/lib/api-auth";
import { api } from "@/lib/api-client";
import type { Paginated } from "@/types/api";
import type { CommentCreate, CommentRead, CommentUpdate } from "@/types/wire";
import { ENDPOINTS } from "./endpoints";

/**
 * Comments on the family blog's posts, kept by the backend beside them and
 * keyed by the post's Sanity id. Oldest first: a conversation reads from the
 * top. Only its author changes a comment; its author, social media managers
 * and administrators delete it.
 */
export const commentsService = {
  list: (postId: string, page: number, limit: number, auth: ApiAuth) =>
    api.get<Paginated<CommentRead>>(ENDPOINTS.comments.list, {
      ...auth,
      query: { post_id: postId, page, limit },
    }),

  add: (comment: CommentCreate, auth: ApiAuth) =>
    api.post<CommentRead>(ENDPOINTS.comments.list, comment, auth),

  update: (commentId: string, changes: CommentUpdate, auth: ApiAuth) =>
    api.patch<CommentRead>(ENDPOINTS.comments.one(commentId), changes, auth),

  remove: (commentId: string, auth: ApiAuth) =>
    api.delete<void>(ENDPOINTS.comments.one(commentId), auth),
};
