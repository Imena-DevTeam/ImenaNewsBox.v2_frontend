import { describe, expect, it } from "vitest";
import { readBody } from "@/features/blogs/portable-text";
import type { TextBlock, TextSpan } from "@/types/post";
import {
  fromMarkup,
  linkTarget,
  readInline,
  toMarkup,
  toWireBody,
} from "./markup";

const plain = (text: string): TextSpan => ({ text, marks: [], href: null });

function block(
  spans: TextSpan[],
  extra: Partial<Omit<TextBlock, "spans">> = {},
): TextBlock {
  return {
    key: "k",
    style: "normal",
    listItem: null,
    level: 1,
    spans,
    ...extra,
  };
}

/** Keys are the one thing a round trip does not keep. */
function shape(blocks: TextBlock[]) {
  return blocks.map(({ key: _key, ...rest }) => rest);
}

describe("fromMarkup", () => {
  it("splits paragraphs on blank lines and keeps a single line break", () => {
    const blocks = fromMarkup("First line\nsame paragraph\n\nSecond");
    expect(shape(blocks)).toEqual(
      shape([
        block([plain("First line\nsame paragraph")]),
        block([plain("Second")]),
      ]),
    );
  });

  it("reads headings, quotes and nested lists", () => {
    const blocks = fromMarkup(
      [
        "## The day",
        "",
        "> Said once",
        "> and again",
        "",
        "- one",
        "  - one and a half",
        "1. first",
      ].join("\n"),
    );
    expect(blocks.map((one) => [one.style, one.listItem, one.level])).toEqual([
      ["h2", null, 1],
      ["blockquote", null, 1],
      ["normal", "bullet", 1],
      ["normal", "bullet", 2],
      ["normal", "number", 1],
    ]);
    expect(blocks[1]?.spans[0]?.text).toBe("Said once\nand again");
  });

  it("reads marks, nested and overlapping", () => {
    expect(readInline("a **bold *both*** c")).toEqual([
      plain("a "),
      { text: "bold ", marks: ["strong"], href: null },
      { text: "both", marks: ["strong", "em"], href: null },
      plain(" c"),
    ]);
    expect(readInline("__u__ ~~s~~ `c`")).toEqual([
      { text: "u", marks: ["underline"], href: null },
      plain(" "),
      { text: "s", marks: ["strike-through"], href: null },
      plain(" "),
      { text: "c", marks: ["code"], href: null },
    ]);
  });

  it("leaves a mark with no partner as it was written", () => {
    expect(readInline("5 * 3 = 15")).toEqual([plain("5 * 3 = 15")]);
    expect(readInline("**half")).toEqual([plain("**half")]);
  });

  it("reads links, and drops the link but keeps the words of a bad one", () => {
    expect(readInline("see [the **photos**](https://example.org/a)")).toEqual([
      plain("see "),
      { text: "the ", marks: [], href: "https://example.org/a" },
      { text: "photos", marks: ["strong"], href: "https://example.org/a" },
    ]);
    expect(readInline("[run](javascript:alert(1))")).toEqual([plain("run")]);
    expect(readInline("[no end](https://x.org")).toEqual([
      plain("[no end](https://x.org"),
    ]);
  });

  it("drops blocks with nothing in them", () => {
    expect(fromMarkup("\n\n  \n- \n#  \n")).toEqual([]);
  });
});

describe("linkTarget", () => {
  it("takes a bare site to the web and a bare address to email", () => {
    expect(linkTarget("www.example.org/x")).toBe("https://www.example.org/x");
    expect(linkTarget("aunt@example.org")).toBe("mailto:aunt@example.org");
    expect(linkTarget("http://example.org")).toBe("http://example.org");
    expect(linkTarget("javascript:alert(1)")).toBeNull();
    expect(linkTarget("ftp://example.org")).toBeNull();
  });
});

