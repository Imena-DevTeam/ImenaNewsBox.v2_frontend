import type { ImageSource } from "@/types/media";

/**
 * The family blog, as this frontend reads it.
 *
 * The posts live in Sanity behind the backend (`GET /posts`,
 * `GET /posts/{slug}`); `features/blogs/wire.ts` builds these from its
 * answers, and `features/blogs/data.ts` from the sample posts in fixture
 * mode. Every field a post made in Sanity Studio may leave out is optional
 * here too, so a half-filled post still renders.
 */

export interface PostCover {
  src: ImageSource;
  /** Empty when the post does not describe its picture: Sanity has no alt. */
  alt: string;
  /** The picture's own size, after Sanity's crop, when known. */
  width?: number;
  height?: number;
  /** CSS `object-position`: where to keep the picture when it is cut to fit. */
  position?: string;
}

export interface PostAuthor {
  name: string;
  photo: ImageSource | null;
}

/** A post in a list: everything but its words. */
export interface BlogPost {
  slug: string;
  title: string;
  summary: string;
  /** One free-text category, as the writer typed it. */
  category: string | null;
  /** ISO. */
  publishedAt: string | null;
  cover: PostCover | null;
  author: PostAuthor | null;
  /** Known only with the body, which a list does not carry. */
  readMinutes: number | null;
  /** Sample counts, in fixture mode only. Likes and comments have no
      endpoint: a reader's own are kept on their device. */
  likes: number | null;
  comments: number | null;
}

/* ------------------------------------------------------------------ */
/* Portable Text, the block set the backend accepts                    */
/* ------------------------------------------------------------------ */

export type TextStyle =
  "normal" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "blockquote";

export type TextMark =
  "strong" | "em" | "code" | "underline" | "strike-through";

export type ListType = "bullet" | "number";

export interface TextSpan {
  text: string;
  marks: TextMark[];
  /** A link's address, already checked to be http(s) or mailto. */
  href: string | null;
}

export interface TextBlock {
  key: string;
  style: TextStyle;
  listItem: ListType | null;
  /** How deep in a list, from 1. */
  level: number;
  spans: TextSpan[];
}

/** One post, ready to read. */
export interface Article extends BlogPost {
  id: string;
  body: TextBlock[];
  /** What `body` left out of the stored post (`bodyLosses`), so writing it
      back would lose them. Absent or empty when it is the whole post. */
  bodyLosses?: string[];
  /** True for a sample post, which says so on the page. */
  sample: boolean;
}
