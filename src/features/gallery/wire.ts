import type { AlbumPhotoRead, AlbumRead, AlbumSummary } from "@/types/wire";
import type { Album, AlbumPhoto } from "./data";

/**
 * The backend's albums (`GET /albums`, `GET /albums/{slug}`) as the gallery
 * and the studio show them. Photos are public Cloudinary URLs, and every
 * gallery image is drawn with `fill`, so a URL is all they need.
 */

function photoFrom(
  photo: AlbumPhotoRead,
  album: Pick<AlbumSummary, "title" | "place" | "taken_on" | "created_at">,
  index: number,
): AlbumPhoto {
  return {
    id: photo.id,
    image: photo.url,
    alt: `${album.title}, photograph ${index + 1}`,
    date: album.taken_on ?? album.created_at.slice(0, 10),
    event: album.title,
    location: album.place ?? "",
    tagged: [],
  };
}

export function albumFromSummary(album: AlbumSummary): Album {
  return {
    id: album.id,
    slug: album.slug,
    title: album.title,
    image: album.cover?.url ?? null,
    alt: album.cover ? `${album.title}, the album's cover` : "",
    coverId: album.cover?.id ?? null,
    takenOn: album.taken_on ?? "",
    photoCount: album.photo_count,
    photos: [],
    date: album.taken_on ?? album.created_at.slice(0, 10),
    event: album.description ?? "",
    location: album.place ?? "",
    tagged: [],
    sample: false,
  };
}

export function albumFromRead(album: AlbumRead): Album {
  return {
    ...albumFromSummary(album),
    photos: album.photos.map((photo, index) => photoFrom(photo, album, index)),
  };
}
