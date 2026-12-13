// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { ACCESS_COOKIE } from "@/lib/session";

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === ACCESS_COOKIE ? { name, value: "access-1" } : undefined,
  }),
  headers: async () => new Headers({ "user-agent": "Firefox 140" }),
}));

const { GET } = await import("./route");

const open = (id: string, query = "") =>
  GET(new NextRequest(`http://site.test/resources/${id}/file${query}`), {
    params: Promise.resolve({ id }),
  });

let fetchMock: ReturnType<typeof vi.fn>;

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("a document's PDF, through this server", () => {
  beforeEach(() => {
    vi.stubEnv("API_URL", "http://api.test/api/v1");
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  it("streams the backend's file with the reader's token, and keeps no copy", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response("%PDF-1.7 the charter", {
        headers: {
          "content-type": "application/pdf",
          "content-disposition": 'inline; filename="charter.pdf"',
          "content-length": "999",
        },
      }),
    );

    const response = await open("res-1");

    const [url, init] = fetchMock.mock.calls[0]! as [string, RequestInit];
    expect(url).toBe("http://api.test/api/v1/resources/res-1/file");
    expect(new Headers(init.headers).get("authorization")).toBe(
      "Bearer access-1",
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toBe(
      'inline; filename="charter.pdf"',
    );
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("content-length")).toBeNull();
    expect(await response.text()).toBe("%PDF-1.7 the charter");
  });

  it("asks the backend for a download when the reader does", async () => {
    fetchMock.mockResolvedValueOnce(new Response("%PDF"));
    await open("res-1", "?download=1");
    const [url] = fetchMock.mock.calls[0]! as [string];
    expect(url).toBe(
      "http://api.test/api/v1/resources/res-1/file?download=true",
    );
  });

  it("answers a document that is gone with a 404", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: { code: "resource_not_found", message: "No such document." },
        }),
        { status: 404, headers: { "content-type": "application/json" } },
      ),
    );
    const response = await open("res-9");
    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toMatch(/^text\/plain/);
  });

  it("answers an ended session with a 401", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: { code: "invalid_token", message: "Expired." },
        }),
        { status: 401, headers: { "content-type": "application/json" } },
      ),
    );
    expect((await open("res-1")).status).toBe(401);
  });

  it("answers an unreachable backend with a 502", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect((await open("res-1")).status).toBe(502);
  });
});

describe("a document's PDF with no backend", () => {
  beforeEach(() => {
    vi.stubEnv("API_URL", "");
    vi.stubGlobal("fetch", vi.fn());
  });

  it("sends a sample document to the sample PDF in fixture mode", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const response = await open("res-1");
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://site.test/documents/sample-resource.pdf",
    );
    expect((await open("nothing")).status).toBe(404);
  });

  it("opens nothing in a production build", async () => {
    vi.stubEnv("NODE_ENV", "production");
    expect((await open("res-1")).status).toBe(404);
  });
});
