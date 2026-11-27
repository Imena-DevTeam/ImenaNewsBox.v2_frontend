// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACCESS_COOKIE } from "@/lib/session";
import type { UserPublicRead, WishRead } from "@/types/wire";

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

const { deleteWish, sendWish, updateWish } = await import("./wishes");

const SENDER = "4f9c2a8e-0000-4000-8000-000000000001";
const RECIPIENT = "4f9c2a8e-0000-4000-8000-000000000002";
const WISH = "4f9c2a8e-0000-4000-8000-0000000000aa";

function person(id: string, name: string): UserPublicRead {
  return {
    id,
    family_name: name.toUpperCase(),
    display_name: name,
    photo_url: null,
    sub_family: { id: 3, name: "HOPE" },
    promotion: null,
    birthday: { month: 3, day: 28 },
    bio: null,
  };
}

function wish(changes: Partial<WishRead> = {}): WishRead {
  return {
    id: WISH,
    sender: person(SENDER, "Aganze"),
    recipient: person(RECIPIENT, "Keza Marie"),
    year: 2027,
    message: "Isabukuru nziza!",
    created_at: "2026-11-27T08:00:00Z",
    updated_at: "2026-11-27T08:00:00Z",
    ...changes,
  };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

const refusal = (status: number, code: string, message: string) =>
  json({ error: { code, message } }, status);

let fetchMock: ReturnType<typeof vi.fn>;

const call = (index = 0) => {
  const [url, init] = fetchMock.mock.calls[index]! as [string, RequestInit];
  return {
    url: String(url),
    method: init.method,
    body: init.body ? (JSON.parse(String(init.body)) as unknown) : undefined,
    authorization: new Headers(init.headers).get("authorization"),
  };
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  revalidatePath.mockReset();
});

describe("wishes, against the backend", () => {
  beforeEach(() => {
    vi.stubEnv("API_URL", "http://api.test/api/v1");
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  it("sends a wish, trimmed, and never a year", async () => {
    fetchMock.mockResolvedValue(json(wish(), 201));

    const outcome = await sendWish(RECIPIENT, "  Isabukuru nziza!  ");

    expect(call()).toEqual({
      url: "http://api.test/api/v1/wishes",
      method: "POST",
      authorization: "Bearer access-1",
      body: { recipient_id: RECIPIENT, message: "Isabukuru nziza!" },
    });
    expect(outcome).toMatchObject({
      ok: true,
      message: "Your wish was sent to Keza Marie.",
      wish: {
        id: WISH,
        to: { id: RECIPIENT, name: "Keza Marie" },
        edited: false,
      },
    });
    expect(revalidatePath).toHaveBeenCalledWith("/birthdays");
    expect(revalidatePath).toHaveBeenCalledWith("/dashboard");
  });

  it("refuses an empty wish before asking anybody", async () => {
    const outcome = await sendWish(RECIPIENT, "   ");
    expect(outcome).toEqual({ ok: false, message: "Write a few words first" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("says when they were already wished, so the page can mark it", async () => {
    fetchMock.mockResolvedValue(
      refusal(
        409,
        "wish_already_sent",
        "You already wished this member a happy birthday this year.",
      ),
    );
    expect(await sendWish(RECIPIENT, "Hello")).toEqual({
      ok: false,
      alreadyWished: true,
      message: "You already wished this member a happy birthday this year.",
    });
  });

  it("passes on a birthday too far away in the backend's words", async () => {
    fetchMock.mockResolvedValue(
      refusal(
        409,
        "birthday_not_soon",
        "You can only wish members whose birthday is today or in the next 30 days.",
      ),
    );
    const outcome = await sendWish(RECIPIENT, "Hello");
    expect(outcome).toMatchObject({ ok: false, message: /next 30 days/ });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("changes a wish's words and marks it edited", async () => {
    fetchMock.mockResolvedValue(
      json(wish({ message: "New words", updated_at: "2026-11-27T09:00:00Z" })),
    );
    const outcome = await updateWish(WISH, "New words");
    expect(call()).toMatchObject({
      url: `http://api.test/api/v1/wishes/${WISH}`,
      method: "PATCH",
      body: { message: "New words" },
    });
    expect(outcome).toMatchObject({
      ok: true,
      wish: { message: "New words", edited: true },
    });
  });

  it("takes a wish back, and counts one already gone as taken back", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    expect(await deleteWish(WISH)).toMatchObject({ ok: true });
    expect(call()).toMatchObject({
      url: `http://api.test/api/v1/wishes/${WISH}`,
      method: "DELETE",
    });

    fetchMock.mockResolvedValueOnce(
      refusal(404, "wish_not_found", "That wish doesn't exist."),
    );
    expect(await deleteWish(WISH)).toMatchObject({ ok: true });
  });

  it("says when the server cannot be reached", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    expect(await sendWish(RECIPIENT, "Hello")).toEqual({
      ok: false,
      message: "We could not reach the server. Try again in a moment.",
    });
  });
});

describe("wishes, without a backend", () => {
  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  it("stores nothing in fixture mode, and says so", async () => {
    const outcome = await sendWish("m-07", "Hello");
    expect(outcome).toMatchObject({ ok: true, wish: null });
    expect(outcome.message).toMatch(/nothing was stored/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses in a production build with no backend", async () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(await sendWish("m-07", "Hello")).toMatchObject({ ok: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
