"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fromMarkup, toWireBody } from "@/features/studio/markup";
import {
  coverProblem,
  postChangesSchema,
  postSchema,
  type PostChanges,
} from "@/features/studio/schemas";
import { apiAuth } from "@/lib/api-auth";
import { authMode } from "@/lib/auth-mode";
import { postsService } from "@/services/posts.service";
import { ApiError } from "@/types/api";
import type { PostCreate, PostUpdate } from "@/types/wire";

/**
 * The family blog, written: publish a post, correct one, delete one.
 *
 * > [!IMPORTANT]
 * > These are **public endpoints**, like every server action. The backend
 * > decides who may write: social media managers and administrators, and
 * > nobody else. The studio's layout turning a member away is a courtesy
 * > over that rule.
 *
 * A post is written by its Sanity id, which never changes; its slug can.
 * Drafts never come here: they stay on the device until they are published.
 *
 * Fixture mode stores nothing and answers `slug: null`, and says so.
 */
export type PostField =
  "title" | "category" | "summary" | "body" | "date" | "cover";

export type PostOutcome =
  | { ok: true; message: string; slug: string | null }
  | {
      ok: false;
      message: string;
      fields?: Partial<Record<PostField, string>>;
    };

const OFF = "The blog is not connected on this site yet.";
const UNREACHABLE = "We could not reach the server. Try again in a moment.";
const SAMPLE = "This is a sample post, so nothing was stored.";
const GONE = "This post is not on the blog any more. It may have been deleted.";

/** The backend's names for the fields, as the editor calls them. */
const FIELD_OF: Record<string, PostField> = {
  title: "title",
  category: "category",
  summary: "summary",
  body: "body",
  published_at: "date",
  image_asset_id: "cover",
  image: "cover",
};

function refused(error: unknown): PostOutcome {
  if (!(error instanceof ApiError) || error.status === 0) {
    return { ok: false, message: UNREACHABLE };
  }
  switch (error.code) {
    case "slug_taken":
      return {
        ok: false,
        message: error.message,
        fields: {
          title:
            "Another post already has a title like this one. Change it a little.",
        },
      };
    case "unknown_image":
      return {
        ok: false,
        message: error.message,
        fields: { cover: "The photograph did not arrive. Choose it again." },
      };
    case "post_not_found":
      return { ok: false, message: GONE };
  }
  /* A 422 names what it objects to; put each on its field. */
  const fields: Partial<Record<PostField, string>> = {};
  for (const [where, said] of Object.entries(error.fields ?? {})) {
    const field = FIELD_OF[where.split(".")[0] ?? ""];
    if (field) fields[field] ??= said;
  }
  const first = Object.values(error.fields ?? {})[0];
  return Object.keys(fields).length
    ? { ok: false, message: "Some of the post could not be used.", fields }
    : { ok: false, message: first ?? error.message };
}

/** The list, every story, the dashboard and the search palette show posts. */
function changed() {
  revalidatePath("/", "layout");
}

/** A date from the editor, as a moment: midday UTC, so it is that day
    wherever the post is read. */
function moment(date: string): string {
  return `${date}T12:00:00.000Z`;
}

function text(form: FormData, name: string): string | undefined {
  const value = form.get(name);
  return typeof value === "string" ? value : undefined;
}

function coverOf(form: FormData): Blob | null {
  const cover = form.get("cover");
  return cover instanceof Blob && cover.size > 0 ? cover : null;
}

/** The schema's paths are the editor's own field names. The schemas are
    zod/mini, so their errors are the core type, not full zod's. */
function invalid(issues: z.core.$ZodError): PostOutcome {
  const fields: Partial<Record<PostField, string>> = {};
  for (const issue of issues.issues) {
    const field = issue.path[0];
    if (typeof field === "string") fields[field as PostField] ??= issue.message;
  }
  return { ok: false, message: "Some of the post could not be used.", fields };
}

/**
 * A new post, from a form holding `title`, `category`, `summary`, `body`,
 * `date` (YYYY-MM-DD or empty) and `cover`, the photograph. The photograph
 * goes to Sanity first; the post follows with its asset id.
 */
