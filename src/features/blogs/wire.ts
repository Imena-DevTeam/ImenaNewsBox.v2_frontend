import type { Article, BlogPost, PostAuthor, PostCover } from "@/types/post";
import type {
  PostImage,
  PostRead,
  PostSummary,
  PostAuthor as WireAuthor,
} from "@/types/wire";
import { bodyLosses, readBody, readingMinutes } from "./portable-text";

/**
 * The backend's posts, in the shapes this frontend renders.
 *
 * A post made in Sanity Studio may leave any field out, so every field is
 * read as possibly missing and a post with no title still gets one.
 */

const UNTITLED = "Untitled story";

type Box = { top: number; bottom: number; left: number; right: number };

function fraction(value: unknown): number {
  return typeof value === "number" && value >= 0 && value < 1 ? value : 0;
}

function cropOf(crop: PostImage["crop"]): Box {
  return {
    top: fraction(crop?.top),
    bottom: fraction(crop?.bottom),
    left: fraction(crop?.left),
    right: fraction(crop?.right),
  };
}

function percent(value: number): string {
  return `${Math.round(Math.min(Math.max(value, 0), 1) * 1000) / 10}%`;
}

/**
 * The cover as Sanity's editor framed it.
 *
 * The crop is applied by Sanity's CDN (`rect=`, in pixels of the original),
 * so the picture that arrives is the one the writer chose. The hotspot, the
 * part that must stay in view, becomes the `object-position` that keeps it
 * there when the frame cuts the picture to fit.
 */
export function coverFrom(
  image: PostImage | null | undefined,
): PostCover | null {
  if (!image?.url) return null;
  const { width, height } = image;
  const crop = cropOf(image.crop);
  const keepX = 1 - crop.left - crop.right;
  const keepY = 1 - crop.top - crop.bottom;

  let src = image.url;
  let size: { width?: number; height?: number } = {
    width: width ?? undefined,
    height: height ?? undefined,
  };
  const cropped = crop.top || crop.bottom || crop.left || crop.right;
  if (width && height && cropped && keepX > 0 && keepY > 0) {
    const rect = {
      x: Math.round(crop.left * width),
      y: Math.round(crop.top * height),
      w: Math.round(keepX * width),
      h: Math.round(keepY * height),
    };
    const url = new URL(image.url);
    url.searchParams.set("rect", `${rect.x},${rect.y},${rect.w},${rect.h}`);
    src = url.toString();
    size = { width: rect.w, height: rect.h };
  }

  const hotspot = image.hotspot;
  const position =
    typeof hotspot?.x === "number" && typeof hotspot?.y === "number"
      ? `${percent(keepX > 0 ? (hotspot.x - crop.left) / keepX : 0.5)} ${percent(
          keepY > 0 ? (hotspot.y - crop.top) / keepY : 0.5,
        )}`
      : undefined;

  return { src, alt: "", ...size, ...(position ? { position } : {}) };
}

function authorFrom(author: WireAuthor | null | undefined): PostAuthor | null {
  const name = author?.name?.trim();
  return name ? { name, photo: author?.image_url || null } : null;
}

/** A post in the list. Null for one with no slug: it cannot be opened. */
export function postFromSummary(post: PostSummary): BlogPost | null {
  if (!post.slug) return null;
  return {
    slug: post.slug,
    title: post.title?.trim() || UNTITLED,
    summary: post.summary?.trim() ?? "",
    category: post.category?.trim() || null,
    publishedAt: post.published_at ?? null,
    cover: coverFrom(post.image),
    author: authorFrom(post.author),
    readMinutes: null,
    likes: post.like_count ?? 0,
    comments: post.comment_count ?? 0,
    likedByMe: post.liked_by_me ?? false,
  };
}

/** One post with its words. */
export function articleFromRead(post: PostRead, slug: string): Article {
  const body = readBody(post.body);
  return {
    ...postFromSummary({ ...post, slug: post.slug || slug })!,
    id: post.id,
    body,
    bodyLosses: bodyLosses(post.body),
    readMinutes: body.length ? readingMinutes(body) : null,
    sample: false,
  };
}
