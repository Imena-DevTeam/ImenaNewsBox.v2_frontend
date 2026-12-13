"use client";

import Image, { type ImageProps } from "next/image";
import { photoLoader } from "@/lib/image-loader";

/**
 * `next/image` for photographs that may come from the backend: one on
 * Cloudinary or Sanity's CDN is resized there (`lib/image-loader.ts`), and
 * anything else as before. A client component because a loader is a
 * function, and a server component cannot hand a function to `Image`.
 */
export function Photo({ alt, ...props }: ImageProps) {
  const loader =
    typeof props.src === "string" ? photoLoader(props.src) : undefined;
  return <Image alt={alt} {...props} {...(loader ? { loader } : {})} />;
}
