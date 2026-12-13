"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ROUTES } from "@/constants/routes";
import {
  documentProblem,
  resourceChangesSchema,
  resourceSchema,
  type ResourceChanges,
} from "@/features/resources/schemas";
import type { FamilyDocument } from "@/features/resources/types";
import { documentFromRead } from "@/features/resources/wire";
import { apiAuth } from "@/lib/api-auth";
import { authMode } from "@/lib/auth-mode";
import { resourcesService } from "@/services/resources.service";
import { ApiError } from "@/types/api";
import type { ResourceUpdate } from "@/types/wire";

/**
 * The family's documents, written: upload one, correct one, delete one.
 *
 * > [!IMPORTANT]
 * > These are **public endpoints**, like every server action. The backend
 * > decides who may write: social media managers and administrators. The
 * > studio's layout turning a member away is a courtesy over that rule.
 *
 * Fixture mode stores nothing, answers `document: null`, and says so.
 */
export type ResourceField =
  "title" | "category" | "description" | "featured" | "file";

export type ResourceOutcome =
  | { ok: true; message: string; document: FamilyDocument | null }
  | {
      ok: false;
      message: string;
      fields?: Partial<Record<ResourceField, string>>;
    };

const OFF = "Documents are not connected on this site yet.";
const UNREACHABLE = "We could not reach the server. Try again in a moment.";
const SAMPLE = "This is a sample document, so nothing was stored.";
const GONE = "This document is not in the archive any more.";

function refused(error: unknown): ResourceOutcome {
  if (!(error instanceof ApiError) || error.status === 0) {
    return { ok: false, message: UNREACHABLE };
  }
  switch (error.code) {
    case "unsupported_document":
      return {
        ok: false,
        message: error.message,
        fields: { file: "This file is not a PDF the archive can keep." },
      };
    case "document_too_large":
      return {
        ok: false,
        message: error.message,
        fields: { file: error.message },
      };
    case "resource_not_found":
      return { ok: false, message: GONE };
  }
  const fields: Partial<Record<ResourceField, string>> = {};
  for (const [where, said] of Object.entries(error.fields ?? {})) {
    const field = where.split(".")[0];
    if (
      field === "title" ||
      field === "category" ||
      field === "description" ||
      field === "featured" ||
      field === "file"
    ) {
      fields[field] ??= said;
    }
  }
  return Object.keys(fields).length
    ? { ok: false, message: "Some of the details could not be used.", fields }
    : { ok: false, message: error.message };
}

/** The schemas are zod/mini, so their errors are the core type. */
function invalid(issues: z.core.$ZodError): ResourceOutcome {
  const fields: Partial<Record<ResourceField, string>> = {};
  for (const issue of issues.issues) {
    const field = issue.path[0];
    if (typeof field === "string") {
      fields[field as ResourceField] ??= issue.message;
    }
  }
  return {
    ok: false,
    message: "Some of the details could not be used.",
    fields,
  };
}

/** The reading page and the studio's list both show the documents. */
function changed() {
  revalidatePath(ROUTES.RESOURCES);
  revalidatePath(ROUTES.STUDIO_RESOURCES);
}

function text(form: FormData, name: string): string | undefined {
  const value = form.get(name);
  return typeof value === "string" ? value : undefined;
}

function flag(form: FormData, name: string): boolean | undefined {
  const value = text(form, name);
  return value === undefined ? undefined : value === "true";
}

function fileOf(form: FormData): File | null {
  const file = form.get("file");
  return file instanceof File && file.size > 0 ? file : null;
}

/**
 * A new document, from a form holding `file` (the PDF), `title`,
 * `category`, `description` (may be empty) and `featured` ("true" or not).
 */
