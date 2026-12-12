import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/* Full zod does not tree-shake: one import of it in a file the browser
   loads put 24 kB on every page with a form. Only server code may use it. */
const SERVER_ONLY = [
  join("src", "app", "actions"),
  join("src", "lib", "env.ts"),
];

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("zod in the browser", () => {
  it("only server code imports the full zod", () => {
    const offenders = sources("src").filter(
      (path) =>
        !SERVER_ONLY.some((allowed) => path.startsWith(allowed)) &&
        /from "zod"/.test(readFileSync(path, "utf8")),
    );
    expect(offenders).toEqual([]);
  });
});
