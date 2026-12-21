import { z } from "zod";
import { piastres, positivePiastres } from "./money.js";
import { phoneNumber } from "./identity.js";
import { pageQuerySchema } from "./pagination.js";

export const productStatuses = [
  "DRAFT",
  "PENDING",
  "REJECTED",
  "PUBLISHED",
  "HIDDEN",
] as const;
export type ProductStatus = (typeof productStatuses)[number];

export const offerStatuses = ["PUBLISHED", "HIDDEN", "SUSPENDED"] as const;
export type OfferStatus = (typeof offerStatuses)[number];

export const optionGroupSchema = z.object({
  name: z.string().trim().min(1).max(60),
  values: z.array(z.string().trim().min(1).max(60)).min(1).max(32),
  initial: z.string().trim().min(1).max(60),
});
export type OptionGroup = z.infer<typeof optionGroupSchema>;

export const categorySchema = z.object({
  id: z.string().min(1),
  parentId: z.string().min(1).nullable(),
  name: z.string().min(1),
  ar: z.string().min(1),
  image: z.string().nullable(),
  template: z.string().min(1),
  listed: z.boolean(),
  sortOrder: z.int(),
  productCount: z.int().nonnegative().default(0),
  version: z.int(),
});
export type Category = z.infer<typeof categorySchema>;

/** The seller a buyer sees on a product page. Terms travel with it, because returns depend on them. */
export const sellerSummarySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  ar: z.string().min(1),
  initials: z.string().length(2),
  fee: piastres.nullable(),
  prepDays: z.int().min(0).max(30),
  rating: z.number().min(0).max(5),
  area: z.string().min(1),
  returnWindowDays: z.int().min(0).max(90),
  returnPolicy: z.string().min(1),
  returnPolicyAr: z.string().min(1),
  status: z.enum(["ACTIVE", "SUSPENDED"]),
});
export type SellerSummary = z.infer<typeof sellerSummarySchema>;

/** One seller's commercial row on one master product. Price and stock live here, never on the product. */
export const offerSchema = z.object({
  id: z.string().min(1),
  productId: z.string().min(1),
  supplier: sellerSummarySchema,
  price: positivePiastres,
  original: positivePiastres.nullable(),
  stock: z.int().min(0),
  packSize: z.int().min(2).max(9999).nullable(),
  status: z.enum(offerStatuses),
  version: z.int(),
});
export type Offer = z.infer<typeof offerSchema>;

/**
 * A product as a screen reads it: the catalogue facts plus the folded offer set. A product with
 * no published offer is not buyable, which is why the folded price is a range and never a
 * single number the product "has".
 */
export const productViewSchema = z.object({
  id: z.string().min(1),
  categoryId: z.string().min(1),
  name: z.string().min(1),
  ar: z.string().min(1),
  description: z.string().optional(),
  descriptionAr: z.string().optional(),
  brand: z.string().min(1),
  image: z.string().nullable(),
  images: z.array(z.string()).default([]),
  specs: z.array(z.string()).default([]),
  optionGroups: z.array(optionGroupSchema).default([]),
  offers: z.array(offerSchema).default([]),
  priceFrom: positivePiastres.nullable(),
  priceTo: positivePiastres.nullable(),
  packVariants: z.array(z.string()).default([]),
  inStock: z.boolean(),
  purchasable: z.boolean(),
  rating: z.number().min(0).max(5).nullable(),
  reviewCount: z.int().nonnegative().default(0),
  status: z.enum(productStatuses),
  version: z.int(),
});
export type ProductView = z.infer<typeof productViewSchema>;

/** The grid row: everything a card draws, and nothing that needs a second request. */
export const productCardSchema = productViewSchema.pick({
  id: true,
  categoryId: true,
  name: true,
  ar: true,
  brand: true,
  image: true,
  priceFrom: true,
  priceTo: true,
  packVariants: true,
  inStock: true,
  purchasable: true,
  rating: true,
  reviewCount: true,
});
export type ProductCard = z.infer<typeof productCardSchema>;

