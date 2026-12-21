/**
 * The image pipeline, as arithmetic and strings: what sizes to generate, how
 * big each one is, and the attributes that stop the layout jumping.
 *
 * Uploads are downscaled and re-encoded once, at upload, and the UI then picks
 * a size it already has instead of shipping a 4 MB original into a 200 px slot.
 */
export type ImageFormat = "webp" | "avif" | "jpeg";

export type ImagePlan = {
  /** Longest edge of the largest variant; nothing larger is ever produced. */
  maxEdge: number;
  /** Widths to generate, ascending, each no larger than maxEdge. */
  widths: number[];
  format: ImageFormat;
  /** 0..1, passed to the encoder. */
  quality: number;
};

export type Size = { width: number; height: number };

export function fitWithin(size: Size, maxEdge: number): Size {
  const longest = Math.max(size.width, size.height);
  if (longest <= maxEdge) return { width: Math.round(size.width), height: Math.round(size.height) };
  const scale = maxEdge / longest;
  return { width: Math.max(1, Math.round(size.width * scale)), height: Math.max(1, Math.round(size.height * scale)) };
}

export function variantWidths(maxEdge: number, requested: readonly number[]): number[] {
  const widths = requested
    .map((width) => Math.min(Math.round(width), maxEdge))
    .filter((width) => width > 0);
  return [...new Set(widths)].sort((left, right) => left - right);
}

/**
 * A default set: a thumbnail for a list, a card, and the full width. The steps
 * are ratios of the cap so one number controls the whole set.
 */
export function createPlan(input: {
  maxEdge?: number;
  ratios?: readonly number[];
  format?: ImageFormat;
  quality?: number;
} = {}): ImagePlan {
  const maxEdge = input.maxEdge ?? 1600;
  const ratios = input.ratios ?? [0.1, 0.3, 0.6, 1];
  return {
    maxEdge,
    widths: variantWidths(maxEdge, ratios.map((ratio) => ratio * maxEdge)),
    format: input.format ?? "webp",
    quality: input.quality ?? 0.8,
  };
}

/** What the UI asks the browser for, given the sizes that were produced. */
export function srcSet(variants: readonly { url: string; width: number }[]): string {
  return variants.map((variant) => `${variant.url} ${variant.width}w`).join(", ");
}

/**
 * `sizes` tells the browser how wide the slot is at each breakpoint. Without it
 * the browser assumes 100vw and downloads the largest variant every time.
 */
export function sizes(breakpoints: readonly { maxWidth: number; viewportFraction: number; maxSlotPx?: number }[]): string {
  return breakpoints
    .map((point) => {
      const slot = point.maxSlotPx ? `, ${point.maxSlotPx}px` : "";
      return `(max-width: ${point.maxWidth}px) ${Math.round(point.viewportFraction * 100)}vw${slot}`;
    })
    .join(", ");
}

/** Total bytes of a set, for a report that has to state the before and after. */
export function totalBytes(variants: readonly { bytes: number }[]): number {
  return variants.reduce((sum, variant) => sum + variant.bytes, 0);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
