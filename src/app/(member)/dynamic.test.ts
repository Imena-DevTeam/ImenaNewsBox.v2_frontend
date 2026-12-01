// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { describe, expect, it } from "vitest";

const MEMBER = join(process.cwd(), "src", "app", "(member)");

const segments = readdirSync(MEMBER, { recursive: true, encoding: "utf8" })
  .filter((file) => ["page.tsx", "layout.tsx"].includes(basename(file)))
  .map((file) => ({ file, source: readFileSync(join(MEMBER, file), "utf8") }));

/* A build that has no API_URL would otherwise save the redirect away from
   each page as the page itself, and serve it to people who are signed in. */
describe("the member pages", () => {
  it("are never prerendered", () => {
    const layout = segments.find(({ file }) => file === "layout.tsx");
    expect(layout?.source).toMatch(
      /^export const dynamic = "force-dynamic";$/m,
    );
  });

  it("are not made static again further down", () => {
    expect(segments.length).toBeGreaterThan(15);
    const overriding = segments
      .filter(({ file }) => file !== "layout.tsx")
      .filter(({ source }) => /export const (dynamic|revalidate) /.test(source))
      .map(({ file }) => file);
    expect(overriding).toEqual([]);
  });
});
