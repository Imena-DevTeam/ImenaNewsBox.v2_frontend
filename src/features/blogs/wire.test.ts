import { describe, expect, it } from "vitest";
import type { PostRead, PostSummary } from "@/types/wire";
import { articleFromRead, coverFrom, postFromSummary } from "./wire";

const URL_ = "https://cdn.sanity.io/images/p/d/abc-1000x500.jpg";

const summary: PostSummary = {
  id: "post-1",
  title: " Visit to Ikuzwe ",
  slug: "visit-to-ikuzwe",
  summary: "We went.",
  category: "Visits",
  published_at: "2026-03-14T09:30:00Z",
  image: { url: URL_, width: 1000, height: 500, hotspot: null, crop: null },
  author: { id: "author-1", name: "Uwase Ngabe", image_url: null },
  like_count: 4,
  comment_count: 2,
  liked_by_me: true,
};

describe("postFromSummary", () => {
  it("reads a post in the list", () => {
    expect(postFromSummary(summary)).toEqual({
      slug: "visit-to-ikuzwe",
      title: "Visit to Ikuzwe",
      summary: "We went.",
      category: "Visits",
      publishedAt: "2026-03-14T09:30:00Z",
      cover: { src: URL_, alt: "", width: 1000, height: 500 },
      author: { name: "Uwase Ngabe", photo: null },
      readMinutes: null,
      likes: 4,
      comments: 2,
      likedByMe: true,
    });
  });

  it("gives a Studio post with nothing filled in what it can", () => {
    expect(
      postFromSummary({
        id: "x",
        slug: "x",
        like_count: 0,
        comment_count: 0,
        liked_by_me: false,
      }),
    ).toMatchObject({
      title: "Untitled story",
      summary: "",
      category: null,
      publishedAt: null,
      cover: null,
      author: null,
    });
  });

  it("drops a post with no slug, which nobody could open", () => {
    expect(postFromSummary({ ...summary, slug: null })).toBeNull();
  });
});

describe("coverFrom", () => {
  it("asks Sanity for the crop the writer chose, in pixels of the original", () => {
    const cover = coverFrom({
      url: URL_,
      width: 1000,
      height: 500,
      crop: { top: 0.1, bottom: 0.1, left: 0.2, right: 0 },
      hotspot: null,
    })!;
    expect(new URL(cover.src as string).searchParams.get("rect")).toBe(
      "200,50,800,400",
    );
    expect(cover).toMatchObject({ width: 800, height: 400 });
  });

  it("keeps the hotspot in view, measured inside the crop", () => {
    const cover = coverFrom({
      url: URL_,
      width: 1000,
      height: 500,
      crop: { top: 0, bottom: 0, left: 0.5, right: 0 },
      hotspot: { x: 0.75, y: 0.25, width: 0.1, height: 0.1 },
    })!;
    expect(cover.position).toBe("50% 25%");
  });

  it("leaves a picture with no crop as it is", () => {
    const cover = coverFrom({
      url: URL_,
      width: 1000,
      height: 500,
      crop: { top: 0, bottom: 0, left: 0, right: 0 },
      hotspot: null,
    })!;
    expect(cover.src).toBe(URL_);
    expect(cover.position).toBeUndefined();
  });

  it("is null without an address", () => {
    expect(coverFrom(null)).toBeNull();
    expect(coverFrom({ url: null })).toBeNull();
  });
});

describe("articleFromRead", () => {
  it("reads the words and how long they take", () => {
    const post: PostRead = {
      ...summary,
      body: [
        {
          _type: "block",
          _key: "b1",
          style: "normal",
          markDefs: [],
          children: [{ _type: "span", text: "The road was long.", marks: [] }],
        },
      ],
      updated_at: null,
    };
    const article = articleFromRead(post, "visit-to-ikuzwe");
    expect(article.id).toBe("post-1");
    expect(article.sample).toBe(false);
    expect(article.readMinutes).toBe(1);
    expect(article.body).toHaveLength(1);
  });

  it("has no reading time for a post with no words", () => {
    expect(
      articleFromRead({ ...summary, body: [] }, "visit-to-ikuzwe").readMinutes,
    ).toBeNull();
  });
});
