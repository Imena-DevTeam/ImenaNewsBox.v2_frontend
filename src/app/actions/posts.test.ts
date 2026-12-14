// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACCESS_COOKIE } from "@/lib/session";
import type { PostRead } from "@/types/wire";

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

const { deletePost, publishPost, savePost } = await import("./posts");

const json = (body: unknown, status = 200) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

const refusal = (status: number, code: string, message: string) =>
  json({ error: { code, message } }, status);

const read = (changes: Partial<PostRead> = {}): PostRead => ({
  id: "post-1",
  title: "The reunion",
  slug: "the-reunion",
  summary: "We met again.",
  category: "Gatherings",
  published_at: "2026-12-01T12:00:00Z",
  image: null,
  author: null,
  body: [],
  updated_at: null,
  like_count: 0,
  comment_count: 0,
  liked_by_me: false,
  ...changes,
});

const cover = (bytes = 1000, type = "image/jpeg") =>
  new File([new Uint8Array(bytes)], "cover.jpg", { type });

function form(fields: Record<string, string | File>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.append(name, value);
  return data;
}

const story = {
  title: "The reunion",
  category: "Gatherings",
  summary: "We met again.",
  body: "## Arriving\n\nEveryone came, **even** the cousins.\n\n- food\n- songs",
  date: "",
};

let fetchMock: ReturnType<typeof vi.fn>;

const call = (index = 0) => {
  const [url, init] = fetchMock.mock.calls[index]! as [string, RequestInit];
  return {
    url: String(url),
    method: init.method,
    init,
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

describe("writing the blog, against the backend", () => {
  beforeEach(() => {
    vi.stubEnv("API_URL", "http://api.test/api/v1");
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  it("uploads the cover, then publishes the post with its asset id and its blocks", async () => {
    fetchMock
      .mockResolvedValueOnce(
        json({ asset_id: "image-abc-800x600-jpg", url: "https://cdn/x" }, 201),
      )
      .mockResolvedValueOnce(json(read(), 201));

    const outcome = await publishPost(form({ ...story, cover: cover() }));

    expect(call(0)).toMatchObject({
      url: "http://api.test/api/v1/posts/images",
      method: "POST",
    });
    expect(call(0).init.body).toBeInstanceOf(FormData);
    expect(call(1)).toMatchObject({
      url: "http://api.test/api/v1/posts",
      method: "POST",
      body: {
        title: "The reunion",
        category: "Gatherings",
        summary: "We met again.",
        image_asset_id: "image-abc-800x600-jpg",
        body: [
          { style: "h2", children: [{ text: "Arriving" }] },
          {
            style: "normal",
            children: [
              { text: "Everyone came, " },
              { text: "even", marks: ["strong"] },
              { text: " the cousins." },
            ],
          },
          { listItem: "bullet", level: 1 },
          { listItem: "bullet", level: 1 },
        ],
      },
    });
    /* No date: the backend's now. */
    expect(call(1).body).not.toHaveProperty("published_at");
    expect(outcome).toEqual({
      ok: true,
      message: "“The reunion” is on the family blog.",
      slug: "the-reunion",
    });
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("dates a post at midday UTC on the chosen day", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ asset_id: "image-a-1x1-png", url: "u" }))
      .mockResolvedValueOnce(json(read()));

    await publishPost(form({ ...story, date: "2026-11-20", cover: cover() }));

    expect(call(1).body).toMatchObject({
      published_at: "2026-11-20T12:00:00.000Z",
    });
  });

  it("refuses a post with no cover, or a cover it cannot use, without sending anything", async () => {
    expect(await publishPost(form(story))).toMatchObject({
      ok: false,
      fields: { cover: expect.stringMatching(/cover photograph/) },
    });
    expect(
      await publishPost(form({ ...story, cover: cover(1000, "image/heic") })),
    ).toMatchObject({
      ok: false,
      fields: { cover: expect.stringMatching(/JPEG/) },
    });
    expect(
      await publishPost(form({ ...story, cover: cover(4 * 1024 * 1024 + 1) })),
    ).toMatchObject({
      ok: false,
      fields: { cover: expect.stringMatching(/4 MB/) },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("puts what is missing on its field", async () => {
    const outcome = await publishPost(
      form({ ...story, title: " ", body: "\n\n", cover: cover() }),
    );
    expect(outcome).toMatchObject({
      ok: false,
      fields: {
        title: "The post needs a title",
        body: "The post needs something to say",
      },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("puts a taken address on the title", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ asset_id: "image-a-1x1-png", url: "u" }))
      .mockResolvedValueOnce(
        refusal(409, "slug_taken", "Another post already uses that slug."),
      );

    const outcome = await publishPost(form({ ...story, cover: cover() }));

    expect(outcome).toMatchObject({
      ok: false,
      fields: { title: expect.stringMatching(/Change it a little/) },
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("sends a correction with only the fields that changed", async () => {
    fetchMock.mockResolvedValue(json(read({ title: "The reunion, again" })));

    const outcome = await savePost(
      "post-1",
      form({ title: "The reunion, again", date: "2026-11-02" }),
    );

    expect(call()).toMatchObject({
      url: "http://api.test/api/v1/posts/post-1",
      method: "PATCH",
    });
    expect(call().body).toEqual({
      title: "The reunion, again",
      published_at: "2026-11-02T12:00:00.000Z",
    });
    expect(outcome).toMatchObject({ ok: true, slug: "the-reunion" });
  });

  it("replaces the cover by uploading the new one first", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ asset_id: "image-b-2x2-webp", url: "u" }))
      .mockResolvedValueOnce(json(read()));

    await savePost("post-1", form({ cover: cover(10, "image/webp") }));

    expect(call(1).body).toEqual({ image_asset_id: "image-b-2x2-webp" });
  });

  it("does not ask the backend when nothing changed, and never clears the date", async () => {
    expect(await savePost("post-1", form({ date: "" }))).toMatchObject({
      ok: true,
      message: "Nothing had changed.",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("says when the post being corrected is gone", async () => {
    fetchMock.mockResolvedValue(
      refusal(404, "post_not_found", "Post not found."),
    );
    expect(await savePost("post-1", form({ title: "x" }))).toMatchObject({
      ok: false,
      message: expect.stringMatching(/not on the blog any more/),
    });
  });

  it("deletes by Sanity id, and a post already gone counts as deleted", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    expect(await deletePost("post-1")).toMatchObject({ ok: true });
    expect(call()).toMatchObject({
      url: "http://api.test/api/v1/posts/post-1",
      method: "DELETE",
    });

    fetchMock.mockResolvedValueOnce(
      refusal(404, "post_not_found", "Post not found."),
    );
    expect(await deletePost("post-1")).toMatchObject({ ok: true });
  });

  it("says when the server cannot be reached", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    expect(await deletePost("post-1")).toMatchObject({
      ok: false,
      message: expect.stringMatching(/could not reach/),
    });
  });
});

describe("writing the blog with no backend", () => {
  beforeEach(() => {
    vi.stubEnv("API_URL", "");
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  it("stores nothing in fixture mode, and says so", async () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(await publishPost(form({ ...story, cover: cover() }))).toEqual({
      ok: true,
      message: "This is a sample post, so nothing was stored.",
      slug: null,
    });
    expect(await deletePost("sample-x")).toMatchObject({
      ok: true,
      slug: null,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses in a production build", async () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(await deletePost("post-1")).toMatchObject({
      ok: false,
      message: expect.stringMatching(/not connected/),
    });
  });
});
