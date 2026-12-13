import type { ImageLoaderProps } from "next/image";

/**
 * Photographs that come from the backend are resized by the services that
 * hold them, rather than by this site's image optimizer: Cloudinary (album
 * and profile photos) and Sanity's CDN (blog covers) both make any size on
 * request, for free, and Vercel's optimizer has a monthly allowance a full
 * gallery would use up. Everything else (the site's own photographs, any
 * other host) keeps Next's optimizer, which is why this is a per-image
 * loader and not the site's: a site-wide custom loader turns
 * `/_next/image` off altogether.
 */

const CLOUDINARY = /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//;
const SANITY = /^https:\/\/cdn\.sanity\.io\/images\//;

function cloudinary({ src, width, quality }: ImageLoaderProps): string {
  /* A transformation goes straight after `/upload/`: no larger than asked,
     the best format the browser takes, and Cloudinary's own quality. */
  const step = `c_limit,w_${width},q_${quality ?? "auto"},f_auto`;
  return src.replace(/\/upload\//, `/upload/${step}/`);
}

function sanity({ src, width, quality }: ImageLoaderProps): string {
  /* Keeps what the URL already says (a crop is `rect=`), and adds the size,
     never upscaling, in the best format the browser takes. */
  const url = new URL(src);
  url.searchParams.set("w", String(width));
  url.searchParams.set("fit", "max");
  url.searchParams.set("auto", "format");
  url.searchParams.set("q", String(quality ?? 75));
  return url.toString();
}

/** The loader for a photograph's address, or undefined for Next's own. */
export function photoLoader(
  src: string,
): ((props: ImageLoaderProps) => string) | undefined {
  if (CLOUDINARY.test(src)) return cloudinary;
  if (SANITY.test(src)) return sanity;
  return undefined;
}
