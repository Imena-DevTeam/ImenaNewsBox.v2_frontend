import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BlogPost } from "@/types/post";
import { PopularArticles } from "./PopularArticles";

const search = vi.hoisted(() => ({ query: "" }));
vi.mock("@/hooks/useSearchQuery", () => ({
  useSearchQuery: () => ({ query: search.query }),
}));
vi.mock("@/features/dashboard/components/PersonalisedGallery", () => ({
  PersonalisedGallery: () => <p>gallery</p>,
}));

beforeEach(() => {
  search.query = "";
});

const post = (slug: string, title: string, category: string): BlogPost => ({
  slug,
  title,
  summary: "",
  category,
  publishedAt: null,
  cover: null,
  author: null,
  readMinutes: null,
  likes: 0,
  comments: 0,
  likedByMe: false,
});

const POSTS = [
  post("newest", "The newest story", "Visits"),
  post("older", "A wedding in Huye", "Celebrations"),
];

describe("PopularArticles", () => {
  it("leads with the newest story, and opens it", () => {
    render(<PopularArticles posts={POSTS} />);
    expect(
      screen.getByRole("heading", { name: "The newest story" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View Blog" })).toHaveAttribute(
      "href",
      "/blogs/newest",
    );
  });

  it("leads with the newest story the search matches, by title or category", () => {
    search.query = "celebr";
    render(<PopularArticles posts={POSTS} />);
    expect(
      screen.getByRole("heading", { name: "A wedding in Huye" }),
    ).toBeInTheDocument();
  });

  it("says when nothing matches, and hides the gallery", () => {
    search.query = "zebra";
    render(<PopularArticles posts={POSTS} />);
    expect(screen.getByText(/matches “zebra”/)).toBeInTheDocument();
    expect(screen.queryByText("gallery")).toBeNull();
  });

  it("tells an empty blog from one that could not be reached", () => {
    const { rerender } = render(<PopularArticles posts={[]} />);
    expect(
      screen.getByText("Nobody has published a story yet."),
    ).toBeInTheDocument();
    rerender(<PopularArticles posts={null} />);
    expect(screen.getByText(/could not be reached/)).toBeInTheDocument();
  });
});
