import { safeHref } from "@/features/blogs/portable-text";
import type {
  ListType,
  TextBlock,
  TextMark,
  TextSpan,
  TextStyle,
} from "@/types/post";
import type { PortableTextBlock } from "@/types/wire";

/**
 * The words in the editor, and the blocks the backend stores.
 *
 * A post is written in a plain textarea, with a few marks borrowed from
 * Markdown for what the blog can show:
 *
 * | Written            | Becomes                |
 * | ------------------ | ---------------------- |
 * | a blank line       | a new paragraph        |
 * | `# ` to `###### `  | a heading              |
 * | `> `               | a quotation            |
 * | `- ` or `1. `      | a list item; two spaces in per level |
 * | `**words**`        | bold                   |
 * | `*words*`          | italic                 |
 * | `__words__`        | underlined             |
 * | `~~words~~`        | struck through         |
 * | `` `words` ``      | code                   |
 * | `[words](address)` | a link                 |
 *
 * It has to go both ways. A post written in Sanity Studio has headings,
 * lists and links of its own, and opening it here to mend a typo must not
 * flatten it, so `toMarkup` writes every block `readBody` keeps in these
 * marks and `fromMarkup` reads them back to the same blocks. A character
 * that would be read as a mark is written with a backslash in front.
 *
 * The one loss is whitespace: lines are trimmed and blank lines inside a
 * paragraph close up, as they do on the page anyway.
 */

/* Two-character marks first, so `**` is never read as two `*`. */
const DELIMITERS: [string, TextMark][] = [
  ["**", "strong"],
  ["__", "underline"],
  ["~~", "strike-through"],
  ["*", "em"],
  ["`", "code"],
];

const MARK_ORDER: TextMark[] = [
  "strong",
  "em",
  "underline",
  "strike-through",
  "code",
];

const DELIMITER_OF = new Map(DELIMITERS.map(([raw, mark]) => [mark, raw]));

/** What a backslash may stand in front of. */
const ESCAPABLE = /[\\`*_~[\]()#>+\-.!|{}]/;

/** Two spaces of indent per list level. */
const INDENT = "  ";

const MAX_LEVEL = 10;

/* ------------------------------------------------------------------ */
/* Blocks to words                                                     */
/* ------------------------------------------------------------------ */

function escapeText(text: string): string {
  return text.replace(/[\\`*_~[\]]/g, "\\$&");
}

/** Brackets and spaces would end the link early. */
function escapeHref(href: string): string {
  return href.replace(/[()\s\\]/g, (char) =>
    char === "(" ? "%28" : char === ")" ? "%29" : char === "\\" ? "%5C" : "%20",
  );
}

function sortedMarks(marks: Iterable<TextMark>): TextMark[] {
  const held = new Set(marks);
  return MARK_ORDER.filter((mark) => held.has(mark));
}

/** A run of spans as one line of marks. */
function inline(spans: TextSpan[]): string {
  let out = "";
  const open = new Set<TextMark>();
  let href: string | null = null;

  const closeAll = () => {
    for (const mark of [...sortedMarks(open)].reverse()) {
      out += DELIMITER_OF.get(mark);
    }
    open.clear();
  };

  for (const span of spans) {
    if (span.href !== href) {
      /* A link is read on its own, so no mark crosses its brackets. */
      closeAll();
      if (href !== null) out += `](${escapeHref(href)})`;
      if (span.href !== null) out += "[";
      href = span.href;
    }
    const wanted = new Set(span.marks);
    for (const mark of [...sortedMarks(open)].reverse()) {
      if (!wanted.has(mark)) {
        out += DELIMITER_OF.get(mark);
        open.delete(mark);
      }
    }
    for (const mark of sortedMarks(wanted)) {
      if (!open.has(mark)) {
        out += DELIMITER_OF.get(mark);
        open.add(mark);
      }
    }
    out += escapeText(span.text);
  }
  closeAll();
  if (href !== null) out += `](${escapeHref(href)})`;
  return out;
}

