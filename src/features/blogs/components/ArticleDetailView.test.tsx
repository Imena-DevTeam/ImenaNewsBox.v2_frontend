import { ToastProvider } from "@/components/ui/Toaster";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Article } from "@/types/post";
import { sampleArticle, samplePosts } from "../data";
import { paragraph } from "../portable-text";
import { ArticleDetailView } from "./ArticleDetailView";

const setLike = vi.fn();
vi.mock("@/app/actions/reactions", () => ({
  setLike: (...args: unknown[]) => setLike(...args),
  addComment: vi.fn(),
  editComment: vi.fn(),
  deleteComment: vi.fn(),
}));

/* jsdom hands back a plain string for an imported image, which next/image
   rejects; a bare <img> is all these tests need. */
vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ alt }: { alt: string }) => <img alt={alt} />,
}));

const SLUG = "a-heart-warming-family-reunion";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn();
  HTMLDialogElement.prototype.close = vi.fn();
});

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  setLike.mockReset();
});

/** A post as the backend sends it, once read. */
const real: Article = {
  id: "post-1",
  slug: "visit-to-ikuzwe",
  title: "Visit to Ikuzwe",
  summary: "We went, we stayed, we came back changed.",
  category: "Visits",
  publishedAt: "2026-03-14T09:30:00Z",
  cover: null,
  author: { name: "Uwase Ngabe", photo: null },
  readMinutes: 1,
  likes: 0,
  comments: 0,
  likedByMe: false,
  body: [paragraph("The road was longer than anyone said.", "b1")],
  sample: false,
};

function show(article: Article) {
  render(
    <ArticleDetailView
      article={article}
      comments={[]}
      reader={{ id: "me", moderates: false }}
    />,
    { wrapper: ToastProvider },
  );
}

describe("the sample posts", () => {
  it("has an article for every post the list links to, and no drafts", () => {
    const posts = samplePosts();
    expect(posts.length).toBeGreaterThan(3);
    for (const post of posts) {
      expect(sampleArticle(post.slug)?.title).toBe(post.title);
    }
    expect(sampleArticle("walking-through-gisozi")).toBeNull();
  });

  it("lists them newest first", () => {
    const dates = samplePosts().map((post) => post.publishedAt!);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it("knows nothing about a slug that is not a story", () => {
    expect(sampleArticle("nobody-wrote-this")).toBeNull();
  });
});

describe("ArticleDetailView", () => {
  it("shows the category, a way back, the title, the summary and the words", () => {
    show(real);
    expect(screen.getByText("Visits")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to all stories" }),
    ).toHaveAttribute("href", "/blogs");
    expect(
      screen.getByRole("heading", { level: 1, name: "Visit to Ikuzwe" }),
    ).toBeInTheDocument();
    expect(screen.getByText(real.summary)).toBeInTheDocument();
    expect(
      screen.getByText("The road was longer than anyone said."),
    ).toBeInTheDocument();
  });

  it("opens on the crest when the post has no picture", () => {
    show(real);
    expect(screen.getByAltText("IMENA family crest")).toBeInTheDocument();
  });

  it("credits the writer, with the day and the reading time", () => {
    show(real);
    expect(screen.getByText("Uwase Ngabe")).toBeInTheDocument();
    expect(screen.getByText("March 14, 2026 • 1 min read")).toBeInTheDocument();
  });

  it("likes a real post through the server and shows its answer", async () => {
    setLike.mockResolvedValue({ ok: true, likes: 3, likedByMe: true });
    show({ ...real, likes: 2 });
    const like = screen.getByRole("button", { name: /Like this story/ });
    expect(like).toHaveTextContent("2");

    fireEvent.click(like);

    await waitFor(() => expect(like).toHaveTextContent("3"));
    expect(like).toHaveAttribute("aria-pressed", "true");
    expect(setLike).toHaveBeenCalledWith("post-1", "visit-to-ikuzwe", true);
    expect(
      screen.getByRole("heading", { name: "Comments (0)" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Sample story/)).toBeNull();
  });

  it("takes the like back when the server refuses, and says why", async () => {
    setLike.mockResolvedValue({
      ok: false,
      message: "This story is no longer on the blog.",
    });
    show({ ...real, likes: 2 });
    const like = screen.getByRole("button", { name: /Like this story/ });

    fireEvent.click(like);

    expect(
      await screen.findByText("This story is no longer on the blog."),
    ).toBeInTheDocument();
    expect(like).toHaveTextContent("2");
    expect(like).toHaveAttribute("aria-pressed", "false");
  });

  it("says a sample story is one, and counts a like on the page", async () => {
    setLike.mockResolvedValue({ ok: true, likes: null, likedByMe: true });
    const article = sampleArticle(SLUG)!;
    show(article);
    expect(screen.getByText(/Sample story/)).toBeInTheDocument();
    const like = screen.getByRole("button", { name: /Like this story/ });
    expect(like).toHaveTextContent(String(article.likes));

    fireEvent.click(like);

    await waitFor(() =>
      expect(like).toHaveTextContent(String(article.likes + 1)),
    );
  });

  it("saves the story", () => {
    show(real);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("button", { name: "Saved" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("copies the link and says so", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    show(real);
    fireEvent.click(screen.getByRole("button", { name: "Share this story" }));
    expect(writeText).toHaveBeenCalledWith(window.location.href);
    expect(await screen.findByText("Link copied")).toBeInTheDocument();
  });

  it("leaves out what a Studio post did not fill in", () => {
    show({
      ...real,
      category: null,
      summary: "",
      author: null,
      publishedAt: null,
      readMinutes: null,
    });
    const article = screen.getByRole("article");
    expect(within(article).queryByText("Visits")).toBeNull();
    expect(within(article).queryByText(/min read/)).toBeNull();
    expect(within(article).queryByText("Uwase Ngabe")).toBeNull();
  });
});
