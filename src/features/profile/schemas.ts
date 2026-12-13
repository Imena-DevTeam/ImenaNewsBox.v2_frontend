/* zod/mini: these schemas reach the browser, and the full zod does not
   tree-shake. See features/auth/schemas.ts. */
import * as z from "zod/mini";

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * What a member changes about themselves: the backend's `ProfileUpdate`.
 * Everything else on their account (family name, email, branch, promotion,
 * role) is an administrator's to change.
 */
export const profileSchema = z.object({
  fullName: z
    .string()
    .check(
      z.trim(),
      z.minLength(1, "Your name cannot be empty"),
      z.maxLength(100, "At most 100 characters"),
    ),
  bornOn: z
    .string()
    .check(
      z.refine(
        (iso) => !iso || (iso >= "1900-01-01" && iso <= today()),
        "A date between 1900 and today",
      ),
    ),
  bio: z.string(),
});

export type ProfileValues = z.infer<typeof profileSchema>;

/** Only what changed, as the action takes it. An empty birthday or bio
    clears it. */
export const profileChangesSchema = z.partial(
  z.object({
    fullName: z.string().check(z.trim(), z.minLength(1), z.maxLength(100)),
    bornOn: z.nullable(z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/))),
    bio: z.nullable(z.string()),
  }),
);

export type ProfileChanges = z.infer<typeof profileChangesSchema>;

/** The backend's rule for a profile photo, checked before it is sent. It
    checks the content itself, so this is only a courtesy. */
export const PHOTO_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
];
/* 4 MB, not the backend's 5: the photograph goes through a server
   action, and on Vercel a request carries at most 4.5 MB. */
export const PHOTO_MAX_BYTES = 4 * 1024 * 1024;

export const codeSchema = z
  .string()
  .check(z.regex(/^\d{5}$/, "Enter all five digits"));
