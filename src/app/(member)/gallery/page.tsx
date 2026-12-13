import type { Metadata } from "next";
import { GalleryHome } from "@/features/gallery/components/GalleryHome";
import { loadAlbums } from "@/app/(member)/_lib/albums";

export const metadata: Metadata = {
  title: "Gallery",
  description: "Family photographs, video highlights and albums.",
};

export default async function GalleryPage() {
  return <GalleryHome albums={await loadAlbums()} />;
}