export async function uploadDocument(form: FormData): Promise<ResourceOutcome> {
  const parsed = resourceSchema.safeParse({
    title: text(form, "title"),
    category: text(form, "category"),
    description: text(form, "description") ?? "",
    featured: flag(form, "featured") ?? false,
  });
  if (!parsed.success) return invalid(parsed.error);

  const file = fileOf(form);
  if (!file) {
    return {
      ok: false,
      message: "Choose the PDF to upload.",
      fields: { file: "Choose the PDF to upload." },
    };
  }
  const problem = documentProblem(file);
  if (problem)
    return { ok: false, message: problem, fields: { file: problem } };

  const mode = authMode();
  if (mode === "off") return { ok: false, message: OFF };
  if (mode === "fixture") return { ok: true, message: SAMPLE, document: null };

  const values = parsed.data;
  try {
    const created = await resourcesService.upload(
      {
        file,
        fileName: file.name,
        title: values.title,
        category: values.category,
        description: values.description || undefined,
        featured: values.featured,
      },
      await apiAuth(),
    );
    changed();
    return {
      ok: true,
      message: `“${values.title}” is in the family archive.`,
      document: documentFromRead(created),
    };
  } catch (error) {
    return refused(error);
  }
}

const idSchema = z.string().trim().min(1).max(64);

/**
 * A correction: the form holds only the details that changed, and `file`
 * when the PDF is replaced. The file goes first, so a refused file changes
 * nothing; an emptied description clears it.
 */
export async function saveDocument(
  documentId: string,
  form: FormData,
): Promise<ResourceOutcome> {
  const id = idSchema.safeParse(documentId);
  if (!id.success) return { ok: false, message: GONE };

  const sent: ResourceChanges = {};
  const title = text(form, "title");
  const category = text(form, "category");
  const description = text(form, "description");
  const featured = flag(form, "featured");
  if (title !== undefined) sent.title = title;
  if (category !== undefined) {
    sent.category = category as ResourceChanges["category"];
  }
  if (description !== undefined) sent.description = description;
  if (featured !== undefined) sent.featured = featured;
  const parsed = resourceChangesSchema.safeParse(sent);
  if (!parsed.success) return invalid(parsed.error);

  const file = fileOf(form);
  const problem = file ? documentProblem(file) : null;
  if (problem)
    return { ok: false, message: problem, fields: { file: problem } };

  const changes = parsed.data;
  const update: ResourceUpdate = {};
  if (changes.title !== undefined) update.title = changes.title;
  if (changes.category !== undefined) update.category = changes.category;
  if (changes.description !== undefined) {
    update.description = changes.description || null;
  }
  if (changes.featured !== undefined) update.featured = changes.featured;
  if (Object.keys(update).length === 0 && !file) {
    return { ok: true, message: "Nothing had changed.", document: null };
  }

  const mode = authMode();
  if (mode === "off") return { ok: false, message: OFF };
  if (mode === "fixture") return { ok: true, message: SAMPLE, document: null };

  let saved = null;
  try {
    const auth = await apiAuth();
    if (file) {
      saved = await resourcesService.replaceFile(
        id.data,
        file,
        file.name,
        auth,
      );
    }
    if (Object.keys(update).length > 0) {
      saved = await resourcesService.update(id.data, update, auth);
    }
    changed();
    return {
      ok: true,
      message: "Your changes are in the family archive.",
      document: saved ? documentFromRead(saved) : null,
    };
  } catch (error) {
    const outcome = refused(error);
    /* The new file was kept before the details were refused: say so, or
       the writer would send it again. */
    if (saved && !outcome.ok) {
      changed();
      return {
        ...outcome,
        message: `The new PDF is in the archive, but the details were not saved. ${outcome.message}`,
      };
    }
    return outcome;
  }
}

/** Deletes a document and its file. It cannot be undone. */
export async function deleteDocument(
  documentId: string,
): Promise<ResourceOutcome> {
  const id = idSchema.safeParse(documentId);
  if (!id.success) return { ok: false, message: GONE };

  const mode = authMode();
  if (mode === "off") return { ok: false, message: OFF };
  if (mode === "fixture") return { ok: true, message: SAMPLE, document: null };

  try {
    await resourcesService.remove(id.data, await apiAuth());
  } catch (error) {
    /* Already gone is what was asked for. */
    if (!(error instanceof ApiError && error.code === "resource_not_found")) {
      return refused(error);
    }
  }
  changed();
  return { ok: true, message: "The document was deleted.", document: null };
}
