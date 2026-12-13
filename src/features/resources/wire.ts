import type { ResourceRead } from "@/types/wire";
import type { FamilyDocument } from "./types";

/**
 * The backend's documents, as the pages show them, and where their files
 * are read from.
 *
 * The backend streams a file only to a request carrying the access token,
 * which the browser never holds (CLAUDE.md §23). So the browser asks this
 * site, `/resources/<id>/file`, and the Next server asks the backend.
 */
export function documentFromRead(read: ResourceRead): FamilyDocument {
  return {
    id: read.id,
    title: read.title,
    description: read.description ?? "",
    category: read.category,
    featured: read.featured,
    fileName: read.file_name,
    fileSize: read.file_size,
    uploadedBy: read.uploaded_by?.display_name ?? null,
    publishedAt: read.created_at,
  };
}

/** Where the browser reads a document: shown, or saved when `download`. */
export function fileHref(id: string, download = false): string {
  const path = `/resources/${encodeURIComponent(id)}/file`;
  return download ? `${path}?download=1` : path;
}

const SIZE = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

/** "2.4 MB", "830 KB". */
export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${SIZE.format(bytes / 1024 / 1024)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** Featured first, then the newest. */
export function inReadingOrder(documents: FamilyDocument[]): FamilyDocument[] {
  return documents.toSorted(
    (a, b) =>
      Number(b.featured) - Number(a.featured) ||
      b.publishedAt.localeCompare(a.publishedAt),
  );
}
