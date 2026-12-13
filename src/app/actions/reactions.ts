"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ROUTES } from "@/constants/routes";
import {
  commentFromRead,
  commentSchema,
  type BlogComment,
} from "@/features/blogs/comments";
import { apiAuth } from "@/lib/api-auth";
import { authMode } from "@/lib/auth-mode";
import { getViewer } from "@/lib/viewer";
import { commentsService } from "@/services/comments.service";
import { postsService } from "@/services/posts.service";
import { ApiError } from "@/types/api";

/**
 * Liking a story, and its comments: write one, change your own, delete your
 * own (or anyone's, for a social media manager or an administrator).
 *
 * > [!IMPORTANT]
 * > Public endpoints, like every server action. Who may change or delete a
 * > comment is the backend's to decide (`not_owner`); the buttons the page
 * > shows are a courtesy over that rule.
 *
 * In fixture mode nothing is stored: a like is counted on the page, and a
 * comment is answered as if it were kept, and the page says it is a sample.
 */
export type LikeOutcome =
  | { ok: true; likes: number | null; likedByMe: boolean }
  | { ok: false; message: string };

export type CommentOutcome =
  { ok: true; comment: BlogComment } | { ok: false; message: string };

export type RemoveOutcome = { ok: true } | { ok: false; message: string };

const OFF = "The blog is not connected on this site yet.";
const UNREACHABLE = "We could not reach the server. Try again in a moment.";
const GONE_POST = "This story is no longer on the blog.";

/* A post's Sanity id, as the backend checks it. */
const postIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/);
const slugSchema = z.string().trim().min(1).max(200);
const commentIdSchema = z.string().uuid();

function refused(error: unknown): { ok: false; message: string } {
  if (!(error instanceof ApiError) || error.status === 0) {
    return { ok: false, message: UNREACHABLE };
  }
  if (error.code === "post_not_found") return { ok: false, message: GONE_POST };
  const first = error.fields ? Object.values(error.fields)[0] : undefined;
  return { ok: false, message: first ?? error.message };
}

/** The story, the blog and the dashboard all show the counts. */
function changed(slug: string) {
  revalidatePath(`${ROUTES.BLOGS}/${slug}`);
  revalidatePath(ROUTES.BLOGS);
  revalidatePath(ROUTES.DASHBOARD);
}

export async function setLike(
  postId: string,
  slug: string,
  liked: boolean,
): Promise<LikeOutcome> {
  const id = postIdSchema.safeParse(postId);
  const page = slugSchema.safeParse(slug);
  if (!id.success || !page.success || typeof liked !== "boolean") {
    return { ok: false, message: "That story cannot be liked." };
  }

  const mode = authMode();
  if (mode === "off") return { ok: false, message: OFF };
  if (mode === "fixture") return { ok: true, likes: null, likedByMe: liked };

  try {
    const auth = await apiAuth();
    const state = liked
      ? await postsService.like(id.data, auth)
      : await postsService.unlike(id.data, auth);
    changed(page.data);
    return { ok: true, likes: state.like_count, likedByMe: state.liked_by_me };
  } catch (error) {
    return refused(error);
  }
}

export async function addComment(
  postId: string,
  slug: string,
  body: string,
): Promise<CommentOutcome> {
  const id = postIdSchema.safeParse(postId);
  const page = slugSchema.safeParse(slug);
  if (!id.success || !page.success) {
    return { ok: false, message: "That story cannot be commented on." };
  }
  const words = commentSchema.safeParse({ body });
  if (!words.success) {
    return {
      ok: false,
      message: words.error.issues[0]?.message ?? "Check the comment",
    };
  }

  const mode = authMode();
  if (mode === "off") return { ok: false, message: OFF };
  if (mode === "fixture") {
    const viewer = await getViewer();
    if (!viewer) return { ok: false, message: OFF };
    return {
      ok: true,
      comment: {
        id: crypto.randomUUID(),
        authorId: viewer.id,
        author: viewer.person.name,
        subfamily: viewer.person.subfamily,
        postedAt: new Date().toISOString(),
        edited: false,
        body: words.data.body,
      },
    };
  }

  try {
    const comment = await commentsService.add(
      { post_id: id.data, body: words.data.body },
      await apiAuth(),
    );
    changed(page.data);
    return { ok: true, comment: commentFromRead(comment) };
  } catch (error) {
    return refused(error);
  }
}

export async function editComment(
  commentId: string,
  slug: string,
  body: string,
): Promise<CommentOutcome> {
  const id = commentIdSchema.safeParse(commentId);
  const page = slugSchema.safeParse(slug);
  const words = commentSchema.safeParse({ body });
  if (!id.success || !page.success) {
    return { ok: false, message: "That comment cannot be changed." };
  }
  if (!words.success) {
    return {
      ok: false,
      message: words.error.issues[0]?.message ?? "Check the comment",
    };
  }

  const mode = authMode();
  if (mode === "off") return { ok: false, message: OFF };
  if (mode === "fixture") {
    const viewer = await getViewer();
    if (!viewer) return { ok: false, message: OFF };
    return {
      ok: true,
      comment: {
        id: id.data,
        authorId: viewer.id,
        author: viewer.person.name,
        subfamily: viewer.person.subfamily,
        postedAt: new Date().toISOString(),
        edited: true,
        body: words.data.body,
      },
    };
  }

  try {
    const comment = await commentsService.update(
      id.data,
      { body: words.data.body },
      await apiAuth(),
    );
    changed(page.data);
    return { ok: true, comment: commentFromRead(comment) };
  } catch (error) {
    if (error instanceof ApiError && error.code === "comment_not_found") {
      return { ok: false, message: "That comment is no longer there." };
    }
    return refused(error);
  }
}

export async function deleteComment(
  commentId: string,
  slug: string,
): Promise<RemoveOutcome> {
  const id = commentIdSchema.safeParse(commentId);
  const page = slugSchema.safeParse(slug);
  if (!id.success || !page.success) {
    return { ok: false, message: "That comment cannot be deleted." };
  }

  const mode = authMode();
  if (mode === "off") return { ok: false, message: OFF };
  if (mode === "fixture") return { ok: true };

  try {
    await commentsService.remove(id.data, await apiAuth());
  } catch (error) {
    /* Already gone is what was asked for. */
    if (!(error instanceof ApiError && error.code === "comment_not_found")) {
      return refused(error);
    }
  }
  changed(page.data);
  return { ok: true };
}