export const productQuerySchema = pageQuerySchema.extend({
  categoryId: z.string().min(1).optional(),
  supplierId: z.string().min(1).optional(),
  search: z.string().trim().max(120).optional(),
  inStock: z.enum(["true", "false"]).optional(),
  pack: z.string().trim().max(60).optional(),
  sort: z
    .enum(["relevance", "price_asc", "price_desc", "newest", "rating"])
    .default("relevance"),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
});
export type ProductQuery = z.infer<typeof productQuerySchema>;

export const facetSchema = z.object({
  categories: z.array(z.object({ id: z.string(), name: z.string(), ar: z.string(), count: z.int() })),
  suppliers: z.array(z.object({ id: z.string(), name: z.string(), ar: z.string(), count: z.int() })),
  packs: z.array(z.object({ label: z.string(), count: z.int() })),
  priceRange: z.object({ min: piastres, max: piastres }),
  inStock: z.int(),
});
export type Facet = z.infer<typeof facetSchema>;

export const reviewSchema = z.object({
  id: z.string().min(1),
  productId: z.string().min(1),
  supplierId: z.string().min(1),
  author: z.string().min(1),
  rating: z.int().min(1).max(5),
  text: z.string().max(1000).optional(),
  at: z.iso.datetime(),
});
export type Review = z.infer<typeof reviewSchema>;

export const homeSectionKinds = [
  "HERO",
  "FEATURED",
  "CATEGORIES",
  "OFFERS",
  "BEST_SELLERS",
  "NEW_ARRIVALS",
  "SUPPLIERS",
  "POPULAR",
] as const;
export type HomeSectionKind = (typeof homeSectionKinds)[number];

export const homeSectionSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(homeSectionKinds),
  visible: z.boolean(),
  heading: z.string().max(80).optional(),
  headingAr: z.string().max(80).optional(),
  size: z.enum(["SMALL", "MEDIUM", "LARGE"]).default("MEDIUM"),
  sortOrder: z.int(),
  products: z.array(productCardSchema).default([]),
  categories: z.array(categorySchema).default([]),
  suppliers: z.array(sellerSummarySchema).default([]),
  version: z.int(),
});
export type HomeSection = z.infer<typeof homeSectionSchema>;

export const bannerSlots = ["HERO", "OFFERS", "CONSUMABLES"] as const;
export const bannerTargetTypes = [
  "CATEGORY",
  "PACKAGES",
  "SHOP_ALL",
  "OFFERS",
  "BEST_SELLERS",
  "NEW_ARRIVALS",
] as const;

export const bannerSchema = z.object({
  id: z.string().min(1),
  slot: z.enum(bannerSlots),
  visible: z.boolean(),
  image: z.string().nullable(),
  targetType: z.enum(bannerTargetTypes),
  targetId: z.string().nullable(),
  sortOrder: z.int(),
  version: z.int(),
});
export type Banner = z.infer<typeof bannerSchema>;

export const homeViewSchema = z.object({
  banners: z.array(bannerSchema),
  sections: z.array(homeSectionSchema),
});
export type HomeView = z.infer<typeof homeViewSchema>;

export const storePageSlugs = ["ABOUT", "PRIVACY", "RETURNS", "DELIVERY"] as const;
export const storePageSchema = z.object({
  slug: z.enum(storePageSlugs),
  language: z.enum(["AR", "EN"]),
  blocks: z.array(z.object({ heading: z.string().max(120), body: z.string().max(4000) })),
  version: z.int(),
});
export type StorePage = z.infer<typeof storePageSchema>;

/** The shop's delivery tree: country → city → area, with the fee on the area. */
export const areaSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  ar: z.string().min(1),
  fee: piastres,
  active: z.boolean(),
  version: z.int(),
});
export const citySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  ar: z.string().min(1),
  active: z.boolean(),
  areas: z.array(areaSchema),
  version: z.int(),
});
export const countrySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  ar: z.string().min(1),
  active: z.boolean(),
  cities: z.array(citySchema),
  version: z.int(),
});
export const zoneTreeSchema = z.array(countrySchema);
export type ZoneTree = z.infer<typeof zoneTreeSchema>;

/** The checkout contact form is the same shape a saved address has. */
export const deliveryQuoteSchema = z.object({
  address: z.object({
    country: z.string().min(1),
    city: z.string().min(1),
    district: z.string().min(1),
    address: z.string().min(4).max(200),
    phone: phoneNumber,
  }),
});
