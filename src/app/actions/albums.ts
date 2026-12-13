"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ROUTES } from "@/constants/routes";
import { albumBySlug, type Album } from "@/features/gallery/data";
import { albumFromRead } from "@/features/gallery/wire";
import {
  ALBUM_PHOTO_MAX_BYTES,
  ALBUM_PHOTO_TYPES,
} from "@/features/studio/photos";
import { apiAuth } from "@/lib/api-auth";
import { authMode } from "@/lib/auth-mode";
import { albumsService } from "@/services/albums.service";
import { ApiError } from "@/types/api";
import type { AlbumUpdate } from "@/types/wire";

/**
 * The studio's albums: make one, change its details or its cover, add and
 * remove photos one at a time, and delete it.
 *
 * > [!IMPORTANT]
 * > Public endpoints, like every server action. The backend allows only
 * > social media managers and administrators; the studio's own gate is a
 * > courtesy over that rule.
 *
 * In fixture mode nothing is stored, and every answer says so.
 */
/** `album` is the album as the backend now holds it; null in fixture mode,
    where nothing was stored and `message` says so. */
export type AlbumOutcome =
  | { ok: true; album: Album | null; message?: string }
  | { ok: false; message: string };

export type PhotoOutcome = { ok: true } | { ok: false; message: string };

const OFF = "The gallery is not connected on this site yet.";
const UNREACHABLE = "We could not reach the server. Try again in a moment.";
const SAMPLE = "This is the sample gallery, so nothing was stored.";

/* A backend id is a UUID; a sample album's is its slug. The backend checks
   the rest. */
const idSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/);
const slugSchema = z.string().trim().min(1).max(200);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null);

const detailsSchema = z.object({
  title: z.string().trim().min(1, "The album needs a title").max(200),
  place: optionalText(200),
  takenOn: z
    .string()
    .regex(/^(\d{4}-\d{2}-\d{2})?$/, "Choose a date, or leave it empty")
    .transform((value) => value || null),
  description: optionalText(2000),
});
export type AlbumDetails = z.input<typeof detailsSchema>;

const changesSchema = detailsSchema.partial().extend({
  coverId: idSchema.nullable().optional(),
});
export type AlbumChanges = z.input<typeof changesSchema>;

function refused(error: unknown): { ok: false; message: string } {
  if (!(error instanceof ApiError) || error.status === 0) {
    return { ok: false, message: UNREACHABLE };
  }
  if (error.code === "album_not_found") {
    return { ok: false, message: "That album is no longer in the gallery." };
  }
  const first = error.fields ? Object.values(error.fields)[0] : undefined;
  return { ok: false, message: first ?? error.message };
}

function changed(slug?: string) {
  revalidatePath(ROUTES.GALLERY);
  if (slug) revalidatePath(`${ROUTES.GALLERY}/${slug}`);
  revalidatePath(ROUTES.STUDIO_ALBUMS);
  revalidatePath(ROUTES.STUDIO);
}

function invalid(error: z.ZodError): { ok: false; message: string } {
  return {
    ok: false,
    message:
      error.issues[0]?.message ?? "Some of those details cannot be used.",
  };
}

/** The album as the studio's panel opens it, with every photograph. */
export async function openAlbum(slug: string): Promise<AlbumOutcome> {
  const page = slugSchema.safeParse(slug);
  if (!page.success)
    return { ok: false, message: "That album cannot be opened." };

  const mode = authMode();
  if (mode === "off") return { ok: false, message: OFF };
  if (mode === "fixture") {
    const found = albumBySlug(page.data);
    return found
      ? { ok: true, album: found }
      : { ok: false, message: "That album is no longer in the gallery." };
  }

  try {
    return {
      ok: true,
      album: albumFromRead(
        await albumsService.bySlug(page.data, await apiAuth()),
      ),
    };
  } catch (error) {
    return refused(error);
  }
}

export async function createAlbum(
  details: AlbumDetails,
): Promise<AlbumOutcome> {
  const parsed = detailsSchema.safeParse(details);
  if (!parsed.success) return invalid(parsed.error);
  const { title, place, takenOn, description } = parsed.data;

  const mode = authMode();
  if (mode === "off") return { ok: false, message: OFF };
  if (mode === "fixture") return { ok: true, album: null, message: SAMPLE };

  try {
    const album = await albumsService.create(
      { title, place, taken_on: takenOn, description },
      await apiAuth(),
    );
    changed();
    return { ok: true, album: albumFromRead(album) };
  } catch (error) {
    return refused(error);
  }
}

