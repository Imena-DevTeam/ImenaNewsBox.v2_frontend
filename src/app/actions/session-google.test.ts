// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PENDING_COOKIE } from "@/lib/pending";
import { ACCESS_COOKIE, REFRESH_COOKIE, SESSION_COOKIE } from "@/lib/session";

/* The cookies this request writes, and the one it is carrying. */
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      jar.has(name) ? { name, value: jar.get(name)! } : undefined,
    set: (name: string, value: string) => void jar.set(name, value),
    delete: (name: string) => void jar.delete(name),
  }),
  headers: async () => new Headers({ "user-agent": "Firefox 140" }),
}));

const { signInWithGoogle } = await import("./session");

const TOKEN = "eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl";
const ME = {
  id: "4f9c2a8e-0000-4000-8000-000000000001",
  family_name: "RWEMA",
  display_name: "Rwema Jean",
  role: "member",
};

const json = (body: unknown, status = 200, headers: HeadersInit = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
const refusal = (status: number, code: string, message: string) =>
  json({ error: { code, message } }, status);

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  jar.clear();
  vi.stubEnv("API_URL", "http://api.test/api/v1");
  vi.stubEnv("FRONTEND_ORIGIN", "http://localhost:3000");
  vi.stubEnv("AUTH_SECRET", "test-secret-test-secret-test-secret-0123");
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function answersWith(google: Response) {
  fetchMock.mockImplementation(async (url: string) =>
    url.endsWith("/auth/google") ? google : json(ME),
  );
}

describe("signInWithGoogle", () => {
  it("starts a session from Google's token, as a code would", async () => {
    jar.set(PENDING_COOKIE, "a login that was in progress");
    answersWith(
      json({ access_token: "access-1", expires_in: 900 }, 200, {
        "set-cookie": "refresh_token=refresh-1; HttpOnly; Path=/",
      }),
    );

    expect(await signInWithGoogle(TOKEN)).toEqual({ ok: true, role: "member" });

    const [url, sent] = fetchMock.mock.calls[0]!;
    expect(url).toBe("http://api.test/api/v1/auth/google");
    expect(JSON.parse(sent.body)).toEqual({ id_token: TOKEN, password: null });
    expect(jar.get(ACCESS_COOKIE)).toBe("access-1");
    expect(jar.get(REFRESH_COOKIE)).toBe("refresh-1");
    expect(jar.get(SESSION_COOKIE)).toMatch(/^v3\./);
    expect(jar.has(PENDING_COOKIE)).toBe(false);
  });

  it("sends an administrator's password with the token", async () => {
    answersWith(
      json({ access_token: "access-1", expires_in: 900 }, 200, {
        "set-cookie": "refresh_token=refresh-1; HttpOnly; Path=/",
      }),
    );
    await signInWithGoogle(TOKEN, "s3cret");
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body).password).toBe(
      "s3cret",
    );
  });

  it("sends an administrator at the member door to their own", async () => {
    answersWith(refusal(401, "admin_password_required", "Password needed."));
    const outcome = await signInWithGoogle(TOKEN);
    expect(outcome).toMatchObject({ ok: false });
    expect(!outcome.ok && outcome.message).toMatch(/administrators' log in/);
    expect(jar.has(SESSION_COOKIE)).toBe(false);
  });

  it("says which password was wrong without naming anybody", async () => {
    answersWith(refusal(401, "invalid_credentials", "Wrong."));
    const outcome = await signInWithGoogle(TOKEN, "wrong");
    expect(!outcome.ok && outcome.message).toMatch(/not the password/);
  });

  it("passes on the backend's own words for the rest", async () => {
    answersWith(
      refusal(
        401,
        "google_account_not_registered",
        "No one in the family uses that Google account's address.",
      ),
    );
    expect(await signInWithGoogle(TOKEN)).toEqual({
      ok: false,
      message: "No one in the family uses that Google account's address.",
    });
  });

  it("refuses what is not a Google token before asking anybody", async () => {
    const outcome = await signInWithGoogle("not a token");
    expect(outcome.ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("is not offered without a backend to check Google's signature", async () => {
    vi.stubEnv("API_URL", "");
    const outcome = await signInWithGoogle(TOKEN);
    expect(!outcome.ok && outcome.message).toMatch(/not set up/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(jar.has(SESSION_COOKIE)).toBe(false);
  });
});
