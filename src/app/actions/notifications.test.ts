// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACCESS_COOKIE } from "@/lib/session";

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === ACCESS_COOKIE ? { name, value: "access-1" } : undefined,
  }),
  headers: async () => new Headers({ "user-agent": "Firefox 140" }),
}));

const { markUpdatesSeen } = await import("./notifications");
const { loadUpdates } = await import("@/app/(member)/_lib/notifications");

let fetchMock: ReturnType<typeof vi.fn>;
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

describe("the family updates", () => {
  it("tells the backend they were seen", async () => {
    vi.stubEnv("API_URL", "http://api.test/api/v1");
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    expect(await markUpdatesSeen()).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0]! as [string, RequestInit];
    expect(url).toBe("http://api.test/api/v1/notifications/seen");
    expect(init.method).toBe("POST");
  });

  it("asks nobody in fixture mode", async () => {
    vi.stubEnv("API_URL", "");
    expect(await markUpdatesSeen()).toEqual({ ok: true });
    expect((await loadUpdates())?.sample).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  /* The member layout loads them on every page: a backend without the
     endpoint, or down, must leave the bell empty, not break the page. */
  it("loads none, rather than failing, when the backend says no", async () => {
    vi.stubEnv("API_URL", "http://api.test/api/v1");
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ error: { code: "not_found", message: "Not Found" } }),
        {
          status: 404,
          headers: { "content-type": "application/json" },
        },
      ),
    );
    expect(await loadUpdates()).toBeNull();
  });
});
