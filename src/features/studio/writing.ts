import { readingMinutes } from "@/features/blogs/portable-text";
import type { TextBlock } from "@/types/post";

export interface Reading {
  words: number;
  minutes: number;
  /** Paragraphs, headings, quotes and list items: the blocks on the page. */
  paragraphs: number;
}

/**
 * What the writer has so far: words, paragraphs, and the reading time the
 * post will carry once it is published.
 *
 * Counted from the blocks the editor's words become, not from the words as
 * typed, so the marks (`**`, `- `) are not words, and the reading time is
 * the one the story's page will print.
 */
export function reading(blocks: TextBlock[]): Reading {
  const words = blocks
    .flatMap((block) => block.spans)
    .map((span) => span.text)
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;
  if (words === 0) return { words: 0, minutes: 0, paragraphs: 0 };
  return { words, minutes: readingMinutes(blocks), paragraphs: blocks.length };
}