/** A line that starts like a heading, quote or list item, but is not one. */
const LOOKS_LIKE_BLOCK = /^(\s*)(#{1,6}(?=\s|$)|>|[-+](?=\s)|\d+(?=[.)]\s))/;

function guardLine(line: string): string {
  const match = LOOKS_LIKE_BLOCK.exec(line);
  if (!match) return line;
  const [whole, space = "", marker = ""] = match;
  /* A number's escape goes on the stop after it: `1\. `. */
  if (/^\d/.test(marker)) return `${whole}\\${line.slice(whole.length)}`;
  return `${space}\\${line.slice(space.length)}`;
}

function linesOf(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map(guardLine);
}

/** The blocks `readBody` keeps, as the words the editor shows. */
export function toMarkup(blocks: TextBlock[]): string {
  let out = "";
  let previousWasItem = false;
  /* How far each level of a numbered list has counted. */
  const counters: number[] = [];

  for (const block of blocks) {
    const lines = linesOf(inline(block.spans));
    if (lines.length === 0) continue;

    let text: string;
    if (block.listItem) {
      const level = Math.min(Math.max(block.level, 1), MAX_LEVEL);
      counters.length = block.listItem === "number" ? level : level - 1;
      const marker =
        block.listItem === "number"
          ? `${(counters[level - 1] = (counters[level - 1] ?? 0) + 1)}.`
          : "-";
      const pad = INDENT.repeat(level - 1);
      text = [
        `${pad}${marker} ${lines[0]}`,
        ...lines.slice(1).map((line) => `${pad}${INDENT}${line}`),
      ].join("\n");
    } else {
      counters.length = 0;
      if (block.style === "blockquote") {
        text = lines.map((line) => `> ${line}`).join("\n");
      } else if (block.style.startsWith("h")) {
        /* A heading is one line. */
        const depth = Number(block.style.slice(1));
        text = `${"#".repeat(depth)} ${lines.join(" ")}`;
      } else {
        text = lines.join("\n");
      }
    }

    const together = previousWasItem && block.listItem !== null;
    out += out ? (together ? "\n" : "\n\n") : "";
    out += text;
    previousWasItem = block.listItem !== null;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Words to blocks                                                     */
/* ------------------------------------------------------------------ */

type Token =
  | { kind: "text"; value: string }
  | { kind: "mark"; mark: TextMark; raw: string }
  | { kind: "link"; inner: string; href: string };

/** Where `[words](address)` ends, when `start` opens one. */
function linkAt(
  text: string,
  start: number,
): { inner: string; href: string; next: number } | null {
  for (let at = start + 1; at < text.length; at++) {
    const char = text[at];
    if (char === "\\") {
      at++;
      continue;
    }
    if (char === "[") return null;
    if (char !== "]") continue;
    if (text[at + 1] !== "(") return null;
    let depth = 0;
    for (let end = at + 2; end < text.length; end++) {
      const inHref = text[end];
      if (inHref === "\n") return null;
      if (inHref === "(") depth++;
      if (inHref === ")") {
        if (depth === 0) {
          return {
            inner: text.slice(start + 1, at),
            href: text.slice(at + 2, end),
            next: end + 1,
          };
        }
        depth--;
      }
    }
    return null;
  }
  return null;
}

function tokenize(text: string, links: boolean): Token[] {
  const tokens: Token[] = [];
  let buffer = "";
  const flush = () => {
    if (buffer) tokens.push({ kind: "text", value: buffer });
    buffer = "";
  };

  for (let at = 0; at < text.length;) {
    const char = text[at] as string;
    const next = text[at + 1];
    if (char === "\\" && next !== undefined && ESCAPABLE.test(next)) {
      buffer += next;
      at += 2;
      continue;
    }
    if (links && char === "[") {
      const link = linkAt(text, at);
      if (link) {
        flush();
        tokens.push({ kind: "link", inner: link.inner, href: link.href });
        at = link.next;
        continue;
      }
    }
    const delimiter = DELIMITERS.find(([raw]) => text.startsWith(raw, at));
    if (delimiter) {
      flush();
      tokens.push({ kind: "mark", mark: delimiter[1], raw: delimiter[0] });
      at += delimiter[0].length;
      continue;
    }
    buffer += char;
    at++;
  }
  flush();
  return tokens;
}

/**
 * Where a link may go. A bare `www.example.org` is taken to mean the web
 * and a bare address to mean an email; anything else must be http(s) or
 * mailto, or it keeps its words and loses its link, as on the page.
 */
export function linkTarget(raw: string): string | null {
  const href = raw.trim();
  if (/^[^@\s/:]+@[^@\s/]+\.[^@\s/]+$/.test(href)) return `mailto:${href}`;
  if (/^[\w-]+(\.[\w-]+)+([/?#].*)?$/.test(href)) return `https://${href}`;
  return safeHref(href);
}

function spansOf(
  tokens: Token[],
  href: string | null,
  outer: ReadonlySet<TextMark>,
  out: TextSpan[],
) {
  /* A mark with no partner is only a character: the last of an odd count
     is left as written. */
  const lone = new Set<number>();
  for (const [, mark] of DELIMITERS) {
    const at = tokens.flatMap((token, index) =>
      token.kind === "mark" && token.mark === mark ? [index] : [],
    );
    if (at.length % 2 === 1) lone.add(at[at.length - 1] as number);
  }

  const active = new Set(outer);
  tokens.forEach((token, index) => {
    if (token.kind === "link") {
      spansOf(
        tokenize(token.inner, false),
        linkTarget(token.href),
        active,
        out,
      );
      return;
    }
    if (token.kind === "mark" && !lone.has(index)) {
      if (active.has(token.mark)) active.delete(token.mark);
      else active.add(token.mark);
      return;
    }
    const text = token.kind === "text" ? token.value : token.raw;
    out.push({ text, marks: sortedMarks(active), href });
  });
}

function sameStyle(a: TextSpan, b: TextSpan): boolean {
  return a.href === b.href && a.marks.join() === b.marks.join();
}

/** One block's words as spans, neighbours with the same marks joined. */
export function readInline(text: string): TextSpan[] {
  const pieces: TextSpan[] = [];
  spansOf(tokenize(text, true), null, new Set(), pieces);
  const joined: TextSpan[] = [];
  for (const piece of pieces) {
    if (!piece.text) continue;
    const last = joined[joined.length - 1];
    if (last && sameStyle(last, piece)) last.text += piece.text;
    else joined.push({ ...piece });
  }
  return joined;
}

interface Draft {
  style: TextStyle;
  listItem: ListType | null;
  level: number;
  lines: string[];
}

const HEADING = /^ {0,3}(#{1,6})[ \t]+(.*)$/;
const QUOTE = /^ {0,3}>[ \t]?(.*)$/;
const ITEM = /^([ \t]*)([-*+]|\d+[.)])[ \t]+(.*)$/;

function indentOf(space: string): number {
  return space.replace(/\t/g, INDENT).length;
}

/** The editor's words as the blocks the page draws and the backend keeps. */
export function fromMarkup(text: string): TextBlock[] {
  const drafts: Draft[] = [];
  /* The block a following line carries on, until a blank line. */
  let open: Draft | null = null;

  for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
    if (!line.trim()) {
      open = null;
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      const depth = (heading[1] as string).length;
      drafts.push({
        style: `h${depth}` as TextStyle,
        listItem: null,
        level: 1,
        lines: [(heading[2] as string).trim()],
      });
      open = null;
      continue;
    }

    const quote = QUOTE.exec(line);
    if (quote) {
      const words = (quote[1] as string).trim();
      if (open?.style === "blockquote" && !open.listItem) {
        open.lines.push(words);
      } else {
        open = {
          style: "blockquote",
          listItem: null,
          level: 1,
          lines: [words],
        };
        drafts.push(open);
      }
      continue;
    }

    const item = ITEM.exec(line);
    if (item) {
      const level = Math.min(
        Math.floor(indentOf(item[1] as string) / INDENT.length) + 1,
        MAX_LEVEL,
      );
      open = {
        style: "normal",
        listItem: /^\d/.test(item[2] as string) ? "number" : "bullet",
        level,
        lines: [(item[3] as string).trim()],
      };
      drafts.push(open);
      continue;
    }

    if (open) {
      open.lines.push(line.trim());
    } else {
      open = {
        style: "normal",
        listItem: null,
        level: 1,
        lines: [line.trim()],
      };
      drafts.push(open);
    }
  }

  const blocks: TextBlock[] = [];
  for (const draft of drafts) {
    const spans = readInline(draft.lines.filter(Boolean).join("\n"));
    if (spans.every((span) => !span.text.trim())) continue;
    blocks.push({
      key: `b${blocks.length + 1}`,
      style: draft.style,
      listItem: draft.listItem,
      level: draft.level,
      spans,
    });
  }
  return blocks;
}

/* ------------------------------------------------------------------ */
/* Blocks to the wire                                                  */
/* ------------------------------------------------------------------ */

/**
 * The blocks as the backend takes them. Keys are left for the backend to
 * fill in; a link is a `markDefs` entry that its spans name.
 */
export function toWireBody(blocks: TextBlock[]): PortableTextBlock[] {
  return blocks.map((block) => {
    const links = new Map<string, string>();
    const keyFor = (href: string) => {
      let key = links.get(href);
      if (!key) {
        key = `link${links.size + 1}`;
        links.set(href, key);
      }
      return key;
    };
    const children = block.spans.map((span) => ({
      _type: "span" as const,
      text: span.text,
      marks: span.href ? [...span.marks, keyFor(span.href)] : [...span.marks],
    }));
    return {
      _type: "block" as const,
      style: block.style,
      children,
      markDefs: [...links].map(([href, key]) => ({
        _type: "link" as const,
        _key: key,
        href,
      })),
      ...(block.listItem
        ? { listItem: block.listItem, level: block.level }
        : {}),
    };
  });
}
