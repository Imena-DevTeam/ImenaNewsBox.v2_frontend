import { PageHeader } from "@/components/layout/PageHeader";
import { FamilyTagline } from "@/components/layout/FamilyTagline";
import { FeaturedImageCarousel } from "./FeaturedImageCarousel";
import { FeaturedMoments } from "./FeaturedMoments";
import { FeaturedAlbums } from "./FeaturedAlbums";
import { shownAlbums, type Album } from "../albums";

/**
 * The members' gallery: the title, the photo stage, the featured moments,
 * the album grid and the line the family closes every page with. Every
 * section shares the page column, so the whole page holds one left edge.
 *
 * Only albums with a photograph show: an empty one has nothing to look at.
 * Null albums mean the backend could not be asked, and the page says so.
 */
export function GalleryHome({ albums }: { albums: Album[] | null }) {
  const shown = shownAlbums(albums ?? []);
  return (
    <div className="min-w-0">
      <PageHeader />

      {albums === null ? (
        <p className="border-member-border bg-member-tint text-body text-muted mt-12 rounded-lg border px-6 py-16 text-center md:mt-20">
          The family gallery could not be reached. Try again in a moment.
        </p>
      ) : shown.length > 0 ? (
        <div className="mt-12 md:mt-20">
          <FeaturedImageCarousel albums={shown} />
        </div>
      ) : null}

      <div className="mt-16 md:mt-24">
        <FeaturedMoments />
      </div>

      {albums === null ? null : (
        <div className="mt-16 md:mt-24">
          <FeaturedAlbums albums={shown} />
        </div>
      )}

      <FamilyTagline className="mt-16 md:mt-22" />
    </div>
  );
}
