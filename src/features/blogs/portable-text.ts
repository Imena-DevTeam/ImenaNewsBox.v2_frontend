import type {
  ListType,
  TextBlock,
  TextMark,
  TextSpan,
  TextStyle,
} from "@/types/post";

/**
 * Reading a post's body, which is Portable Text as Sanity stores it.
 *
 * The backend only accepts the block set the Studio's editor makes, but a
 * post written in the Studio reaches us unchecked. So this reads
 * defensively: anything that is not a text block is left out, an unknown
 * style reads as a paragraph, an unknown mark is ignored, and a link that is
 * not http, https or mailto loses its link and keeps its words. A
 * `javascript:` address must never reach an `href`.
 */

const STYLES = new Set<TextStyle>([
  "normal",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "blockquote",
]);

const MARKS = new Set<TextMark>([
  "strong",
  "em",
  "code",
  "underline",
  "strike-through",
]);

const MAX_LEVEL = 10;

type Raw = Record<string, unknown>;

function isRecord(value: unknown): value is Raw {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The address when it is one a reader may safely be sent to, else null. */
export function safeHref(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const href = value.trim();
  try {
    const { protocol } = new URL(href);
    return ["http:", "https:", "mailto:"].includes(protocol) ? href : null;
  } catch {
    return null;
  }
}

function linksOf(block: Raw): Map<string, string | null> {
  const links = new Map<string, string | null>();
  if (!Array.isArray(block.markDefs)) return links;
  for (const def of block.markDefs) {
    if (isRecord(def) && typeof def._key === "string") {
      links.set(def._key, def._type === "link" ? safeHref(def.href) : null);
    }
  }
  return links;
}

function readSpan(
  child: unknown,
  links: Map<string, string | null>,
): TextSpan | null {
  if (!isRecord(child) || child._type !== "span") return null;
  if (typeof child.text !== "string" || child.text === "") return null;
  const marks: TextMark[] = [];
  let href: string | null = null;
  for (const mark of Array.isArray(child.marks) ? child.marks : []) {
    if (typeof mark !== "string") continue;
    if (MARKS.has(mark as TextMark)) marks.push(mark as TextMark);
    else href ??= links.get(mark) ?? null;
  }
  return { text: child.text, marks, href };
}

function readBlock(raw: unknown, index: number): TextBlock | null {
  if (!isRecord(raw) || raw._type !== "block") return null;
  const links = linksOf(raw);
  const spans = (Array.isArray(raw.children) ? raw.children : [])
    .map((child) => readSpan(child, links))
    .filter((span): span is TextSpan => span !== null);
  /* The Studio keeps an empty paragraph for every blank line. */
  if (spans.every((span) => span.text.trim() === "")) return null;

  const style = STYLES.has(raw.style as TextStyle)
    ? (raw.style as TextStyle)
    : "normal";
  const listItem =
    raw.listItem === "bullet" || raw.listItem === "number"
      ? (raw.listItem as ListType)
      : null;
  const level =
    typeof raw.level === "number" && Number.isInteger(raw.level)
      ? Math.min(Math.max(raw.level, 1), MAX_LEVEL)
      : 1;
  const key =
    typeof raw._key === "string" && raw._key ? raw._key : `block-${index}`;
  return { key, style, listItem, level, spans };
}

/** A post's body, as blocks this frontend knows how to show. */
export function readBody(raw: unknown): TextBlock[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(readBlock)
    .filter((block): block is TextBlock => block !== null);
}

/**
 * What `readBody` leaves out of a body or reads as something plainer, in
 * words a writer understands. Empty when the blocks it reads are the whole
 * post, so writing them back would lose nothing.
 *
 * The studio's editor writes back what was read. A post written in Sanity
 * Studio can hold more than that (a picture, a style of its own, a link to
 * a page on this site), and correcting one word must not take those out.
 */
export function bodyLosses(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const lost = new Set<string>();
  for (const block of raw) {
    if (!isRecord(block) || block._type !== "block") {
      lost.add(
        isRecord(block) && block._type === "image"
          ? "a picture"
          : "an item that is not text",
      );
      continue;
    }
    if (block.style !== undefined && !STYLES.has(block.style as TextStyle)) {
      lost.add("a paragraph style");
    }
    if (
      block.listItem !== undefined &&
      block.listItem !== "bullet" &&
      block.listItem !== "number"
    ) {
      lost.add("a kind of list");
    }
    if (typeof block.level === "number" && block.level > MAX_LEVEL) {
      lost.add("a deeply nested list");
    }
    const defs = new Map<string, Raw>();
    for (const def of Array.isArray(block.markDefs) ? block.markDefs : []) {
      if (isRecord(def) && typeof def._key === "string") {
        defs.set(def._key, def);
      }
    }
    for (const child of Array.isArray(block.children) ? block.children : []) {
      if (!isRecord(child) || child._type !== "span") {
        lost.add("an item inside a paragraph");
        continue;
      }
      const marks = Array.isArray(child.marks) ? child.marks : [];
      let links = 0;
      for (const mark of marks) {
        if (typeof mark !== "string" || MARKS.has(mark as TextMark)) continue;
        const def = defs.get(mark);
        if (!def) lost.add("a text style");
        else if (def._type !== "link") lost.add("a note on some words");
        else if (!safeHref(def.href)) lost.add("a link this site cannot open");
        else links += 1;
      }
      /* Only one link per piece of text is kept. */
      if (links > 1) lost.add("a second link on the same words");
    }
  }
  return [...lost];
}

/* ------------------------------------------------------------------ */
/* Lists                                                               */
/* ------------------------------------------------------------------ */

/**
 * Portable Text has no list blocks: a list is a run of blocks that each say
 * they are a list item, and how deep. These are the lists those runs make.
 */
export interface ListNode {
  kind: "list";
  key: string;
  type: ListType;
  items: ListItemNode[];
}

export interface ListItemNode {
  key: string;
  spans: TextSpan[];
  /** Lists nested under this item. */
  lists: ListNode[];
}

export type BodyNode = { kind: "block"; block: TextBlock } | ListNode;

export function groupLists(blocks: TextBlock[]): BodyNode[] {
  const nodes: BodyNode[] = [];
  /* The open lists, outermost first: `open[n]` is the list at level n + 1. */
  let open: ListNode[] = [];

  for (const block of blocks) {
    if (!block.listItem) {
      open = [];
      nodes.push({ kind: "block", block });
      continue;
    }
    const { level, listItem: type } = block;
    open = open.slice(0, level);
    if (open.length === level && open[level - 1]!.type !== type) {
      open = open.slice(0, level - 1);
    }
    while (open.length < level) {
      const list: ListNode = {
        kind: "list",
        key: `${block.key}-list-${open.length}`,
        type,
        items: [],
      };
      const parent = open.at(-1);
      if (!parent) {
        nodes.push(list);
      } else {
        /* A list that starts deeper than the item before it still needs an
           item to hang from. */
        let item = parent.items.at(-1);
        if (!item) {
          item = { key: `${list.key}-holder`, spans: [], lists: [] };
          parent.items.push(item);
        }
        item.lists.push(list);
      }
      open.push(list);
    }
    open[level - 1]!.items.push({
      key: block.key,
      spans: block.spans,
      lists: [],
    });
  }
  return nodes;
}

/* ------------------------------------------------------------------ */
/* Reading time                                                        */
/* ------------------------------------------------------------------ */

const WORDS_PER_MINUTE = 200;

/** Minutes to read the body, at least one. */
export function readingMinutes(blocks: TextBlock[]): number {
  const words = blocks
    .flatMap((block) => block.spans)
    .map((span) => span.text)
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

/** A paragraph of plain text, as a block: how the sample posts are written. */
export function paragraph(text: string, key: string): TextBlock {
  return {
    key,
    style: "normal",
    listItem: null,
    level: 1,
    spans: [{ text, marks: [], href: null }],
  };
}
