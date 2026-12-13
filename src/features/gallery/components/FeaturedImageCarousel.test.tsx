import { render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { FEATURED_ALBUMS, shownAlbums } from "../data";
import { FeaturedImageCarousel } from "./FeaturedImageCarousel";

vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ alt }: { alt: string }) => <img alt={alt} />,
}));

beforeAll(() => {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }) as unknown as MediaQueryList;
});

const albums = shownAlbums(FEATURED_ALBUMS);
const errors = vi.spyOn(console, "error");
afterEach(() => errors.mockClear());

/* A new gallery starts with one album and gains them one at a time. */
describe("FeaturedImageCarousel with only a few albums", () => {
  it("shows one album alone, with nothing to turn to", () => {
    render(<FeaturedImageCarousel albums={albums.slice(0, 1)} />);

    expect(
      screen.getByRole("button", {
        name: `Open ${albums[0]!.title} full screen`,
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Bring / })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Next photograph" }),
    ).toBeNull();
    expect(
      screen.queryByRole("list", { name: "All featured photographs" }),
    ).toBeNull();
  });

  it("puts each other album in one place beside it, never twice", () => {
    for (const count of [2, 3, 4]) {
      const { unmount } = render(
        <FeaturedImageCarousel albums={albums.slice(0, count)} />,
      );
      const sides = screen
        .getAllByRole("button", { name: /^Bring / })
        .map((button) => button.getAttribute("aria-label"));
      expect(sides).toHaveLength(count - 1);
      expect(new Set(sides).size).toBe(count - 1);
      unmount();
    }
    expect(errors).not.toHaveBeenCalled();
  });

  it("fills every place from five albums up", () => {
    render(<FeaturedImageCarousel albums={albums.slice(0, 6)} />);
    expect(screen.getAllByRole("button", { name: /^Bring / })).toHaveLength(4);
  });
});
