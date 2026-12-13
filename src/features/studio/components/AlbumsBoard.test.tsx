import { ToastProvider } from "@/components/ui/Toaster";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { FEATURED_ALBUMS, type Album } from "@/features/gallery/data";
import { AlbumsBoard } from "./AlbumsBoard";

const actions = vi.hoisted(() => ({
  openAlbum: vi.fn(),
  updateAlbum: vi.fn(),
  deleteAlbum: vi.fn(),
  addAlbumPhoto: vi.fn(),
  removeAlbumPhoto: vi.fn(),
  createAlbum: vi.fn(),
  finishAlbumChanges: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/app/actions/albums", () => actions);

afterEach(() => {
  for (const action of Object.values(actions)) action.mockReset();
  actions.finishAlbumChanges.mockResolvedValue({ ok: true });
});

/* The list as the backend sends it: covers and counts, no photographs. */
const listed: Album[] = FEATURED_ALBUMS.map((album) => ({
  ...album,
  photos: [],
  sample: false,
}));
const full = (slug: string): Album => ({
  ...FEATURED_ALBUMS.find((album) => album.slug === slug)!,
  sample: false,
});

/* The status line, then whatever the toast is saying about the last action. */
const status = () =>
  `${screen.getByRole("status").textContent ?? ""} ${
    document.querySelector("[data-toaster]")?.textContent ?? ""
  }`;

const cards = () => screen.getAllByRole("listitem").length;

const titles = () =>
  screen.getAllByRole("heading", { level: 3 }).map((one) => one.textContent);

function show(albums: Album[] = listed, opened?: Album) {
  render(<AlbumsBoard albums={albums} opened={opened} />, {
    wrapper: ToastProvider,
  });
}

/** Opens the first card's album, as the server answers it. */
async function editFirst() {
  const slug = titles()[0] && listed.find((a) => a.title === titles()[0])!.slug;
  actions.openAlbum.mockResolvedValue({ ok: true, album: full(slug!) });
  fireEvent.click(
    within(screen.getAllByRole("listitem")[0]!).getByText("Edit"),
  );
  await waitFor(() =>
    expect(document.querySelector("dialog")?.hasAttribute("open")).toBe(true),
  );
  return within(document.querySelector("dialog")!);
}

describe("AlbumsBoard", () => {
  it("shows every album, newest first", () => {
    show();
    expect(cards()).toBe(listed.length);
    expect(status()).toMatch(`${listed.length} of ${listed.length} albums`);
  });

  it("finds an album by its place", () => {
    show();
    fireEvent.change(screen.getByLabelText("Search albums"), {
      target: { value: listed[0]!.location },
    });
    expect(cards()).toBeGreaterThan(0);
    expect(cards()).toBeLessThanOrEqual(listed.length);
  });

  /* Several albums share a date, so "oldest" is not simply the reverse of
     "newest": what has to hold is the direction. */
  it("orders by date either way round, and by title on request", () => {
    show();
    const dateOf = (title: string | null) =>
      listed.find((album) => album.title === title)?.date ?? "";

    const newest = titles().map(dateOf);
    expect(newest).toEqual([...newest].sort().reverse());

    fireEvent.change(screen.getByLabelText("Order albums"), {
      target: { value: "oldest" },
    });
    const oldest = titles().map(dateOf);
    expect(oldest).toEqual([...oldest].sort());

    fireEvent.change(screen.getByLabelText("Order albums"), {
      target: { value: "title" },
    });
    const byTitle = titles();
    expect(byTitle).toEqual(
      [...byTitle].sort((a, b) => (a ?? "").localeCompare(b ?? "")),
    );
  });

  it("marks an album with no photographs, and finds it", () => {
    const empty: Album = {
      ...listed[0]!,
      id: "empty",
      slug: "empty",
      title: "Not yet",
      image: null,
      coverId: null,
      photoCount: 0,
    };
    show([empty, ...listed.slice(1)]);

    expect(screen.getByText("No photographs")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("With no photographs"));
    expect(titles()).toEqual(["Not yet"]);
  });

  it("opens an album with its photographs, asked of the server", async () => {
    show();
    const panel = await editFirst();

    expect(actions.openAlbum).toHaveBeenCalledWith(
      listed.find((a) => a.title === titles()[0])!.slug,
    );
    expect(panel.getAllByRole("button", { name: /^Remove / }).length).toBe(
      full(actions.openAlbum.mock.calls[0]![0] as string).photos.length,
    );
  });

  it("saves only the details that changed, then shows the album as stored", async () => {
    show();
    const panel = await editFirst();
    const was = full(actions.openAlbum.mock.calls[0]![0] as string);
    actions.updateAlbum.mockResolvedValue({ ok: true, album: was });
    actions.openAlbum.mockResolvedValue({
      ok: true,
      album: { ...was, title: "The long table, 2026" },
    });

    fireEvent.change(panel.getByLabelText("Album title"), {
      target: { value: "The long table, 2026" },
    });
    fireEvent.click(panel.getByText("Save changes"));

    await waitFor(() => expect(status()).toMatch(/is saved/));
    expect(actions.updateAlbum).toHaveBeenCalledWith(was.id, {
      title: "The long table, 2026",
    });
    expect(titles()).toContain("The long table, 2026");
  });

  it("takes a photograph out of an album", async () => {
    show();
    const panel = await editFirst();
    const was = full(actions.openAlbum.mock.calls[0]![0] as string);
    actions.removeAlbumPhoto.mockResolvedValue({ ok: true });

    fireEvent.click(panel.getAllByRole("button", { name: /^Remove / })[1]!);
    fireEvent.click(panel.getByText("Save changes"));

    await waitFor(() => expect(status()).toMatch(/is saved/));
    expect(actions.removeAlbumPhoto).toHaveBeenCalledWith(
      was.id,
      was.photos[1]!.id,
    );
    expect(actions.updateAlbum).not.toHaveBeenCalled();
    /* The gallery is refreshed once, after the photographs, not for each. */
    expect(actions.finishAlbumChanges).toHaveBeenCalledTimes(1);
  });

  it("says plainly when nothing was stored", async () => {
    show();
    const panel = await editFirst();
    actions.updateAlbum.mockResolvedValue({
      ok: true,
      album: null,
      message: "This is the sample gallery, so nothing was stored.",
    });

    fireEvent.change(panel.getByLabelText("Album title"), {
      target: { value: "Renamed" },
    });
    fireEvent.click(panel.getByText("Save changes"));

    await waitFor(() => expect(status()).toMatch(/nothing was stored/));
    expect(titles()).not.toContain("Renamed");
  });

  it("asks before deleting an album, then takes it away", async () => {
    show();
    actions.deleteAlbum.mockResolvedValue({ ok: true });
    const album = listed[1]!;

    fireEvent.click(screen.getByLabelText(`Delete ${album.title}`));
    expect(actions.deleteAlbum).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Delete the album" }));

    await waitFor(() => expect(cards()).toBe(listed.length - 1));
    expect(actions.deleteAlbum).toHaveBeenCalledWith(album.id);
    expect(status()).toMatch(new RegExp(`${album.title} was deleted`));
  });

  it("keeps an album the server would not delete, and says why", async () => {
    show();
    actions.deleteAlbum.mockResolvedValue({
      ok: false,
      message: "We could not reach the server. Try again in a moment.",
    });

    fireEvent.click(screen.getByLabelText(`Delete ${listed[1]!.title}`));
    fireEvent.click(screen.getByRole("button", { name: "Delete the album" }));

    await waitFor(() => expect(status()).toMatch(/could not reach/));
    expect(cards()).toBe(listed.length);
  });

  it("opens the album a link asked about", () => {
    const album = FEATURED_ALBUMS[2]!;
    show(listed, album);

    const panel = within(document.querySelector("dialog")!);
    expect(
      panel.getByRole("heading", { name: album.title }),
    ).toBeInTheDocument();
    expect(
      panel.getByText(`${album.photos.length} photographs in the album.`),
    ).toBeInTheDocument();
  });

  it("says when an album it opens is empty", () => {
    const empty = { ...FEATURED_ALBUMS[0]!, photos: [], photoCount: 0 };
    show([empty], empty);

    const panel = within(document.querySelector("dialog")!);
    expect(panel.getByText(/The album is empty/)).toBeInTheDocument();
  });
});
