import { describe, expect, it } from "vitest";
import type { AlbumRead } from "@/types/wire";
import { albumFromRead, albumFromSummary } from "./wire";

const album: AlbumRead = {
  id: "a-1",
  slug: "fete-2025",
  title: "Fête 2025",
  place: null,
  taken_on: null,
  description: null,
  cover: {
    id: "p-2",
    url: "https://res.cloudinary.com/demo/p2.jpg",
    width: 800,
    height: 600,
    created_at: "2026-12-13T10:00:00Z",
  },
  photo_count: 2,
  created_at: "2026-12-13T10:00:00Z",
  updated_at: "2026-12-13T10:00:00Z",
  photos: [
    {
      id: "p-1",
      url: "https://res.cloudinary.com/demo/p1.jpg",
      width: 800,
      height: 600,
      created_at: "2026-12-13T10:00:00Z",
    },
    {
      id: "p-2",
      url: "https://res.cloudinary.com/demo/p2.jpg",
      width: 800,
      height: 600,
      created_at: "2026-12-13T10:00:00Z",
    },
  ],
};

describe("albums from the backend", () => {
  it("reads a listed album, its cover and its count", () => {
    expect(albumFromSummary(album)).toMatchObject({
      id: "a-1",
      slug: "fete-2025",
      image: "https://res.cloudinary.com/demo/p2.jpg",
      coverId: "p-2",
      photoCount: 2,
      photos: [],
      location: "",
      sample: false,
    });
  });

  it("shows an undated album on the day it was made, but leaves its own date empty", () => {
    const read = albumFromSummary(album);
    expect(read.date).toBe("2026-12-13");
    expect(read.takenOn).toBe("");
  });

  it("has no picture for an album with no photographs", () => {
    expect(
      albumFromSummary({ ...album, cover: null, photo_count: 0 }).image,
    ).toBeNull();
  });

  it("reads an opened album's photographs in order, each named", () => {
    const read = albumFromRead(album);
    expect(read.photos.map((photo) => photo.id)).toEqual(["p-1", "p-2"]);
    expect(read.photos[0]!.alt).toBe("Fête 2025, photograph 1");
  });
});
