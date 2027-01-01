import { useState } from "react";
import type { PhotoSet } from "../validation/image";
import { cardSizes, isUploaded, photoSrcSet } from "./photo_sources";

/**
 * A photo, drawn from the smallest file that fits the box it lands in.
 *
 * An uploaded photo carries the two smaller sizes generated at upload, so a card asks the
 * browser for a 480px WebP instead of shrinking a 1200px one, and the full photo is only
 * fetched by a screen that draws it large. Everything is lazy and async-decoded except a photo
 * that is on screen at load, which is passed `priority` and fetched eagerly.
 *
 * The bundled sample sheets stay one file each: they are sprite sheets the CSS crops with a
 * transform, so they cannot be re-cut without changing the crop.
 */
export function Photo({
  image,
  sheet = "products",
  photos,
  sizes = cardSizes,
  priority = false,
  missing = false,
}: {
  image: string | number;
  /**
   * The shop has no photo for this listing. The box is drawn empty instead of cropping the
   * sample sheet's first cell, which would be a photograph of a different product.
   */
  missing?: boolean;
  sheet?: "products" | "studio" | "macro";
  photos?: PhotoSet;
  /** How wide this photo is drawn, for the browser's srcset choice. */
  sizes?: string;
  /** Set on the photo that is on screen when the page opens, so it is not deferred. */
  priority?: boolean;
}) {
  const [loaded, setLoaded] = useState("");
  if (missing) return <span aria-hidden="true" className="photo photo-empty" />;
  const uploaded = isUploaded(image);
  const src = uploaded ? image : `${import.meta.env.BASE_URL}${sheet}.webp`;
  const ready = loaded === src;
  const srcSet = uploaded && photos ? photoSrcSet(image, photos) : undefined;
  return (
    <span
      aria-hidden="true"
      className={
        "photo" +
        (uploaded ? " uploaded" : "") +
        (ready ? "" : " photo-loading") +
        (photos?.lqip ? " has-placeholder" : "")
      }
      style={photos?.lqip ? { backgroundImage: `url("${photos.lqip}")` } : undefined}
    >
      <img
        key={src}
        src={src}
        srcSet={srcSet}
        sizes={srcSet ? sizes : undefined}
        width={uploaded && photos ? photos.width : undefined}
        height={uploaded && photos ? photos.height : undefined}
        alt=""
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        fetchPriority={priority ? "high" : "auto"}
        onLoad={() => setLoaded(src)}
        onError={() => setLoaded("")}
        style={
          typeof image === "number"
            ? {
                transform:
                  "translate(" +
                  -(image % 4) * 25 +
                  "%, " +
                  (-Math.floor(image / 4) * 100) / 3 +
                  "%)",
              }
            : undefined
        }
      />
    </span>
  );
}
