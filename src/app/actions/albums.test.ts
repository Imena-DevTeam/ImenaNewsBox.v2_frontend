// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACCESS_COOKIE } from "@/lib/session";
import type { AlbumRead } from "@/types/wire";

const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePath(...args),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === ACCESS_COOKIE ? { name, value: "access-1" } : undefined,
  }),
  headers: async () => new Headers({ "user-agent": "Firefox 140" }),
}));

const {
  addAlbumPhoto,
  createAlbum,
  deleteAlbum,
  finishAlbumChanges,
  openAlbum,
  removeAlbumPhoto,
  updateAlbum,
} = await import("./albums");

const ALBUM = "0190a1b2-0000-7000-8000-00000000000a";
const PHOTO = "0190a1b2-0000-7000-8000-00000000000b";

const json = (body: unknown, status = 200) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
const refusal = (status: number, code: string, message: string) =>
  json({ error: { code, message } }, status);

const read = (changes: Partial<AlbumRead> = {}): AlbumRead => ({
  id: ALBUM,
  slug: "fete-2025",
  title: "Fête 2025",
  place: "Kigali",
  taken_on: "2025-12-20",
  description: null,
  cover: null,
  photo_count: 0,
  created_at: "2026-12-13T10:00:00Z",
  updated_at: "2026-12-13T10:00:00Z",
  photos: [],
  ...changes,
});

const photoForm = (bytes: number, type = "image/jpeg") => {
  const form = new FormData();
  form.append("photo", new File([new Uint8Array(bytes)], "a.jpg", { type }));
  return form;
};

let fetchMock: ReturnType<typeof vi.fn>;
const call = (index = 0) => {
  const [url, init] = fetchMock.mock.calls[index]! as [string, RequestInit];
  return {
    url: String(url),
    method: init.method,
    body:
      typeof init.body === "string"
        ? (JSON.parse(init.body) as unknown)
        : init.body,
  };
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  revalidatePath.mockReset();
});

