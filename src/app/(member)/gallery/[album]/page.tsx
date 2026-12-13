import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlbumView } from "@/features/gallery/components/AlbumView";
import { loadAlbum } from "@/app/(member)/_lib/albums";

type Params = { params: Promise<{ album: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const found = await loadAlbum((await params).album).catch(() => null);
  if (!found) return { title: "Album" };
  return {
    title: found.title,
    description: `${found.photoCount} photographs from ${found.title}.`,
  };
}

/** One album with its photographs (`GET /albums/{slug}`). */
export default async function AlbumPage({ params }: Params) {
  const found = await loadAlbum((await params).album);
  if (!found) notFound();
  return <AlbumView album={found} />;
}
