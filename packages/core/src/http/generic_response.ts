import { z } from "zod";

/** Contract from .agents/rules/api/00-contracts.md: {status, message, data}. */
export function envelopeSchema<T extends z.ZodTypeAny>(data: T) {
  return z.object({
    status: z.boolean(),
    message: z.string(),
    data,
  });
}

export const paginationSchema = z.object({
  page: z.int().min(1),
  per_page: z.int().min(1).max(100),
  last_page: z.int().min(1),
  total: z.int().nonnegative(),
});

export type Pagination = z.infer<typeof paginationSchema>;

export function pageSchema<T extends z.ZodTypeAny>(item: T) {
  return paginationSchema.extend({ items: z.array(item) });
}
