import type { AlbumPhoto, Album } from "./albums";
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

export {
  formatPhotoDate,
  shownAlbums,
  type Album,
  type AlbumPhoto,
  type PhotoMeta,
  type ShownAlbum,
} from "./albums";
export { MOMENTS, type Moment } from "./moments";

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

export function albumBySlug(slug: string): Album | undefined {
  return FEATURED_ALBUMS.find((item) => item.slug === slug);
}
