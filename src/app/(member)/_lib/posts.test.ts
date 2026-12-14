// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/types/api";
import type { PostSummary } from "@/types/wire";

const mode = vi.hoisted(() => ({ value: "backend" as string }));
vi.mock("@/lib/auth-mode", () => ({ authMode: () => mode.value }));
vi.mock("@/lib/api-auth", () => ({
  apiAuth: async () => ({ token: "t", userAgent: "ua" }),
}));
const service = vi.hoisted(() => ({ list: vi.fn(), bySlug: vi.fn() }));
vi.mock("@/services/posts.service", () => ({ postsService: service }));

const { loadArticle, loadPosts } = await import("./posts");

const summary = (
  n: number,
  slug: string | null = `post-${n}`,
): PostSummary => ({
  id: `id-${n}`,
  slug,
  title: `Post ${n}`,
  like_count: 0,
  comment_count: 0,
  liked_by_me: false,
});

beforeEach(() => {
  mode.value = "backend";
  service.list.mockReset();
  service.bySlug.mockReset();
});

describe("loadPosts", () => {
  it("walks every page, and drops a post nobody could open", async () => {
    service.list
      .mockResolvedValueOnce({
        items: [
          ...Array.from({ length: 99 }, (_, i) => summary(i)),
          summary(99, null),
        ],
        total: 102,
        page: 1,
        limit: 100,
      })
      .mockResolvedValueOnce({
        items: [summary(100), summary(101)],
        total: 102,
        page: 2,
        limit: 100,
      });
    const posts = await loadPosts();
    expect(service.list).toHaveBeenCalledTimes(2);
    expect(service.list.mock.calls[1]![0]).toEqual({ page: 2, limit: 100 });
    expect(posts).toHaveLength(101);
  });

  it("is null when the backend cannot be asked", async () => {
    service.list.mockRejectedValue(
      new ApiError(0, { code: "unreachable", message: "No answer" }),
    );
    expect(await loadPosts()).toBeNull();
  });

  it("reads the samples in fixture mode, and nothing when signing in is off", async () => {
    mode.value = "fixture";
    expect((await loadPosts())!.length).toBeGreaterThan(0);
    mode.value = "off";
    expect(await loadPosts()).toEqual([]);
    expect(service.list).not.toHaveBeenCalled();
  });
});

describe("loadArticle", () => {
  it("is null for a post that is not there", async () => {
    service.bySlug.mockRejectedValue(
      new ApiError(404, { code: "post_not_found", message: "Post not found" }),
    );
    expect(await loadArticle("gone")).toBeNull();
  });

  it("throws when the backend cannot be reached, for the error page", async () => {
    service.bySlug.mockRejectedValue(
      new ApiError(0, { code: "unreachable", message: "No answer" }),
    );
    await expect(loadArticle("any")).rejects.toThrow();
  });

  it("reads a post's words", async () => {
    service.bySlug.mockResolvedValue({
      ...summary(1),
      body: [
        {
          _type: "block",
          children: [{ _type: "span", text: "Hello.", marks: [] }],
        },
      ],
    });
    const article = await loadArticle("post-1");
    expect(article?.body[0]?.spans[0]?.text).toBe("Hello.");
  });
});
