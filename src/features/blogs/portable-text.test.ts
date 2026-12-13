import { describe, expect, it } from "vitest";
import type { TextBlock } from "@/types/post";
import {
  bodyLosses,
  groupLists,
  readBody,
  readingMinutes,
  safeHref,
  type ListNode,
} from "./portable-text";

const span = (text: string, marks: string[] = []) => ({
  _type: "span",
  text,
  marks,
});

const block = (extra: Record<string, unknown>) => ({
  _type: "block",
  style: "normal",
  markDefs: [],
  children: [span("Words.")],
  ...extra,
});

describe("readBody", () => {
  it("keeps the styles, the marks and the links the editor makes", () => {
    const [heading, text] = readBody([
      block({ _key: "a", style: "h2", children: [span("A heading")] }),
      block({
        _key: "b",
        markDefs: [{ _type: "link", _key: "l1", href: "https://imena.rw" }],
        children: [span("Bold ", ["strong"]), span("and linked", ["em", "l1"])],
      }),
    ]);
    expect(heading).toMatchObject({ key: "a", style: "h2" });
    expect(text!.spans).toEqual([
      { text: "Bold ", marks: ["strong"], href: null },
      { text: "and linked", marks: ["em"], href: "https://imena.rw" },
    ]);
  });

  it("never keeps a link that could run code, but keeps its words", () => {
    const [text] = readBody([
      block({
        markDefs: [{ _type: "link", _key: "bad", href: "javascript:alert(1)" }],
        children: [span("click me", ["bad"])],
      }),
    ]);
    expect(text!.spans).toEqual([{ text: "click me", marks: [], href: null }]);
  });

  it("leaves out what it cannot show: pictures, empty lines, unknown spans", () => {
    const body = readBody([
      { _type: "image", asset: { _ref: "image-1" } },
      block({ children: [span("   ")] }),
      block({ children: [{ _type: "mention", text: "x" }, span("Kept.")] }),
      "nonsense",
      null,
    ]);
    expect(body).toHaveLength(1);
    expect(body[0]!.spans.map((s) => s.text)).toEqual(["Kept."]);
  });

  it("reads an unknown style as a paragraph and an unknown mark as none", () => {
    const [text] = readBody([
      block({ style: "pullquote", children: [span("Hi", ["sparkle"])] }),
    ]);
    expect(text).toMatchObject({ style: "normal", listItem: null, level: 1 });
    expect(text!.spans[0]!.marks).toEqual([]);
  });

  it("names a block with no key by its place", () => {
    const body = readBody([block({}), block({})]);
    expect(body.map((b) => b.key)).toEqual(["block-0", "block-1"]);
  });

  it("is empty for a body that is not a list", () => {
    expect(readBody(undefined)).toEqual([]);
    expect(readBody({})).toEqual([]);
  });
});

describe("safeHref", () => {
  it.each([
    ["https://example.com", true],
    ["http://example.com/a?b=c", true],
    ["mailto:family@example.com", true],
    ["javascript:alert(1)", false],
    ["data:text/html,hi", false],
    ["/blogs", false],
    ["", false],
  ])("%s", (href, safe) => {
    expect(safeHref(href) !== null).toBe(safe);
  });
});

describe("groupLists", () => {
  const item = (
    key: string,
    listItem: "bullet" | "number",
    level = 1,
  ): TextBlock => ({
    key,
    style: "normal",
    listItem,
    level,
    spans: [{ text: key, marks: [], href: null }],
  });
  const para = (key: string): TextBlock => ({
    key,
    style: "normal",
    listItem: null,
    level: 1,
    spans: [{ text: key, marks: [], href: null }],
  });

  it("makes one list of a run of items, and ends it at a paragraph", () => {
    const nodes = groupLists([
      para("p1"),
      item("a", "bullet"),
      item("b", "bullet"),
      para("p2"),
      item("c", "bullet"),
    ]);
    expect(nodes.map((n) => n.kind)).toEqual([
      "block",
      "list",
      "block",
      "list",
    ]);
    expect((nodes[1] as ListNode).items.map((i) => i.key)).toEqual(["a", "b"]);
  });

  it("nests a deeper item under the one before it", () => {
    const [list] = groupLists([
      item("a", "number"),
      item("a1", "bullet", 2),
      item("a2", "bullet", 2),
      item("b", "number"),
    ]) as ListNode[];
    expect(list!.type).toBe("number");
    expect(list!.items.map((i) => i.key)).toEqual(["a", "b"]);
    const nested = list!.items[0]!.lists[0]!;
    expect(nested.type).toBe("bullet");
    expect(nested.items.map((i) => i.key)).toEqual(["a1", "a2"]);
  });

  it("starts a new list when the kind changes at the same depth", () => {
    const nodes = groupLists([item("a", "bullet"), item("b", "number")]);
    expect(nodes).toHaveLength(2);
    expect((nodes[1] as ListNode).type).toBe("number");
  });

  it("keeps a list that starts deeper than anything before it", () => {
    const [list] = groupLists([item("deep", "bullet", 2)]) as ListNode[];
    expect(list!.items[0]!.spans).toEqual([]);
    expect(list!.items[0]!.lists[0]!.items[0]!.key).toBe("deep");
  });
});

describe("readingMinutes", () => {
  it("is at least a minute, and counts the words at 200 a minute", () => {
    const words = (n: number) =>
      readBody([block({ children: [span(Array(n).fill("word").join(" "))] })]);
    expect(readingMinutes([])).toBe(1);
    expect(readingMinutes(words(200))).toBe(1);
    expect(readingMinutes(words(201))).toBe(2);
  });
});

describe("bodyLosses", () => {
  it("finds nothing in a body the editor makes", () => {
    expect(
      bodyLosses([
        block({ style: "h2" }),
        block({ listItem: "bullet", level: 2 }),
        block({
          markDefs: [{ _type: "link", _key: "l1", href: "https://imena.rw" }],
          children: [span("linked", ["strong", "l1"])],
        }),
      ]),
    ).toEqual([]);
  });

  it("names what reading the body would leave out", () => {
    expect(
      bodyLosses([
        { _type: "image", asset: { _ref: "image-1" } },
        block({ style: "lead" }),
        block({
          markDefs: [
            { _type: "link", _key: "l1", href: "/blogs/another-story" },
            { _type: "footnote", _key: "f1", text: "See above." },
          ],
          children: [
            span("relative", ["l1"]),
            span("noted", ["f1"]),
            span("glowing", ["highlight"]),
          ],
        }),
      ]),
    ).toEqual([
      "a picture",
      "a paragraph style",
      "a link this site cannot open",
      "a note on some words",
      "a text style",
    ]);
  });
});
