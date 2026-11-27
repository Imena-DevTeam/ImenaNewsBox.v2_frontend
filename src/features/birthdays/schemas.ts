import * as z from "zod";

/** The backend takes up to 2000 characters. A wish is a few lines, so the
    dialog stops well before that. */
export const WISH_MAX_LENGTH = 500;

export const wishMessageSchema = z
  .string()
  .trim()
  .min(1, "Write a few words first")
  .max(WISH_MAX_LENGTH, `At most ${WISH_MAX_LENGTH} characters`);
