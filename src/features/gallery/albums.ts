import type { ImageSource } from "@/types/media";
import { formatDate } from "@/lib/dates";

/**
 * What an album is, and the small things every gallery page needs to read
 * one. Kept apart from `./data.ts`, which builds the sample albums when it
 * loads: a component that imported a helper from there carried the samples,
 * and their blur previews, into the browser with it.
 */

/** What the lightbox shows beside a photograph. */
export interface PhotoMeta {
  /** ISO date. */
  date: string;
  event: string;
  location: string;
  tagged: string[];
}

export interface AlbumPhoto extends PhotoMeta {
  id: string;
  image: ImageSource;
  alt: string;
}

/**
 * An album, as the gallery and the studio show it. `date` is the day it is
 * of (or the day it was made), `location` its place, and `event` its
 * description. A list's albums carry no `photos`, only `photoCount`; one
 * album opened carries them all.
 */
export interface Album extends PhotoMeta {
  id: string;
  slug: string;
  title: string;
  /** The card's photograph: the chosen cover, or else the first. Null for
      an album with none yet, which the gallery does not show. */
  image: ImageSource | null;
  alt: string;
  coverId: string | null;
  /** The day it is of, as chosen; empty when nobody said. `date` falls back
      to the day it was made, for showing. */
  takenOn: string;
  photoCount: number;
  photos: AlbumPhoto[];
  /** A sample album, in fixture mode, which says so. */
  sample: boolean;
}

/** An album with a photograph to show: the only kind the gallery shows. */
export type ShownAlbum = Album & { image: ImageSource };

/** The albums the gallery shows, leaving out those with no photographs. */
export function shownAlbums(albums: Album[]): ShownAlbum[] {
  return albums.filter((album): album is ShownAlbum => album.image !== null);
}

/** "December 20, 2025" — en-US, like every other date on the site. The
    gallery was the one place reading them the other way round. */
export function formatPhotoDate(iso: string): string {
  return formatDate(iso, "long");
}
