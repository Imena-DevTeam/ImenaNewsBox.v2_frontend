import type { Command } from "@/components/ui/CommandPalette";
import {
  ADMIN_TABS,
  MEMBER_NAV,
  STUDIO_TABS,
  type NavItem,
} from "@/constants/nav";
import { ROUTES } from "@/constants/routes";
import { TRINITY } from "@/features/families/data";
import { shownAlbums, type Album } from "@/features/gallery/albums";
import { mayUseStudio, type Role } from "@/lib/session";
import type { DirectoryEntry } from "@/types/member";
import type { BlogPost } from "@/types/post";

function pages(items: NavItem[], prefix = ""): Command[] {
  return items.map((item) => ({
    id: `page-${prefix}${item.label}`.toLowerCase().replace(/\W+/g, "-"),
    label: prefix ? `${prefix} · ${item.label}` : item.label,
    group: "Pages",
    href: item.href,
  }));
}

/** The pages the palette offers the person signed in: cheap, so every page
    carries them. */
export function pageCommands(role: Role | null): Command[] {
  const isAdmin = role === "admin";
  const mayWrite = role !== null && mayUseStudio(role);
  return [
    ...pages(MEMBER_NAV),
    ...(mayWrite ? pages(STUDIO_TABS, "Studio") : []),
    ...(isAdmin ? pages(ADMIN_TABS, "Admin") : []),
  ];
}

/**
 * The people, stories and albums the palette can reach. Asked for when the
 * palette is first opened (`actions/search.ts`), not with every page: the
 * directory, the blog and the gallery are walked to build it, and nobody
 * needs them until they search.
 *
 * A member is taken to the relative's own page; an administrator to the
 * person's record in the register. Albums are only those with a
 * photograph, as the gallery shows them.
 */
export function contentCommands(
  role: Role | null,
  people: DirectoryEntry[],
  stories: BlogPost[],
  albums: Album[],
): Command[] {
  const branchName = new Map(TRINITY.map((b) => [b.slug, b.name]));
  const isAdmin = role === "admin";
  return [
    ...people.map((person) => ({
      id: `person-${person.id}`,
      label: person.name,
      group: "People",
      hint: `${branchName.get(person.branch) ?? person.branch} family`,
      href: isAdmin
        ? `${ROUTES.ADMIN_MEMBERS}?find=${person.id}`
        : `${ROUTES.PEOPLE}/${person.id}`,
    })),
    ...stories.map((post) => ({
      id: `story-${post.slug}`,
      label: post.title,
      group: "Stories",
      ...(post.category ? { hint: post.category } : {}),
      href: `${ROUTES.BLOGS}/${post.slug}`,
    })),
    ...shownAlbums(albums).map((album) => ({
      id: `album-${album.slug}`,
      label: album.title,
      group: "Albums",
      ...(album.location ? { hint: album.location } : {}),
      href: `${ROUTES.GALLERY}/${album.slug}`,
    })),
  ];
}

/** Everything the palette can reach, pages and content together. */
export function searchCommands(
  role: Role | null,
  people: DirectoryEntry[],
  stories: BlogPost[],
  albums: Album[],
): Command[] {
  return [
    ...pageCommands(role),
    ...contentCommands(role, people, stories, albums),
  ];
}
