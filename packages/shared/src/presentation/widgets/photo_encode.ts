import type { PhotoSet } from "@shop/core/validation/image";

/**
 * The upload pipeline: one decode, then every size the UI actually draws, encoded once at upload
 * instead of at render.
 *
 * A photo that arrives from a phone is several megabytes and carries EXIF metadata; what the
 * store keeps is a WebP no larger than the box it is drawn in. The full size is capped at 1200px
 * on its long edge, which covers the product page's stage at 2x on a phone; the card and the
 * thumbnail are generated from the same decode, so the browser never has to shrink a full-size
 * photo to draw a 240px card.
 *
 * The budgets are characters of the data URL, because that is what the stored snapshot counts
 * and what the domain's schema caps.
 */
export const photoLadder = [
  { name: "full", edge: 1200, maxChars: 145_000 },
  { name: "card", edge: 480, maxChars: 46_000 },
  { name: "thumb", edge: 160, maxChars: 16_000 },
] as const;

/** Highest quality first; the first one that fits the budget wins. */
export const photoQualities = [0.82, 0.76, 0.7, 0.62] as const;

/** The placeholder is a 24px WebP painted behind the photo while it decodes. */
export const lqip = { edge: 24, quality: 0.35, maxChars: 8_000 } as const;

export const photoTypes = ["image/jpeg", "image/png", "image/webp"] as const;
export const photoMaxBytes = 5 * 1024 * 1024;

/** One edge, both sides kept in proportion, never smaller than 1px. */
export function fitEdge(width: number, height: number, edge: number) {
  const ratio = Math.min(1, edge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

/** The bytes behind a data URL: four characters carry three bytes, minus the header. */
export function dataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(",");
  if (comma === -1) return 0;
  const body = dataUrl.length - comma - 1;
  const padding = dataUrl.endsWith("==") ? 2 : dataUrl.endsWith("=") ? 1 : 0;
  return Math.floor((body * 3) / 4) - padding;
}

/** Whether a picked file is one this pipeline can decode and re-encode. */
export function isPhotoFile(file: { type: string; size: number }): boolean {
  return (photoTypes as readonly string[]).includes(file.type) && file.size > 0 && file.size <= photoMaxBytes;
}

type Decoded = { width: number; height: number; draw: (canvas: HTMLCanvasElement, width: number, height: number) => void; close: () => void };

/** A bitmap where the browser has one, and an image element where it does not. */
async function decode(file: File): Promise<Decoded> {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    return {
      width: bitmap.width,
      height: bitmap.height,
      draw: (canvas, width, height) => {
        const context = canvas.getContext("2d");
        if (!context) throw new Error("This browser cannot resize images.");
        context.drawImage(bitmap, 0, 0, width, height);
      },
      close: () => bitmap.close(),
    };
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return {
      width: image.naturalWidth,
      height: image.naturalHeight,
      draw: (canvas, width, height) => {
        const context = canvas.getContext("2d");
        if (!context) throw new Error("This browser cannot resize images.");
        context.drawImage(image, 0, 0, width, height);
      },
      close: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

/** Encodes one size, stepping the quality down until the data URL fits its budget. */
function encodeAt(source: Decoded, edge: number, maxChars: number): { src: string; width: number; height: number } {
  const canvas = document.createElement("canvas");
  let fitted = fitEdge(source.width, source.height, edge);
  for (let shrink = 0; shrink < 3; shrink += 1) {
    canvas.width = fitted.width;
    canvas.height = fitted.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser cannot resize images.");
    // Setting the canvas size above already cleared it, so the draw starts from nothing.
    source.draw(canvas, fitted.width, fitted.height);
    for (const quality of photoQualities) {
      const src = canvas.toDataURL("image/webp", quality);
      if (src.startsWith("data:image/webp") && src.length <= maxChars)
        return { src, width: fitted.width, height: fitted.height };
    }
    // Still over budget at the lowest quality: a smaller box is the only honest next step.
    fitted = fitEdge(source.width, source.height, Math.round(Math.max(fitted.width, fitted.height) * 0.85));
  }
  throw new Error("Image too large");
}

export type EncodedPhoto = {
  /** The full size, which the record stores in its own `image` field. */
  image: string;
  /** The two smaller sizes and the placeholder, generated from the same decode. */
  photos: PhotoSet;
};

/**
 * Decodes once and returns every size the store keeps. The full size is capped, the card and
 * the thumbnail are derived from the same bitmap, and the metadata a phone wrote never reaches
 * the stored copy because it is re-encoded rather than copied.
 */
export async function encodePhoto(file: File): Promise<EncodedPhoto> {
  if (!isPhotoFile(file)) throw new Error("Invalid image");
  const source = await decode(file);
  try {
    if (!source.width || !source.height) throw new Error("Invalid image");
    const full = encodeAt(source, photoLadder[0].edge, photoLadder[0].maxChars);
    const card = encodeAt(source, photoLadder[1].edge, photoLadder[1].maxChars);
    const thumb = encodeAt(source, photoLadder[2].edge, photoLadder[2].maxChars);
    const placeholder = encodeAt(source, lqip.edge, lqip.maxChars);
    return {
      image: full.src,
      photos: {
        card,
        thumb,
        lqip: placeholder.src,
        width: full.width,
        height: full.height,
      },
    };
  } finally {
    source.close();
  }
}
