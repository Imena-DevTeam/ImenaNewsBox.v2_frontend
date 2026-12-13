/* zod/mini: these schemas reach the browser, and the full zod does not
   tree-shake. See features/auth/schemas.ts. */
import * as z from "zod/mini";
import { RESOURCE_CATEGORIES } from "./categories";

/** The backend's own limits on a document. */
export const RESOURCE_LIMITS = { title: 200, description: 2000 } as const;

/**
 * The largest PDF this site sends. The backend takes 10 MB, but an upload
 * passes through the Next server, and on Vercel a request carries at most
 * 4.5 MB, form and all (the user's choice, 12 Dec 2026).
 */
export const DOCUMENT_MAX_BYTES = 4 * 1024 * 1024;

/** Why a file cannot be sent as a document, or null when it can. The
    backend reads the file itself to be sure it is a PDF. */
export function documentProblem(file: Blob & { name?: string }): string | null {
  const named = file.name?.toLowerCase().endsWith(".pdf") ?? false;
  if (file.type !== "application/pdf" && !named) return "Choose a PDF.";
  if (file.size > DOCUMENT_MAX_BYTES) return "That PDF is over 4 MB.";
  if (file.size === 0) return "That PDF is empty.";
  return null;
}

/** A document's details. The file travels beside them. */
export const resourceSchema = z.object({
  title: z
    .string()
    .check(
      z.trim(),
      z.minLength(1, "The document needs a title"),
      z.maxLength(
        RESOURCE_LIMITS.title,
        `Keep the title under ${RESOURCE_LIMITS.title} characters`,
      ),
    ),
  category: z.enum(RESOURCE_CATEGORIES, { error: "Choose a category" }),
  /* Empty means none. */
  description: z
    .string()
    .check(
      z.trim(),
      z.maxLength(
        RESOURCE_LIMITS.description,
        `Keep the description under ${RESOURCE_LIMITS.description} characters`,
      ),
    ),
  featured: z.boolean(),
});

export type ResourceValues = z.infer<typeof resourceSchema>;

/** The details that can change, for a correction. */
export const resourceChangesSchema = z.partial(resourceSchema);

export type ResourceChanges = z.infer<typeof resourceChangesSchema>;