describe("albums, against the backend", () => {
  beforeEach(() => {
    vi.stubEnv("API_URL", "http://api.test/api/v1");
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  it("makes an album in the backend's names, empty fields as null", async () => {
    fetchMock.mockResolvedValue(json(read(), 201));

    const outcome = await createAlbum({
      title: " Fête 2025 ",
      place: "Kigali",
      takenOn: "",
      description: "  ",
    });

    expect(call()).toMatchObject({
      url: "http://api.test/api/v1/albums",
      method: "POST",
      body: {
        title: "Fête 2025",
        place: "Kigali",
        taken_on: null,
        description: null,
      },
    });
    expect(outcome.ok && outcome.album?.slug).toBe("fete-2025");
    expect(revalidatePath).toHaveBeenCalledWith("/gallery");
  });

  it("refuses an album with no title before asking anybody", async () => {
    const outcome = await createAlbum({
      title: " ",
      place: "",
      takenOn: "",
      description: "",
    });
    expect(outcome).toEqual({ ok: false, message: "The album needs a title" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends only what changed, and the cover by its id", async () => {
    fetchMock.mockResolvedValue(json(read()));

    await updateAlbum(ALBUM, { place: "", coverId: PHOTO });

    expect(call()).toMatchObject({
      url: `http://api.test/api/v1/albums/${ALBUM}`,
      method: "PATCH",
      body: { place: null, cover_photo_id: PHOTO },
    });
  });

  it("says a cover from elsewhere cannot be the cover", async () => {
    fetchMock.mockResolvedValue(
      refusal(400, "unknown_cover", "The cover has to be one of its own."),
    );

    expect(await updateAlbum(ALBUM, { coverId: PHOTO })).toEqual({
      ok: false,
      message: "The cover has to be one of the album's own photographs.",
    });
  });

  it("counts an album that is already gone as deleted", async () => {
    fetchMock.mockResolvedValue(
      refusal(404, "album_not_found", "That album doesn't exist."),
    );
    expect(await deleteAlbum(ALBUM)).toEqual({ ok: true });
  });

  it("sends one photograph as the backend's `image` field", async () => {
    fetchMock.mockResolvedValue(
      json(
        {
          id: PHOTO,
          url: "https://res.cloudinary.com/x.jpg",
          width: 800,
          height: 600,
          created_at: "2026-12-13T10:00:00Z",
        },
        201,
      ),
    );

    expect(await addAlbumPhoto(ALBUM, photoForm(1000))).toEqual({ ok: true });

    const sent = call();
    expect(sent.url).toBe(`http://api.test/api/v1/albums/${ALBUM}/photos`);
    expect((sent.body as FormData).get("image")).toBeInstanceOf(File);
  });

  it("refuses a photograph over 4 MB, or not a photograph, before sending it", async () => {
    expect(await addAlbumPhoto(ALBUM, photoForm(4 * 1024 * 1024 + 1))).toEqual({
      ok: false,
      message: "That photograph is over 4 MB.",
    });
    expect(
      (await addAlbumPhoto(ALBUM, photoForm(10, "application/pdf"))).ok,
    ).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not render the pages again for each photograph", async () => {
    fetchMock.mockResolvedValue(
      json(
        {
          id: PHOTO,
          url: "https://res.cloudinary.com/x.jpg",
          width: 800,
          height: 600,
          created_at: "2026-12-13T10:00:00Z",
        },
        201,
      ),
    );
    await addAlbumPhoto(ALBUM, photoForm(10));
    expect(revalidatePath).not.toHaveBeenCalled();

    expect(await finishAlbumChanges("fete-2025")).toEqual({ ok: true });
    expect(revalidatePath).toHaveBeenCalledWith("/gallery/fete-2025");
  });

  it("says when an album is full", async () => {
    fetchMock.mockResolvedValue(
      refusal(
        409,
        "album_full",
        "An album holds at most 500 photos. Start another one.",
      ),
    );
    expect(await addAlbumPhoto(ALBUM, photoForm(10))).toEqual({
      ok: false,
      message: "An album holds at most 500 photos. Start another one.",
    });
  });

  it("takes a photograph out, and one already gone counts as out", async () => {
    fetchMock.mockResolvedValue(
      refusal(404, "photo_not_found", "That photo isn't in this album."),
    );
    expect(await removeAlbumPhoto(ALBUM, PHOTO)).toEqual({ ok: true });
    expect(call()).toMatchObject({
      url: `http://api.test/api/v1/albums/${ALBUM}/photos/${PHOTO}`,
      method: "DELETE",
    });
  });

  it("opens an album with its photographs", async () => {
    fetchMock.mockResolvedValue(
      json(
        read({
          photo_count: 1,
          photos: [
            {
              id: PHOTO,
              url: "https://res.cloudinary.com/x.jpg",
              width: 800,
              height: 600,
              created_at: "2026-12-13T10:00:00Z",
            },
          ],
        }),
      ),
    );

    const outcome = await openAlbum("fete-2025");

    expect(
      outcome.ok && outcome.album?.photos.map((photo) => photo.id),
    ).toEqual([PHOTO]);
  });

  it("refuses an id that is not one before asking anybody", async () => {
    expect((await deleteAlbum("../users")).ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("albums, in fixture mode", () => {
  beforeEach(() => {
    vi.stubEnv("API_URL", "");
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  it("stores nothing, and says so", async () => {
    const made = await createAlbum({
      title: "A",
      place: "",
      takenOn: "",
      description: "",
    });
    expect(made).toEqual({
      ok: true,
      album: null,
      message: "This is the sample gallery, so nothing was stored.",
    });
    expect((await openAlbum("family-celebrations")).ok).toBe(true);
    expect(await deleteAlbum("family-celebrations")).toEqual({ ok: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
