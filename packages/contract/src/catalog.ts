import { z } from "zod";

/**
 * The catalogue's read shapes.
 *
 * A category is read as a two-level tree: the parents the navigation shows, each with its
 * children. The shop has no third level and the plan does not ask for one, so the schema says
 * two rather than pretending to be recursive.
 *
 * `name` is resolved for the language the request asked for; `nameEn` and `nameAr` travel too,
 * so a client that switches language without a refetch still has both.
 */
export const categoryNodeSchema = z.object({
  id: z.string().min(1),
  parentId: z.string().nullable(),
  name: z.string().min(1),
  nameEn: z.string().min(1),
  nameAr: z.string().min(1),
  imageKey: z.string().nullable(),
  listed: z.boolean(),
  version: z.number().int().nonnegative(),
  sortOrder: z.number().int(),
});
export type CategoryNode = z.infer<typeof categoryNodeSchema>;

export const categoryTreeSchema = categoryNodeSchema.extend({
  children: z.array(categoryNodeSchema),
});
export type CategoryTree = z.infer<typeof categoryTreeSchema>;

export const categoryListSchema = z.object({
  language: z.enum(["ar", "en"]),
  items: z.array(categoryTreeSchema),
});
export type CategoryList = z.infer<typeof categoryListSchema>;

/** The children of one parent, as a flat list: an unknown parent answers an empty list. */
export const categoryChildrenSchema = z.object({
  language: z.enum(["ar", "en"]),
  parentId: z.string().min(1),
  items: z.array(categoryNodeSchema),
});
export type CategoryChildren = z.infer<typeof categoryChildrenSchema>;
