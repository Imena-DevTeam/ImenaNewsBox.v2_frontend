import { afterEach, describe, expect, it, vi } from "vitest";
import { ALBUM_PHOTO_MAX_BYTES, preparePhoto } from "./photos";

const file = (bytes: number, type = "image/jpeg", name = "a.jpg") =>
  new File([new Uint8Array(bytes)], name, { type });

afterEach(() => vi.unstubAllGlobals());

describe("preparePhoto", () => {
  it("sends a photograph within the cap as it is", async () => {
    const small = file(1000);
    expect(await preparePhoto(small)).toEqual({ ok: true, file: small });
  });

  it("refuses what is not a photograph", async () => {
    expect(await preparePhoto(file(10, "application/pdf", "a.pdf"))).toEqual({
      ok: false,
      reason: "not a JPEG, PNG, WebP or HEIC photograph",
    });
  });

  it("refuses a big HEIC, which a browser cannot redraw", async () => {
    expect(
      await preparePhoto(
        file(ALBUM_PHOTO_MAX_BYTES + 1, "image/heic", "a.heic"),
      ),
    ).toEqual({ ok: false, reason: "over 4 MB" });
  });

  it("refuses a big photograph the browser cannot make smaller", async () => {
    vi.stubGlobal("createImageBitmap", undefined);
    const outcome = await preparePhoto(file(ALBUM_PHOTO_MAX_BYTES + 1));
    expect(outcome).toEqual({
      ok: false,
      reason: "over 4 MB, and could not be made smaller",
    });
  });
});
