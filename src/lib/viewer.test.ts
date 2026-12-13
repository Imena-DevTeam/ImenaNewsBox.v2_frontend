import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REFRESH_COOKIE } from "@/lib/session";
import { ApiError } from "@/types/api";

const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      jar.has(name) ? { name, value: jar.get(name)! } : undefined,
  }),
  headers: async () => new Headers({ "user-agent": "Firefox 140" }),
}));
/* getViewer is cached per request; each test is its own request. */
vi.mock("react", async (actual) => ({
  ...(await actual<object>()),
  cache: <T>(fn: T) => fn,
}));

const { getViewer } = await import("./viewer");

describe("getViewer, with a backend", () => {
  beforeEach(() => {
    jar.clear();
    vi.stubEnv("API_URL", "http://api.test/api/v1");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("is nobody when the device holds no session at all", async () => {
    await expect(getViewer()).resolves.toBeNull();
  });

  /* The middleware could not refresh, so the page has no access token. Taking
     that for a signed-out visitor sent them to /session-ended, which could
     not reach the backend either and sent them back: a redirect loop. */
  it("is a failure to reach the server, not a signed-out visitor, when only the refresh token is left", async () => {
    jar.set(REFRESH_COOKIE, "r1");

    const failure = await getViewer().catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(ApiError);
    expect((failure as ApiError).status).toBe(0);
  });
});
