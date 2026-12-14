import { afterEach, describe, expect, it, vi } from "vitest";
import { describeFailures, uploadPhotos } from "./uploadPhotos";

const addAlbumPhoto = vi.fn();
vi.mock("@/app/actions/albums", () => ({
  addAlbumPhoto: (...args: unknown[]) => addAlbumPhoto(...args),
}));

const file = (name: string, type = "image/jpeg") =>
  new File([new Uint8Array(10)], name, { type });

afterEach(() => addAlbumPhoto.mockReset());

describe("uploadPhotos", () => {
  it("sends each photograph on its own, in order, and carries on past a refusal", async () => {
    addAlbumPhoto
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({
        ok: false,
        message: "That photograph is over 4 MB.",
      })
      .mockResolvedValueOnce({ ok: true });
    const progress: string[] = [];

    const report = await uploadPhotos(
      "album-1",
      [file("one.jpg"), file("two.jpg"), file("three.jpg")],
      (done, total) => progress.push(`${done}/${total}`),
    );

    expect(addAlbumPhoto).toHaveBeenCalledTimes(3);
    const sent = addAlbumPhoto.mock.calls.map(
      ([, form]) => ((form as FormData).get("photo") as File).name,
    );
    expect(sent).toEqual(["one.jpg", "two.jpg", "three.jpg"]);
    expect(report).toEqual({
      added: 2,
      addedAt: [0, 2],
      failed: [{ name: "two.jpg", reason: "That photograph is over 4 MB." }],
    });
    expect(progress).toEqual(["0/3", "1/3", "2/3", "3/3"]);
  });

  it("does not send what is not a photograph", async () => {
    const report = await uploadPhotos("album-1", [
      file("notes.pdf", "application/pdf"),
    ]);
    expect(addAlbumPhoto).not.toHaveBeenCalled();
    expect(report.failed).toHaveLength(1);
  });

  it("says which did not go in, and why", () => {
    expect(describeFailures([{ name: "a.jpg", reason: "over 4 MB" }])).toBe(
      "1 photograph could not be added: a.jpg (over 4 MB).",
    );
    expect(describeFailures([])).toBe("");
  });
});
