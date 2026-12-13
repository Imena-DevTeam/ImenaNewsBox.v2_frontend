/* zod/mini: these schemas reach the browser, and the full zod does not
   tree-shake. See features/auth/schemas.ts. */
import * as z from "zod/mini";
import type { CommentRead } from "@/types/wire";

/** One comment under a story, as the page shows it. */
export interface BlogComment {
  id: string;
  /** Who wrote it: what decides who may change or delete it. */
  authorId: string;
  author: string;
  subfamily?: string;
  photo?: string;
  /** ISO. */
  postedAt: string;
  /** Its words were changed after it was posted. */
  edited: boolean;
  body: string;
}

/** The backend's limit (`COMMENT_MAX_LENGTH`). */
export const COMMENT_MAX_LENGTH = 2000;

export const commentSchema = z.object({
  body: z
    .string()
    .check(
      z.trim(),
      z.minLength(1, "Write a few words first"),
      z.maxLength(COMMENT_MAX_LENGTH, "Keep it under 2,000 characters"),
    ),
});

/** HOPE, LIGHT and WIHOGORA, as the pages write them. */
function branch(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
}

export function commentFromRead(comment: CommentRead): BlogComment {
  return {
    id: comment.id,
    authorId: comment.author.id,
    author: comment.author.display_name,
    subfamily: branch(comment.author.sub_family.name),
    photo: comment.author.photo_url ?? undefined,
    postedAt: comment.created_at,
    /* A save a moment after posting is the same comment; only a change
       worth saying so about is "edited". */
    edited:
      Date.parse(comment.updated_at) - Date.parse(comment.created_at) > 1000,
    body: comment.body,
  };
}

const POOL: Pick<BlogComment, "author" | "subfamily" | "body">[] = [
  {
    author: "Muheto",
    subfamily: "Wihogora",
    body: "Reading this took me straight back to that afternoon. Thank you for writing it down.",
  },
  {
    author: "Bigwi",
    subfamily: "Light",
    body: "The photographs are lovely. Could we have the rest of them in the gallery?",
  },
  {
    author: "Shema",
    subfamily: "Hope",
    body: "This is exactly why we keep these stories. The younger ones need to read it.",
  },
  {
    author: "Ngabe",
    subfamily: "Wihogora",
    body: "So proud of everyone who made this happen.",
  },
];

/**
 * Sample comments, for fixture mode (no backend): the same for a story on
 * every visit, two or three from the pool, chosen by the slug so different
 * stories read differently.
 */
export function sampleComments(slug: string): BlogComment[] {
  const seed = [...slug].reduce((n, c) => n + c.charCodeAt(0), 0);
  const count = 2 + (seed % 2);
  return Array.from({ length: count }, (_, i) => {
    const pick = POOL[(seed + i) % POOL.length]!;
    return {
      ...pick,
      id: `${slug}-sample-${i}`,
      authorId: `sample-${(seed + i) % POOL.length}`,
      postedAt: new Date(Date.UTC(2026, 4, 2 + i * 3, 9)).toISOString(),
      edited: false,
    };
  });
}
