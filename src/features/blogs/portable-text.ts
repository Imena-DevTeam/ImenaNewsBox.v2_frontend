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