/** Only what changed is sent; null clears a place, a date or a description,
    and sets the cover back to the first photograph. */
export async function updateAlbum(
  albumId: string,
  changes: AlbumChanges,
): Promise<AlbumOutcome> {
  const id = idSchema.safeParse(albumId);
  if (!id.success)
    return { ok: false, message: "That album cannot be changed." };
  const parsed = changesSchema.safeParse(changes);
  if (!parsed.success) return invalid(parsed.error);

  const wire: AlbumUpdate = {};
  const { title, place, takenOn, description, coverId } = parsed.data;
  if (title !== undefined) wire.title = title;
  if (place !== undefined) wire.place = place;
  if (takenOn !== undefined) wire.taken_on = takenOn;
  if (description !== undefined) wire.description = description;
  if (coverId !== undefined) wire.cover_photo_id = coverId;

  const mode = authMode();
  if (mode === "off") return { ok: false, message: OFF };
  if (mode === "fixture") return { ok: true, album: null, message: SAMPLE };

  try {
    const album = await albumsService.update(id.data, wire, await apiAuth());
    changed(album.slug);
    return { ok: true, album: albumFromRead(album) };
  } catch (error) {
    if (error instanceof ApiError && error.code === "unknown_cover") {
      return {
        ok: false,
        message: "The cover has to be one of the album's own photographs.",
      };
    }
    return refused(error);
  }
}

export async function deleteAlbum(albumId: string): Promise<PhotoOutcome> {
  const id = idSchema.safeParse(albumId);
  if (!id.success)
    return { ok: false, message: "That album cannot be deleted." };

  const mode = authMode();
  if (mode === "off") return { ok: false, message: OFF };
  if (mode === "fixture") return { ok: true };

  try {
    await albumsService.remove(id.data, await apiAuth());
  } catch (error) {
    /* Already gone is what was asked for. */
    if (!(error instanceof ApiError && error.code === "album_not_found")) {
      return refused(error);
    }
  }
  changed();
  return { ok: true };
}

/** One photograph, in the form field `photo`. Checked again here: the
    browser's checks are a courtesy, and Vercel refuses a body over 4.5 MB
    before the backend ever sees it. */
export async function addAlbumPhoto(
  albumId: string,
  form: FormData,
): Promise<PhotoOutcome> {
  const id = idSchema.safeParse(albumId);
  if (!id.success)
    return { ok: false, message: "That album cannot take photographs." };
  const photo = form.get("photo");
  if (!(photo instanceof File) || photo.size === 0) {
    return { ok: false, message: "Choose a photograph first." };
  }
  if (!ALBUM_PHOTO_TYPES.includes(photo.type)) {
    return {
      ok: false,
      message: "Choose a JPEG, PNG, WebP or HEIC photograph.",
    };
  }
  if (photo.size > ALBUM_PHOTO_MAX_BYTES) {
    return { ok: false, message: "That photograph is over 4 MB." };
  }

  const mode = authMode();
  if (mode === "off") return { ok: false, message: OFF };
  if (mode === "fixture") return { ok: true };

  try {
    /* No revalidation here: that would render the whole page again for
       every photograph. `finishAlbumChanges` does it once, at the end. */
    await albumsService.addPhoto(id.data, photo, await apiAuth());
    return { ok: true };
  } catch (error) {
    if (error instanceof ApiError && error.code === "album_full") {
      return { ok: false, message: error.message };
    }
    return refused(error);
  }
}

export async function removeAlbumPhoto(
  albumId: string,
  photoId: string,
): Promise<PhotoOutcome> {
  const album = idSchema.safeParse(albumId);
  const photo = idSchema.safeParse(photoId);
  if (!album.success || !photo.success) {
    return { ok: false, message: "That photograph cannot be removed." };
  }

  const mode = authMode();
  if (mode === "off") return { ok: false, message: OFF };
  if (mode === "fixture") return { ok: true };

  try {
    await albumsService.removePhoto(album.data, photo.data, await apiAuth());
  } catch (error) {
    if (!(error instanceof ApiError && error.code === "photo_not_found")) {
      return refused(error);
    }
  }
  return { ok: true };
}

/** After photographs went in or out, one at a time: the gallery and the
    studio are shown fresh, once. */
export async function finishAlbumChanges(slug: string): Promise<PhotoOutcome> {
  const page = slugSchema.safeParse(slug);
  if (!page.success)
    return { ok: false, message: "That album cannot be refreshed." };
  if (authMode() === "backend") changed(page.data);
  return { ok: true };
}
