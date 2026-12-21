import type { PhotoSet } from "../validation/image";

/** A photo field is either a bundled sheet index or an uploaded data URL. */
export type PhotoImage = string | number;

/** Whether the record carries a photo somebody uploaded, rather than a bundled sample sheet. */
export function isUploaded(image: PhotoImage | undefined): image is string {
  return typeof image === "string";
}

/**
 * The `srcset` for an uploaded photo: the two sizes generated at upload plus the full photo the
 * record already holds, smallest first so the browser's choice is predictable.
 *
 * An old record has no photo set, and then there is nothing to advertise: the single uploaded
 * data URL is what loads, which is exactly how it worked before.
 */
export function photoSrcSet(image: string, photos: PhotoSet): string {
  return [
    { src: photos.thumb.src, width: photos.thumb.width },
    { src: photos.card.src, width: photos.card.width },
    { src: image, width: photos.width },
  ]
    .sort((left, right) => left.width - right.width)
    .map((variant) => variant.src + " " + variant.width + "w")
    .join(", ");
}

/** The size hint a caller uses when it knows how wide the photo is drawn. */
export const cardSizes = "(max-width: 720px) 45vw, 240px";
export const rowSizes = "(max-width: 720px) 84px, 96px";
export const stageSizes = "(max-width: 720px) 92vw, 560px";
