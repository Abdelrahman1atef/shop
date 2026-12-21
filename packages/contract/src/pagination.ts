import { z } from "zod";

/** Page window every list read takes, and the page every list read answers with. */
export const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(24),
});
export type PageQuery = z.infer<typeof pageQuerySchema>;

export const pageMetaSchema = z.object({
  page: z.int().min(1),
  perPage: z.int().min(1),
  total: z.int().min(0),
  lastPage: z.int().min(1),
});
export type PageMeta = z.infer<typeof pageMetaSchema>;

export function paged<T extends z.ZodType>(item: T) {
  return z.object({ items: z.array(item), page: pageMetaSchema });
}
export type Paged<T> = { items: T[]; page: PageMeta };

export const sortDirection = z.enum(["asc", "desc"]).default("asc");

/** Bilingual copy, as every catalogue and content row stores it. */
export const bilingual = z.object({
  name: z.string().trim().min(1).max(100),
  ar: z.string().trim().min(1).max(100),
});
export type Bilingual = z.infer<typeof bilingual>;
