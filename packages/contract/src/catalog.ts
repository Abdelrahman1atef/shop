import { z } from "zod";
import { sellerSummarySchema } from "./catalogue.js";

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

/**
 * A card in the grid. `priceFrom` is the cheapest published offer, `offersCount` is how many
 * suppliers are selling it, and `inStock` says whether any of those offers has stock. The card
 * never carries a price from an order or a cached list: it is read at the moment it is asked for.
 */
export const productCardSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  nameEn: z.string().min(1),
  nameAr: z.string().min(1),
  brand: z.string().min(1),
  categoryId: z.string().min(1),
  priceFrom: z.number().int().nonnegative(),
  offersCount: z.number().int().nonnegative(),
  inStock: z.boolean(),
  imageKey: z.string().nullable(),
  addedAt: z.iso.datetime(),
  /**
   * The offer the card's price comes from: the cheapest published listing with stock, or the
   * cheapest published one when none has stock. A card that can add to the cart has to name the
   * listing it adds, and a card that cannot is the only one that leaves these null.
   */
  offerId: z.string().min(1).nullable(),
  offerSupplierId: z.string().min(1).nullable(),
  offerStock: z.number().int().nonnegative(),
  /**
   * The seller behind the lead offer, with the terms a card needs: its own delivery fee and
   * preparation time. Optional because a card may name no offer at all, and because a response
   * written before this field existed is still a valid card.
   */
  offerSupplier: sellerSummarySchema.nullable().optional(),
});
export type ProductCard = z.infer<typeof productCardSchema>;

export const productPageSchema = z.object({
  language: z.enum(["ar", "en"]),
  page: z.number().int().positive(),
  perPage: z.number().int().positive(),
  total: z.number().int().nonnegative(),
  lastPage: z.number().int().nonnegative(),
  items: z.array(productCardSchema),
});
export type ProductPage = z.infer<typeof productPageSchema>;

export const facetSchema = z.object({
  value: z.string().min(1),
  count: z.number().int().nonnegative(),
});
export type Facet = z.infer<typeof facetSchema>;

export const facetsSchema = z.object({
  categories: z.array(facetSchema),
  brands: z.array(facetSchema),
  priceMin: z.number().int().nonnegative(),
  priceMax: z.number().int().nonnegative(),
});
export type Facets = z.infer<typeof facetsSchema>;
