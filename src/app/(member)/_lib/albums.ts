import { cache } from "react";
import {
  FEATURED_ALBUMS,
  albumBySlug,
  type Album,
} from "@/features/gallery/data";
import { albumFromRead, albumFromSummary } from "@/features/gallery/wire";
import { apiAuth } from "@/lib/api-auth";
import { authMode } from "@/lib/auth-mode";
import { albumsService } from "@/services/albums.service";
import { ApiError } from "@/types/api";

/**
 * The family's albums (`GET /albums`), read on the server. **Server-only.**
 */

/** The backend's largest page. */
const PAGE_SIZE = 100;
const MAX_PAGES = 20;

/**
 * Every album, newest first, with its cover and photo count but not its
 * photos. Null when the backend cannot be asked, so a page says so rather
 * than showing an empty gallery.
 */
export const loadAlbums = cache(async (): Promise<Album[] | null> => {
  const mode = authMode();
  if (mode === "fixture") return FEATURED_ALBUMS;
  if (mode === "off") return [];

  try {
    const auth = await apiAuth();
    const albums: Album[] = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const batch = await albumsService.list({ page, limit: PAGE_SIZE }, auth);
      albums.push(...batch.items.map(albumFromSummary));
      if (albums.length >= batch.total || batch.items.length < PAGE_SIZE) {
        break;
      }
    }
    return albums;
  } catch {
    return null;
  }
});

/**
 * One album with its photos. Null when there is no such album (404, and 422
 * for a slug that cannot be one). A backend that cannot be reached is
 * neither, so that throws, and the page's error boundary says so.
 */
export const loadAlbum = cache(async (slug: string): Promise<Album | null> => {
  const mode = authMode();
  if (mode === "fixture") return albumBySlug(slug) ?? null;
  if (mode === "off") return null;

  try {
    return albumFromRead(await albumsService.bySlug(slug, await apiAuth()));
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 404 || error.status === 422)
    ) {
      return null;
    }
    throw error;
  }
});