describe("toMarkup and back", () => {
  const studio = readBody([
    {
      _type: "block",
      _key: "a",
      style: "h1",
      markDefs: [],
      children: [{ _type: "span", text: "The # sign and *stars*", marks: [] }],
    },
    {
      _type: "block",
      _key: "b",
      style: "normal",
      markDefs: [{ _type: "link", _key: "m1", href: "https://a.org/b_(c)" }],
      children: [
        { _type: "span", text: "Plain, ", marks: [] },
        { _type: "span", text: "bold", marks: ["strong"] },
        { _type: "span", text: " and ", marks: ["strong", "em"] },
        { _type: "span", text: "linked [1]", marks: ["m1", "underline"] },
        { _type: "span", text: " snake_case \\ ~tilde~ `tick`", marks: [] },
      ],
    },
    {
      _type: "block",
      _key: "c",
      style: "normal",
      listItem: "number",
      level: 1,
      markDefs: [],
      children: [{ _type: "span", text: "first", marks: ["code"] }],
    },
    {
      _type: "block",
      _key: "d",
      style: "normal",
      listItem: "bullet",
      level: 2,
      markDefs: [],
      children: [{ _type: "span", text: "- not a marker", marks: [] }],
    },
    {
      _type: "block",
      _key: "e",
      style: "normal",
      listItem: "number",
      level: 1,
      markDefs: [],
      children: [{ _type: "span", text: "second", marks: [] }],
    },
    {
      _type: "block",
      _key: "f",
      style: "normal",
      markDefs: [],
      children: [
        { _type: "span", text: "1. looks numbered\n> looks quoted", marks: [] },
      ],
    },
    {
      _type: "block",
      _key: "g",
      style: "blockquote",
      markDefs: [],
      children: [{ _type: "span", text: "Quoted", marks: ["strike-through"] }],
    },
  ]);

  it("writes a Studio post in marks a writer can read", () => {
    expect(toMarkup(studio)).toBe(
      [
        "# The # sign and \\*stars\\*",
        "",
        "Plain, **bold* and ***[__linked \\[1\\]__](https://a.org/b_%28c%29) snake\\_case \\\\ \\~tilde\\~ \\`tick\\`",
        "",
        "1. `first`",
        "  - \\- not a marker",
        "2. second",
        "",
        "1\\. looks numbered",
        "\\> looks quoted",
        "",
        "> ~~Quoted~~",
      ].join("\n"),
    );
  });

  it("reads back to the same blocks", () => {
    const back = fromMarkup(toMarkup(studio));
    const links = back[1]?.spans.filter((span) => span.href);
    expect(links?.[0]?.href).toBe("https://a.org/b_%28c%29");
    const strip = (blocks: TextBlock[]) =>
      shape(blocks).map((one) => ({
        ...one,
        spans: one.spans.map((span) => ({ ...span, href: Boolean(span.href) })),
      }));
    expect(strip(back)).toEqual(strip(studio));
  });

  it("is stable: writing what it read gives the same words", () => {
    const once = toMarkup(studio);
    expect(toMarkup(fromMarkup(once))).toBe(once);
  });
});

describe("toWireBody", () => {
  it("names each link once per block and leaves keys to the backend", () => {
    const [wire] = toWireBody(
      fromMarkup("[a](https://x.org) and [b](https://x.org) **c**"),
    );
    expect(wire).toEqual({
      _type: "block",
      style: "normal",
      markDefs: [{ _type: "link", _key: "link1", href: "https://x.org" }],
      children: [
        { _type: "span", text: "a", marks: ["link1"] },
        { _type: "span", text: " and ", marks: [] },
        { _type: "span", text: "b", marks: ["link1"] },
        { _type: "span", text: " ", marks: [] },
        { _type: "span", text: "c", marks: ["strong"] },
      ],
    });
  });

  it("carries list items with their level", () => {
    const [wire] = toWireBody(fromMarkup("  - deep"));
    expect(wire).toMatchObject({ listItem: "bullet", level: 2 });
  });
});
