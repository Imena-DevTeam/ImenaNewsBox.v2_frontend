/* zod/mini: these schemas reach the browser, and the full zod does not
   tree-shake. See features/auth/schemas.ts. */
import * as z from "zod/mini";
import { fromMarkup } from "./markup";

/* What the blogger writes and arranges. These lived in features/admin until
   11 Nov 2026, when the studio took the work they validate. */

/** Create Album. The photographs themselves are handled by the dropzone. */
export const albumSchema = z.object({
  title: z.string().check(z.trim(), z.minLength(1, "The album needs a title")),
  /* Somewhere and sometime, because an album nobody can place is hard to
     find again once there are fifty of them. */
  place: z.string().check(z.trim(), z.minLength(1, "Where were these taken?")),
  takenOn: z.string().check(z.minLength(1, "When were these taken?")),
  description: z.union([
    z.optional(
      z
        .string()
        .check(
          z.trim(),
          z.maxLength(300, "Keep the description under 300 characters"),
        ),
    ),
    z.literal(""),
  ]),
});

export type AlbumValues = z.infer<typeof albumSchema>;

/** The backend's own limits on a post (`PostCreate`). */
export const POST_LIMITS = {
  title: 200,
  summary: 500,
  category: 100,
  blocks: 500,
  /** Characters in one paragraph, heading or list item. */
  blockText: 10_000,
} as const;

/** Post covers: what `POST /posts/images` takes. No HEIC: most browsers
    cannot show it, and Sanity keeps the file as it is. */
export const COVER_TYPES = ["image/jpeg", "image/png", "image/webp"];
/* 4 MB, not the backend's 5: the photograph goes through a server
   action, and on Vercel a request carries at most 4.5 MB. */
export const COVER_MAX_BYTES = 4 * 1024 * 1024;

/** Why a cover photograph cannot be used, or null when it can. */
export function coverProblem(file: Blob): string | null {
  if (!COVER_TYPES.includes(file.type)) {
    return "Use a JPEG, PNG or WebP photograph.";
  }
  if (file.size > COVER_MAX_BYTES) return "That photograph is over 4 MB.";
  return null;
}

/**
 * Write or edit a post. The body is the editor's words, which `fromMarkup`
 * turns into blocks; it is checked as the blocks it will become.
 */
export const postSchema = z.object({
  title: z
    .string()
    .check(
      z.trim(),
      z.minLength(1, "The post needs a title"),
      z.maxLength(
        POST_LIMITS.title,
        `Keep the title under ${POST_LIMITS.title} characters`,
      ),
    ),
  category: z
    .string()
    .check(
      z.trim(),
      z.minLength(1, "Give the post a category"),
      z.maxLength(
        POST_LIMITS.category,
        `Keep the category under ${POST_LIMITS.category} characters`,
      ),
    ),
  summary: z
    .string()
    .check(
      z.trim(),
      z.minLength(1, "Write a sentence for the card and the top of the story"),
      z.maxLength(
        POST_LIMITS.summary,
        `Keep the summary under ${POST_LIMITS.summary} characters`,
      ),
    ),
  body: z.string().check(
    z.superRefine((body, context) => {
      const blocks = fromMarkup(body);
      if (blocks.length === 0) {
        context.addIssue({
          code: "custom",
          message: "The post needs something to say",
        });
      } else if (blocks.length > POST_LIMITS.blocks) {
        context.addIssue({
          code: "custom",
          message: `A post holds at most ${POST_LIMITS.blocks} paragraphs, headings and list items`,
        });
      } else if (
        blocks.some((block) =>
          block.spans.some((span) => span.text.length > POST_LIMITS.blockText),
        )
      ) {
        context.addIssue({
          code: "custom",
          message: "One paragraph is too long: split it with a blank line",
        });
      }
    }),
  ),
  /* Empty means the day it is published. A date is not checked against
     today: a family story written up three weeks late is dated when it
     happened. */
  date: z
    .string()
    .check(
      z.regex(/^(\d{4}-\d{2}-\d{2})?$/, "Choose a date, or leave it empty"),
    ),
});

export type PostValues = z.infer<typeof postSchema>;

/** The fields of a post that can change, for a correction. */
export const postChangesSchema = z.partial(postSchema);

export type PostChanges = z.infer<typeof postChangesSchema>;
