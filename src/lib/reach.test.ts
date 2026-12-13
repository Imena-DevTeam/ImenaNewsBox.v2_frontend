import { describe, expect, it } from "vitest";
import { UNREACHED, reach } from "./reach";

type Outcome = { ok: true; saved: number } | { ok: false; message: string };

describe("reach", () => {
  it("passes the action's own answer through", async () => {
    const answer: Outcome = { ok: false, message: "That name is taken." };
    await expect(reach(Promise.resolve(answer))).resolves.toBe(answer);
  });

  it("turns a call that never came back into a refusal", async () => {
    const failed: Promise<Outcome> = Promise.reject(
      new TypeError("Failed to fetch"),
    );
    await expect(reach(failed)).resolves.toEqual({
      ok: false,
      message: UNREACHED,
    });
  });

  it("will not stand in for a refusal that says more than a message", () => {
    type Invitation =
      { ok: true } | { ok: false; invalid: boolean; message: string };
    const call = Promise.resolve<Invitation>({ ok: true });
    // @ts-expect-error A made-up refusal could not say whether the link is spent.
    void reach(call);
  });
});
