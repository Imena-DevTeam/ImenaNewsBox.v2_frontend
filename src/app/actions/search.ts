"use server";

import { loadAlbums } from "@/app/(member)/_lib/albums";
import { loadDirectory } from "@/app/(member)/_lib/people";
import { loadPosts } from "@/app/(member)/_lib/posts";
import type { Command } from "@/components/ui/CommandPalette";
import { contentCommands } from "@/features/search/commands";
import { getViewer } from "@/lib/viewer";

/**
 * The palette's people, stories and albums, asked for the first time it is
 * opened. Only for somebody signed in: the directory is the family's.
 */
export type SearchOutcome =
  { ok: true; commands: Command[] } | { ok: false; message: string };

export async function loadSearchCommands(): Promise<SearchOutcome> {
  const viewer = await getViewer().catch(() => null);
  if (!viewer) return { ok: false, message: "Log in to search the family." };

  const [people, stories, albums] = await Promise.all([
    loadDirectory(),
    loadPosts(),
    loadAlbums(),
  ]);
  return {
    ok: true,
    commands: contentCommands(viewer.role, people, stories ?? [], albums ?? []),
  };
}
