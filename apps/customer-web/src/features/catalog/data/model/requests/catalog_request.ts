import { z } from "zod";

/** Query parameters for the catalog listing operation. */
export const catalogRequest = z.object({
  collection: z.string().trim().max(60).optional(),
  category: z.string().trim().max(60).optional(),
  q: z.string().trim().max(120).optional(),
  sort: z.enum(["featured", "price_asc", "price_desc"]).optional(),
  page: z.int().min(1).optional(),
});

export type CatalogRequest = z.infer<typeof catalogRequest>;
