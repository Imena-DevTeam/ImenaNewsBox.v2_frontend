/**
 * Getting a photograph ready for an album.
 *
 * Every upload goes through this site's server, and on Vercel a request
 * carries at most 4.5 MB, so a photograph over 4 MB is refused before it is
 * sent. A phone's photographs are often bigger than that, so one that is
 * too big is first redrawn in the browser at most 2048px a side, which is
 * the size the backend keeps anyway: nothing is lost that would have been
 * kept. HEIC can't be redrawn by most browsers, so a big one is refused
 * with the reason.
 */

export const ALBUM_PHOTO_MAX_BYTES = 4 * 1024 * 1024;
/** What the backend accepts (it checks the bytes themselves). */
export const ALBUM_PHOTO_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
];
/** The longest side the backend keeps. */
const MAX_SIDE = 2048;

export type Prepared = { ok: true; file: File } | { ok: false; reason: string };

async function redraw(file: File): Promise<Blob | null> {
  if (typeof createImageBitmap !== "function") return null;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.88),
    );
  } catch {
    return null;
  }
}

/** The photograph as it can be sent, or why it can't be. */
export async function preparePhoto(file: File): Promise<Prepared> {
  if (!ALBUM_PHOTO_TYPES.includes(file.type)) {
    return { ok: false, reason: "not a JPEG, PNG, WebP or HEIC photograph" };
  }
  if (file.size <= ALBUM_PHOTO_MAX_BYTES) return { ok: true, file };
  if (file.type === "image/heic" || file.type === "image/heif") {
    return { ok: false, reason: "over 4 MB" };
  }
  const smaller = await redraw(file);
  if (!smaller || smaller.size > ALBUM_PHOTO_MAX_BYTES) {
    return { ok: false, reason: "over 4 MB, and could not be made smaller" };
  }
  const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
  return { ok: true, file: new File([smaller], name, { type: "image/jpeg" }) };
}
