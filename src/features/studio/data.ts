import { ROUTES } from "@/constants/routes";
import type { Album } from "@/features/gallery/data";
import type { ActivityEntry, AttentionItem } from "@/features/admin/data";
import type { BlogPost } from "@/types/post";

/**
 * What is waiting for the social media manager, worked out from the
 * content itself rather than stored anywhere: albums with no photographs,
 * which the members' gallery leaves out until they have one. Drafts are on
 * the device, so the server cannot list them; the overview's first band
 * shows them instead.
 */
export function studioAttention(albums: Album[]): AttentionItem[] {
  return albums
    .filter((album) => album.photoCount === 0)
    .map((album) => ({
      id: `album-${album.slug}`,
      label: album.title,
      reason: "Album has no photographs",
      href: `${ROUTES.STUDIO_ALBUMS}?album=${album.slug}`,
      action: "Add photographs",
    }));
}

/** How many recent posts the overview lists. */
const RECENT = 5;

/**
 * The newest posts on the blog, as who published what and when. The
 * backend keeps no trail, but every post carries its author and its date,
 * which is the trail a blog has.
 */
export function recentlyPublished(posts: BlogPost[]): ActivityEntry[] {
  return posts
    .filter((post) => post.publishedAt)
    .slice(0, RECENT)
    .map((post) => ({
      id: post.slug,
      actor: post.author?.name ?? "Somebody",
      did: "published",
      subject: post.title,
      at: post.publishedAt as string,
      href: `${ROUTES.BLOGS}/${post.slug}`,
    }));
}
