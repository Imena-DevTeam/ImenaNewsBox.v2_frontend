import type { ApiAuth } from "@/lib/api-auth";
import { api } from "@/lib/api-client";
import { FILE_TIMEOUT_MS } from "@/lib/env";
import type { ListQuery, Paginated } from "@/types/api";
import type {
  AlbumCreate,
  AlbumPhotoRead,
  AlbumRead,
  AlbumSummary,
  AlbumUpdate,
} from "@/types/wire";
import { ENDPOINTS } from "./endpoints";

/**
 * The family's photo albums. Every member reads them; social media managers
 * and administrators make them and add or remove photos, one at a time.
 *
 * A photo goes through this site's server to the backend, so it is refused
 * above 4 MB before it is sent (Vercel carries 4.5 MB a request); the
 * backend stores it as a JPEG of at most 2048px a side.
 */
export const albumsService = {
  list: (query: ListQuery, auth: ApiAuth) =>
    api.get<Paginated<AlbumSummary>>(ENDPOINTS.albums.list, { ...auth, query }),

  bySlug: (slug: string, auth: ApiAuth) =>
    api.get<AlbumRead>(ENDPOINTS.albums.bySlug(slug), auth),

  create: (album: AlbumCreate, auth: ApiAuth) =>
    api.post<AlbumRead>(ENDPOINTS.albums.list, album, auth),

  update: (albumId: string, changes: AlbumUpdate, auth: ApiAuth) =>
    api.patch<AlbumRead>(ENDPOINTS.albums.byId(albumId), changes, auth),

  remove: (albumId: string, auth: ApiAuth) =>
    api.delete<void>(ENDPOINTS.albums.byId(albumId), auth),

  addPhoto: (albumId: string, image: Blob, auth: ApiAuth) => {
    const form = new FormData();
    form.append("image", image);
    return api.post<AlbumPhotoRead>(ENDPOINTS.albums.photos(albumId), form, {
      ...auth,
      timeoutMs: FILE_TIMEOUT_MS,
    });
  },

  removePhoto: (albumId: string, photoId: string, auth: ApiAuth) =>
    api.delete<void>(ENDPOINTS.albums.photo(albumId, photoId), auth),
};
