import { describe, expect, it } from "vitest";
import { fromMarkup } from "./markup";
import { reading } from "./writing";

const read = (body: string) => reading(fromMarkup(body));

describe("reading", () => {
  it("counts nothing for an empty body", () => {
    expect(read("   \n\n  ")).toEqual({ words: 0, minutes: 0, paragraphs: 0 });
  });

  /* Never "0 min read" for a post that exists. */
  it("rounds a short post up to a minute", () => {
    expect(read("Two words").minutes).toBe(1);
  });

  it("reads 200 words as a minute, and 500 as three, as the story page does", () => {
    expect(read(Array(200).fill("word").join(" ")).minutes).toBe(1);
    expect(read(Array(500).fill("word").join(" ")).minutes).toBe(3);
  });

  it("counts paragraphs on blank lines, and every list item", () => {
    const body = "First para.\nStill first.\n\n- one\n- two\n\n\nThird.";
    expect(read(body).paragraphs).toBe(4);
  });

  it("does not count the marks as words", () => {
    expect(read("## **one**   two \n - three").words).toBe(3);
  });
});
