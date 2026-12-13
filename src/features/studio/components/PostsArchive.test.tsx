import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { samplePosts } from "@/features/blogs/data";
import { DRAFTS_KEY, type PostDraft } from "../drafts";
import { PostsArchive } from "./PostsArchive";

const POSTS = samplePosts();

const DRAFT: PostDraft = {
  id: "d1",
  title: "Half a story",
  category: "Visits",
  summary: "About the road to Huye.",
  body: "",
  date: "",
  savedAt: "2030-01-05T09:00:00Z",
};

const rows = () => screen.getAllByRole("listitem");
const titles = () =>
  rows().map((row) => within(row).getAllByRole("link")[0]!.textContent);

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(DRAFTS_KEY, JSON.stringify([DRAFT]));
});

describe("PostsArchive", () => {
  it("lists the blog's posts and this device's drafts, and marks only the drafts", () => {
    render(<PostsArchive posts={POSTS} />);

    expect(rows()).toHaveLength(POSTS.length + 1);
    expect(screen.getAllByText("Draft on this device")).toHaveLength(1);
    expect(
      screen.getByText(
        `${POSTS.length + 1} of ${POSTS.length + 1} posts, 1 draft on this device`,
      ),
    ).toBeInTheDocument();
  });

  it("opens a draft by its id, and a post in the editor or on the blog", () => {
    render(<PostsArchive posts={POSTS} />);
    const first = POSTS[0]!;

    expect(screen.getByRole("link", { name: "Half a story" })).toHaveAttribute(
      "href",
      "/studio/posts/new?draft=d1",
    );
    expect(screen.getByRole("link", { name: first.title })).toHaveAttribute(
      "href",
      `/studio/posts/${first.slug}/edit`,
    );
    expect(
      screen.getAllByRole("link", { name: /^Read it/ })[0],
    ).toHaveAttribute("href", `/blogs/${first.slug}`);
  });

  it("puts the newest first, and turns round on request", () => {
    render(<PostsArchive posts={POSTS} />);
    const newest = titles();
    expect(newest[0]).toBe("Half a story");

    fireEvent.change(screen.getByLabelText("Order posts"), {
      target: { value: "oldest" },
    });
    expect(titles()).toEqual([...newest].reverse());
  });

  it("filters by status and by the categories in use", () => {
    render(<PostsArchive posts={POSTS} />);

    fireEvent.change(screen.getByLabelText("Filter by status"), {
      target: { value: "draft" },
    });
    expect(titles()).toEqual(["Half a story"]);

    fireEvent.change(screen.getByLabelText("Filter by status"), {
      target: { value: "published" },
    });
    expect(rows()).toHaveLength(POSTS.length);

    const options = [
      ...screen.getByLabelText("Filter by category").querySelectorAll("option"),
    ].map((option) => option.value);
    expect(options).toContain("Visits");
    expect(options[0]).toBe("All");
  });

  it("searches the summaries as well as the titles", () => {
    render(<PostsArchive posts={POSTS} />);
    fireEvent.change(screen.getByLabelText("Search posts"), {
      target: { value: "huye" },
    });
    expect(titles()).toEqual(["Half a story"]);
  });

  it("still lists the drafts when the blog cannot be reached, and says so", () => {
    render(<PostsArchive posts={null} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/could not be reached/);
    expect(titles()).toEqual(["Half a story"]);
  });

  it("says when nothing has been written", () => {
    localStorage.clear();
    render(<PostsArchive posts={[]} />);
    expect(screen.getByText("Nothing written yet.")).toBeInTheDocument();
  });
});
