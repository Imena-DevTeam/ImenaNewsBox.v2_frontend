// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

const viewer = vi.hoisted(() => ({ value: null as unknown }));
vi.mock("@/lib/viewer", () => ({ getViewer: async () => viewer.value }));

const { loadSearchCommands } = await import("./search");

afterEach(() => vi.unstubAllEnvs());

describe("loadSearchCommands", () => {
  it("gives the family's directory to nobody who is not signed in", async () => {
    viewer.value = null;
    expect(await loadSearchCommands()).toEqual({
      ok: false,
      message: "Log in to search the family.",
    });
  });

  it("answers with people, stories and albums, and no pages", async () => {
    vi.stubEnv("API_URL", "");
    viewer.value = { id: "fixture-member", role: "member" };

    const outcome = await loadSearchCommands();

    expect(outcome.ok).toBe(true);
    const groups = new Set(
      outcome.ok ? outcome.commands.map((c) => c.group) : [],
    );
    expect(groups).toEqual(new Set(["People", "Stories", "Albums"]));
  });
});
