import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { StudioTabs } from "@/features/studio/components/StudioTabs";
import { AlbumsBoard } from "@/features/studio/components/AlbumsBoard";
import { loadAlbum, loadAlbums } from "@/app/(member)/_lib/albums";

export const metadata: Metadata = {
  title: "Manage Albums",
  description: "Every album in the family gallery.",
};

/**
 * Every album, the empty ones too, and the work on them. The attention
 * queue links to one album by name (`?album=`), so "Add photographs" opens
 * the album it is talking about, with its photographs, rather than the list.
 */
export default async function StudioAlbumsPage({
  searchParams,
}: {
  searchParams: Promise<{ album?: string }>;
}) {
  const { album: asked } = await searchParams;
  const [albums, opened] = await Promise.all([
    loadAlbums(),
    asked ? loadAlbum(asked).catch(() => null) : null,
  ]);

  const photographs = (albums ?? []).reduce(
    (total, album) => total + album.photoCount,
    0,
  );

  return (
    <div className="section-enter min-w-0 pb-12">
      <PageHeader title="ALBUMS" />
      <span aria-hidden className="accent-bar bg-brand mt-3" />
      <p className="text-body-sm text-muted mt-2">
        {albums === null
          ? "The gallery could not be reached. Try again in a moment."
          : `${albums.length} albums, ${photographs} photographs`}
      </p>

      <div className="mt-6">
        <StudioTabs />
      </div>

      {albums === null ? null : (
        <div className="mt-8">
          <AlbumsBoard albums={albums} opened={opened} />
        </div>
      )}
    </div>
  );
}
