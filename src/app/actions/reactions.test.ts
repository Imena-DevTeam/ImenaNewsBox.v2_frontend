// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACCESS_COOKIE } from "@/lib/session";
import type { CommentRead } from "@/types/wire";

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

vi.mock("@/lib/viewer", () => ({
  getViewer: async () => ({
    id: "fixture-member",
    role: "member",
    person: { name: "Aganze", role: "Family Member", subfamily: "Wihogora" },
  }),
}));

const { addComment, deleteComment, editComment, setLike } =
  await import("./reactions");

const POST = "010a6464-cff7-497d-a08a-fc0add31e85c";
const COMMENT = "0190a1b2-0000-7000-8000-000000000001";

const json = (body: unknown, status = 200) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
const refusal = (status: number, code: string, message: string) =>
  json({ error: { code, message } }, status);

const read = (changes: Partial<CommentRead> = {}): CommentRead => ({
  id: COMMENT,
  post_id: POST,
  author: {
    id: "u-1",
    family_name: "RWEMA",
    display_name: "Rwema Jean",
    photo_url: null,
    sub_family: { id: 1, name: "HOPE" },
    promotion: null,
    birthday: null,
    bio: null,
  },
  body: "What a day.",
  created_at: "2026-12-13T10:00:00Z",
  updated_at: "2026-12-13T10:00:00Z",
  ...changes,
});

let fetchMock: ReturnType<typeof vi.fn>;
const call = (index = 0) => {
  const [url, init] = fetchMock.mock.calls[index]! as [string, RequestInit];
  return {
    url: String(url),
    method: init.method,
    body:
      typeof init.body === "string"
        ? (JSON.parse(init.body) as unknown)
        : undefined,
  };
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  revalidatePath.mockReset();
});

describe("likes and comments, against the backend", () => {
  beforeEach(() => {
    vi.stubEnv("API_URL", "http://api.test/api/v1");
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  it("likes a story and refreshes the pages that count it", async () => {
    fetchMock.mockResolvedValue(json({ like_count: 3, liked_by_me: true }));

    expect(await setLike(POST, "the-reunion", true)).toEqual({
      ok: true,
      likes: 3,
      likedByMe: true,
    });
    expect(call()).toMatchObject({
      url: `http://api.test/api/v1/posts/${POST}/like`,
      method: "PUT",
    });
    expect(revalidatePath).toHaveBeenCalledWith("/blogs/the-reunion");
    expect(revalidatePath).toHaveBeenCalledWith("/blogs");
  });

  it("takes a like back with DELETE", async () => {
    fetchMock.mockResolvedValue(json({ like_count: 2, liked_by_me: false }));

    await setLike(POST, "the-reunion", false);

    expect(call().method).toBe("DELETE");
  });

  it("says a story that is gone is gone", async () => {
    fetchMock.mockResolvedValue(
      refusal(404, "post_not_found", "That post doesn't exist."),
    );

    expect(await setLike(POST, "the-reunion", true)).toEqual({
      ok: false,
      message: "This story is no longer on the blog.",
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("refuses what is not a post id before asking anybody", async () => {
    const outcome = await setLike("../users/me", "the-reunion", true);

    expect(outcome.ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("posts a comment and answers it as the page shows it", async () => {
    fetchMock.mockResolvedValue(json(read(), 201));

    const outcome = await addComment(POST, "the-reunion", "  What a day.  ");

    expect(call()).toMatchObject({
      url: "http://api.test/api/v1/comments",
      method: "POST",
      body: { post_id: POST, body: "What a day." },
    });
    expect(outcome).toEqual({
      ok: true,
      comment: expect.objectContaining({
        id: COMMENT,
        authorId: "u-1",
        author: "Rwema Jean",
        subfamily: "Hope",
        edited: false,
        body: "What a day.",
      }),
    });
  });

  it("refuses an empty comment before asking anybody", async () => {
    const outcome = await addComment(POST, "the-reunion", "   ");

    expect(outcome).toEqual({ ok: false, message: "Write a few words first" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("says when the server cannot be reached", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));

    expect(await addComment(POST, "the-reunion", "Hello")).toEqual({
      ok: false,
      message: "We could not reach the server. Try again in a moment.",
    });
  });

  it("changes a comment, and marks it edited", async () => {
    fetchMock.mockResolvedValue(
      json(read({ body: "Mended.", updated_at: "2026-12-13T11:00:00Z" })),
    );

    const outcome = await editComment(COMMENT, "the-reunion", "Mended.");

    expect(call()).toMatchObject({
      url: `http://api.test/api/v1/comments/${COMMENT}`,
      method: "PATCH",
      body: { body: "Mended." },
    });
    expect(outcome.ok && outcome.comment.edited).toBe(true);
  });

  it("passes on who may not change a comment in the backend's words", async () => {
    fetchMock.mockResolvedValue(
      refusal(403, "not_owner", "You can only change your own things."),
    );

    expect(await editComment(COMMENT, "the-reunion", "Mine now")).toEqual({
      ok: false,
      message: "You can only change your own things.",
    });
  });

  it("counts a comment that is already gone as deleted", async () => {
    fetchMock.mockResolvedValue(
      refusal(404, "comment_not_found", "That comment doesn't exist."),
    );

    expect(await deleteComment(COMMENT, "the-reunion")).toEqual({ ok: true });
  });

  it("refuses what is not a comment id before asking anybody", async () => {
    expect((await deleteComment("not-an-id", "the-reunion")).ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("likes and comments, in fixture mode", () => {
  beforeEach(() => {
    vi.stubEnv("API_URL", "");
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  it("stores nothing, and answers from the sample reader", async () => {
    expect(await setLike(POST, "the-reunion", true)).toEqual({
      ok: true,
      likes: null,
      likedByMe: true,
    });
    const added = await addComment(POST, "the-reunion", "Hello");
    expect(added.ok && added.comment.authorId).toBe("fixture-member");
    expect(await deleteComment(COMMENT, "the-reunion")).toEqual({ ok: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
