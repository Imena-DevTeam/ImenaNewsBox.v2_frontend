import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { BlogPost } from "@/types/post";
import { categoriesOf } from "../data";
import { BlogFeed } from "./BlogFeed";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ alt }: { alt: string }) => <img alt={alt} />,
}));

const post = (slug: string, category: string | null): BlogPost => ({
  slug,
  title: `Story ${slug}`,
  summary: "",
  category,
  publishedAt: "2026-03-14T09:30:00Z",
  cover: null,
  author: null,
  readMinutes: null,
  likes: 0,
  comments: 0,
  likedByMe: false,
});

const POSTS = [
  post("a", "Visits"),
  post("b", "Celebrations"),
  post("c", "Visits"),
  post("d", null),
];

describe("categoriesOf", () => {
  it("is the categories the posts use, once each, A to Z", () => {
    expect(categoriesOf(POSTS)).toEqual(["Celebrations", "Visits"]);
  });
});

describe("BlogFeed", () => {
  it("offers the writers' categories and filters by one", () => {
    render(<BlogFeed posts={POSTS} />);
    expect(screen.getAllByRole("article")).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: "Visits" }));
    expect(screen.getAllByRole("article")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    expect(screen.getAllByRole("article")).toHaveLength(4);
  });

  it("shows every story's likes and comments", () => {
    render(<BlogFeed posts={POSTS} />);
    expect(screen.getAllByText(/likes$/)).toHaveLength(POSTS.length);
    expect(screen.getAllByText(/comments$/)).toHaveLength(POSTS.length);
    expect(screen.getAllByText("March 14, 2026")).toHaveLength(4);
  });

  it("says so when nobody has written anything", () => {
    render(<BlogFeed posts={[]} />);
    expect(screen.getByText("No stories yet")).toBeInTheDocument();
    expect(screen.queryByRole("group")).toBeNull();
  });
});
