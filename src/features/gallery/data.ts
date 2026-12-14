import type { ImageSource } from "@/types/media";
import {
  aboutFamily,
  blogReunion,
  dashboardFamilyGathering,
  handover1,
  handover2,
  handover3,
  heroFamily,
  storyCircle,
} from "@/lib/images";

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

/* The sample albums, for fixture mode (no backend): the photographs the
   site already ships, with sample dates, places and names, so every card,
   album page and lightbox has something to show. */
const ALL_PHOTOS: Omit<AlbumPhoto, "id">[] = [
  {
    image: handover1,
    alt: "The family gathered at a handover celebration",
    date: "2025-12-20",
    event: "Year-end handover",
    location: "Kigali",
    tagged: ["Mukamana Esperance", "Habimana Jean"],
  },
  {
    image: handover2,
    alt: "Family elders seated together in white",
    date: "2025-12-20",
    event: "Fete celebration",
    location: "Kigali",
    tagged: ["Uwase Clarisse", "Mukasine Diane"],
  },
  {
    image: handover3,
    alt: "The torch carried at a remembrance gathering",
    date: "2025-04-07",
    event: "Kwibuka remembrance",
    location: "Nyanza",
    tagged: ["Niyonzima Eric"],
  },
  {
    image: blogReunion,
    alt: "The extended family beneath green balloons",
    date: "2025-08-16",
    event: "Family reunion",
    location: "Musanze",
    tagged: ["Bizimana Olivier", "Ingabire Aline", "Aganze"],
  },
  {
    image: aboutFamily,
    alt: "The family outside the family house",
    date: "2024-07-04",
    event: "Liberation Day visit",
    location: "Huye",
    tagged: ["Mukamana Esperance"],
  },
  {
    image: dashboardFamilyGathering,
    alt: "Young family members outside a brick school building",
    date: "2025-10-11",
    event: "Weekly family gathering",
    location: "Kigali",
    tagged: ["Aganze", "Bigwi"],
  },
  {
    image: heroFamily,
    alt: "Family members before a memorial flame",
    date: "2025-04-07",
    event: "Kwibuka remembrance",
    location: "Nyanza",
    tagged: ["Nshimiyimana Patrick", "Umutoni Sandrine"],
  },
  {
    image: storyCircle,
    alt: "Family members laughing over a selfie",
    date: "2025-10-11",
    event: "Weekly family gathering",
    location: "Kigali",
    tagged: ["Bigwi", "Aganze"],
  },
];

const photosFrom = (slug: string, start: number, count: number): AlbumPhoto[] =>
  Array.from({ length: count }, (_, index) => ({
    ...ALL_PHOTOS[(start + index) % ALL_PHOTOS.length]!,
    id: `${slug}-${index}`,
  }));

const album = (
  slug: string,
  title: string,
  start: number,
  count: number,
): Album => {
  const photos = photosFrom(slug, start, count);
  const cover = photos[0]!;
  return {
    ...cover,
    id: slug,
    slug,
    title,
    coverId: cover.id,
    takenOn: cover.date,
    photoCount: photos.length,
    photos,
    sample: true,
  };
};

export const FEATURED_ALBUMS: Album[] = [
  album("family-celebrations", "Family celebrations", 0, 6),
  album("fete-memories", "Fete memories", 1, 5),
  album("family-handovers", "Family handovers", 2, 7),
  album("reunion-moments", "Reunion moments", 3, 4),
  album("our-family-story", "Our family story", 4, 6),
  album("gathered-together", "Gathered together", 5, 8),
];

/** An album with a photograph to show: the only kind the gallery shows. */
export type ShownAlbum = Album & { image: ImageSource };

/** The albums the gallery shows, leaving out those with no photographs. */
export function shownAlbums(albums: Album[]): ShownAlbum[] {
  return albums.filter((album): album is ShownAlbum => album.image !== null);
}

export function albumBySlug(slug: string): Album | undefined {
  return FEATURED_ALBUMS.find((item) => item.slug === slug);
}

export interface Moment {
  title: string;
  poster: ImageSource;
  alt: string;
  /** A short reel; served from public/videos. */
  video: string;
  /** WebVTT captions for the reel. */
  captions: string;
  /** Running time, for the badge on the card. */
  duration: string;
}

/* TODO: the family's own video. Until the gallery API serves it, each moment
   is a short reel made from that gathering's photographs, so the player has
   something true to play. */
export const MOMENTS: Moment[] = [
  {
    title: "Weekly family gathering",
    poster: dashboardFamilyGathering,
    alt: "Family members gathered outside a brick school building",
    video: "/videos/weekly-gathering.webm",
    captions: "/videos/weekly-gathering.vtt",
    duration: "0:10",
  },
  {
    title: "The handover evening",
    poster: handover2,
    alt: "Family members celebrating a handover together",
    video: "/videos/handover-evening.webm",
    captions: "/videos/handover-evening.vtt",
    duration: "0:10",
  },
  {
    title: "Reunion day",
    poster: blogReunion,
    alt: "The extended family posing together at a reunion",
    video: "/videos/reunion-day.webm",
    captions: "/videos/reunion-day.vtt",
    duration: "0:10",
  },
];

/** "December 20, 2025" — en-US, like every other date on the site. The
    gallery was the one place reading them the other way round. */
export function formatPhotoDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
