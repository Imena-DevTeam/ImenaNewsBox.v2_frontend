import { describe, expect, it } from "vitest";
import { photoLoader } from "./image-loader";

const CLOUDINARY =
  "https://res.cloudinary.com/demo/image/upload/v1712/imena-newsbox/production/album-photos/a.jpg";
const SANITY =
  "https://cdn.sanity.io/images/p1/production/abc-1000x500.jpg?rect=0,0,1000,400";

describe("photoLoader", () => {
  it("has Cloudinary make the size, never larger, in the browser's best format", () => {
    expect(photoLoader(CLOUDINARY)!({ src: CLOUDINARY, width: 640 })).toBe(
      "https://res.cloudinary.com/demo/image/upload/c_limit,w_640,q_auto,f_auto/v1712/imena-newsbox/production/album-photos/a.jpg",
    );
  });

  it("passes a chosen quality on to Cloudinary", () => {
    expect(
      photoLoader(CLOUDINARY)!({ src: CLOUDINARY, width: 320, quality: 60 }),
    ).toContain("/upload/c_limit,w_320,q_60,f_auto/");
  });

  it("has Sanity make the size and keeps the crop it already carries", () => {
    const url = new URL(photoLoader(SANITY)!({ src: SANITY, width: 828 }));
    expect(url.searchParams.get("rect")).toBe("0,0,1000,400");
    expect(url.searchParams.get("w")).toBe("828");
    expect(url.searchParams.get("fit")).toBe("max");
    expect(url.searchParams.get("auto")).toBe("format");
  });

  it("leaves every other photograph to Next's own optimizer", () => {
    expect(photoLoader("/_next/static/media/hero.abc.jpg")).toBeUndefined();
    expect(
      photoLoader("https://lh3.googleusercontent.com/a/x"),
    ).toBeUndefined();
    expect(
      photoLoader("https://res.cloudinary.com/demo/raw/upload/file.pdf"),
    ).toBeUndefined();
  });
});
