import { addAlbumPhoto } from "@/app/actions/albums";
import { reach } from "@/lib/reach";
import { preparePhoto } from "./photos";

export interface UploadReport {
  added: number;
  /** Which of the files went in, by their place in the list given. */
  addedAt: number[];
  /** Each photograph that did not go in, by its name, and why. */
  failed: { name: string; reason: string }[];
}

/**
 * Photographs into an album, one request each and one after another, so
 * no request is bigger than one photograph and the page can count them in.
 * One that fails does not stop the rest; the report says which and why.
 */
export async function uploadPhotos(
  albumId: string,
  files: File[],
  onProgress?: (done: number, total: number) => void,
): Promise<UploadReport> {
  const report: UploadReport = { added: 0, addedAt: [], failed: [] };
  for (const [index, file] of files.entries()) {
    onProgress?.(index, files.length);
    const prepared = await preparePhoto(file);
    if (!prepared.ok) {
      report.failed.push({ name: file.name, reason: prepared.reason });
      continue;
    }
    const form = new FormData();
    form.append("photo", prepared.file);
    const outcome = await reach(addAlbumPhoto(albumId, form));
    if (outcome.ok) {
      report.added += 1;
      report.addedAt.push(index);
    } else report.failed.push({ name: file.name, reason: outcome.message });
  }
  onProgress?.(files.length, files.length);
  return report;
}

/** "2 photographs could not be added: a.jpg (over 4 MB), b.png (…)." */
export function describeFailures(failed: UploadReport["failed"]): string {
  if (failed.length === 0) return "";
  const list = failed
    .map(({ name, reason }) => `${name} (${reason})`)
    .join(", ");
  return `${failed.length} photograph${failed.length === 1 ? "" : "s"} could not be added: ${list}.`;
}
