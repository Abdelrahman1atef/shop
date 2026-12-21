import { z } from "zod";

/**
 * One accepted shape for an uploaded photo: a data URL of a web format the browser can decode
 * everywhere. The cap is the one the domain already enforces on a stored photo.
 */
export const imageUploadSchema = z
  .string()
  .max(240_000)
  .regex(/^data:image\/(webp|jpeg|png);base64,[a-zA-Z0-9+/]+={0,2}$/);

/** One derived size of an uploaded photo, with the intrinsic edges a box needs to reserve. */
export const photoVariantSchema = z.object({
  src: imageUploadSchema,
  width: z.int().positive(),
  height: z.int().positive(),
});

/**
 * The smaller sizes of an uploaded photo, generated once when it is uploaded.
 *
 * `card` is what a product card, a list row and a cart line draw; `thumb` is the picker and any
 * square chip. The full-size photo stays in the record's own `image`, so an existing photo keeps
 * working with no migration and there is never a second copy of the largest variant.
 */
export const photoSetSchema = z.object({
  card: photoVariantSchema,
  thumb: photoVariantSchema,
  /** A tiny blurred stand-in painted while the real photo decodes. */
  lqip: z
    .string()
    .max(8_000)
    .regex(/^data:image\/webp;base64,[a-zA-Z0-9+/]+={0,2}$/)
    .optional(),
  /** The intrinsic edges of the photo itself, so a box can reserve the right space. */
  width: z.int().positive(),
  height: z.int().positive(),
});

export type PhotoVariant = z.infer<typeof photoVariantSchema>;
export type PhotoSet = z.infer<typeof photoSetSchema>;
