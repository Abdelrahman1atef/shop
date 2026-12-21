import type { Size } from "./pipeline";
import { srcSet } from "./pipeline";

/**
 * The attributes that decide whether an image costs a reader layout shift and
 * a wasted megabyte:
 *  - width and height are always present, so the box is reserved before the
 *    bytes arrive (no CLS);
 *  - below the fold is `loading="lazy"` and `fetchpriority="low"`, above it is
 *    `eager` with a high priority;
 *  - `decoding="async"` keeps decoding off the main thread;
 *  - a placeholder colour is shown until the real file paints.
 */
export type ImageAttributes = {
  src: string;
  srcSet?: string;
  sizes?: string;
  width: number;
  height: number;
  loading: "lazy" | "eager";
  decoding: "async" | "sync";
  fetchPriority: "high" | "low" | "auto";
  style?: { backgroundColor: string };
};

export function imageAttributes(input: {
  src: string;
  width: number;
  height: number;
  variants?: readonly { url: string; width: number }[];
  sizes?: string;
  aboveFold?: boolean;
  placeholderColor?: string;
}): ImageAttributes {
  const attributes: ImageAttributes = {
    src: input.src,
    width: Math.max(1, Math.round(input.width)),
    height: Math.max(1, Math.round(input.height)),
    loading: input.aboveFold ? "eager" : "lazy",
    decoding: "async",
    fetchPriority: input.aboveFold ? "high" : "low",
  };
  if (input.variants && input.variants.length > 0) attributes.srcSet = srcSet(input.variants);
  if (input.sizes) attributes.sizes = input.sizes;
  if (input.placeholderColor) attributes.style = { backgroundColor: input.placeholderColor };
  return attributes;
}

/** Intrinsic size from a ratio, for a card whose box is known before the file. */
export function reserveBox(width: number, ratio: number): Size {
  return { width: Math.round(width), height: Math.round(width / Math.max(0.01, ratio)) };
}

/** A 1×1 SVG in a colour: a placeholder that costs a few dozen bytes. */
export function solidPlaceholder(color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1" fill="${color}"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