export async function publishPost(form: FormData): Promise<PostOutcome> {
  const parsed = postSchema.safeParse({
    title: text(form, "title"),
    category: text(form, "category"),
    summary: text(form, "summary"),
    body: text(form, "body"),
    date: text(form, "date") ?? "",
  });
  if (!parsed.success) return invalid(parsed.error);

  const cover = coverOf(form);
  if (!cover) {
    return {
      ok: false,
      message: "A post needs a cover photograph.",
      fields: { cover: "Choose a cover photograph before publishing." },
    };
  }
  const problem = coverProblem(cover);
  if (problem) {
    return { ok: false, message: problem, fields: { cover: problem } };
  }

  const mode = authMode();
  if (mode === "off") return { ok: false, message: OFF };
  if (mode === "fixture") return { ok: true, message: SAMPLE, slug: null };

  const values = parsed.data;
  try {
    const auth = await apiAuth();
    const image = await postsService.uploadImage(cover, auth);
    const post: PostCreate = {
      title: values.title,
      summary: values.summary,
      category: values.category,
      image_asset_id: image.asset_id,
      body: toWireBody(fromMarkup(values.body)),
      ...(values.date ? { published_at: moment(values.date) } : {}),
    };
    const created = await postsService.create(post, auth);
    changed();
    return {
      ok: true,
      message: `“${values.title}” is on the family blog.`,
      slug: created.slug ?? null,
    };
  } catch (error) {
    return refused(error);
  }
}

const postIdSchema = z.string().trim().min(1).max(128);

/**
 * A correction to a published post: the form holds only the fields that
 * changed, and `cover` when the photograph is replaced. Nothing can be
 * cleared, so a field that is sent is never empty.
 */
export async function savePost(
  postId: string,
  form: FormData,
): Promise<PostOutcome> {
  const id = postIdSchema.safeParse(postId);
  if (!id.success) return { ok: false, message: GONE };

  const sent: PostChanges = {};
  for (const name of [
    "title",
    "category",
    "summary",
    "body",
    "date",
  ] as const) {
    const value = text(form, name);
    if (value !== undefined) sent[name] = value;
  }
  const parsed = postChangesSchema.safeParse(sent);
  if (!parsed.success) return invalid(parsed.error);

  const cover = coverOf(form);
  const problem = cover ? coverProblem(cover) : null;
  if (problem) {
    return { ok: false, message: problem, fields: { cover: problem } };
  }

  const changes = parsed.data;
  const update: PostUpdate = {};
  if (changes.title !== undefined) update.title = changes.title;
  if (changes.category !== undefined) update.category = changes.category;
  if (changes.summary !== undefined) update.summary = changes.summary;
  if (changes.body !== undefined) {
    update.body = toWireBody(fromMarkup(changes.body));
  }
  /* An emptied date cannot clear the post's date: it keeps the one it has. */
  if (changes.date) update.published_at = moment(changes.date);
  if (Object.keys(update).length === 0 && !cover) {
    return { ok: true, message: "Nothing had changed.", slug: null };
  }

  const mode = authMode();
  if (mode === "off") return { ok: false, message: OFF };
  if (mode === "fixture") return { ok: true, message: SAMPLE, slug: null };

  try {
    const auth = await apiAuth();
    if (cover) {
      const image = await postsService.uploadImage(cover, auth);
      update.image_asset_id = image.asset_id;
    }
    const saved = await postsService.update(id.data, update, auth);
    changed();
    return {
      ok: true,
      message: "Your changes are on the family blog.",
      slug: saved.slug ?? null,
    };
  } catch (error) {
    return refused(error);
  }
}

/** Deletes a post from the blog. Its photograph stays in Sanity, unused. */
export async function deletePost(postId: string): Promise<PostOutcome> {
  const id = postIdSchema.safeParse(postId);
  if (!id.success) return { ok: false, message: GONE };

  const mode = authMode();
  if (mode === "off") return { ok: false, message: OFF };
  if (mode === "fixture") return { ok: true, message: SAMPLE, slug: null };

  try {
    await postsService.remove(id.data, await apiAuth());
  } catch (error) {
    /* Already gone is what was asked for. */
    if (!(error instanceof ApiError && error.code === "post_not_found")) {
      return refused(error);
    }
  }
  changed();
  return { ok: true, message: "The post was deleted.", slug: null };
}
