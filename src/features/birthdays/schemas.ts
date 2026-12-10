/* zod/mini: these schemas reach the browser, and the full zod does not
   tree-shake. See features/auth/schemas.ts. */
import * as z from "zod/mini";

/** The backend takes up to 2000 characters. A wish is a few lines, so the
    dialog stops well before that. */
export const WISH_MAX_LENGTH = 500;

export const wishMessageSchema = z
  .string()
  .check(
    z.trim(),
    z.minLength(1, "Write a few words first"),
    z.maxLength(WISH_MAX_LENGTH, `At most ${WISH_MAX_LENGTH} characters`),
  );
