import { z } from "zod";

/**
 * Query parameters for the catalog listing operation.
 *
 * Prices are in cents, like the rest of the store, and every filter is an extra
 * constraint inside `collection` or `category` rather than a replacement for it.
 */
export const catalogRequest = z.object({
  collection: z.string().trim().max(60).optional(),
  category: z.string().trim().max(60).optional(),
  q: z.string().trim().max(120).optional(),
  sort: z
    .enum(["featured", "price_asc", "price_desc", "newest", "best_selling"])
    .optional(),
  brand: z.string().trim().max(60).optional(),
  minPrice: z.int().nonnegative().optional(),
  maxPrice: z.int().nonnegative().optional(),
  inStock: z.boolean().optional(),
  page: z.int().min(1).optional(),
});

export type CatalogRequest = z.infer<typeof catalogRequest>;
