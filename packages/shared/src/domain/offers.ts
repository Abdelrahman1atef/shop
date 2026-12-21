import { z } from "zod";
import { supplierId } from "./suppliers";

/**
 * An offer is one supplier's commercial listing under a master product: its own price, stock,
 * SKU and the exact configuration it sells. A product sold by three suppliers is one product
 * with three offers.
 */
const label = z.string().trim().min(1).max(100);
const price = z.int().min(1).max(99999999);
export const offerStatuses = ["Published", "Pending", "Rejected", "Hidden"] as const;

export const offerSchema = z.object({
  id: label,
  productId: label,
  supplier: supplierId,
  price,
  original: price.optional(),
  stock: z.int().min(0).max(9999),
  sku: z.string().trim().min(1).max(40),
  /** The exact configuration this offer sells, when it is narrower than the product. */
  options: z.record(label, label).optional(),
  /**
   * What the shelf holds of each option value, keyed `Group=Value`. A listing with sizes is
   * several configurations of one thing, and "two mediums and no larges" is a real shelf. An
   * offer without this field keeps the older answer — its whole stock in every configuration —
   * and `domain/availability.ts` is the one place that decides between the two.
   */
  variantStock: z.record(label, z.int().min(0).max(9999)).optional(),
  packSize: z.int().min(2).max(9999).optional(),
  status: z.enum(offerStatuses),
  version: z.int().nonnegative(),
});
export type Offer = z.infer<typeof offerSchema>;

export const offerId = (productId: string, supplier: string) =>
  `${productId}@${supplier}`;

export function offersOf<T extends { offers?: Offer[] }>(product: T): Offer[] {
  return product.offers ?? [];
}

/** The cheapest published offer in stock, which is what a product page leads with. */
export function bestOffer(offers: Offer[]): Offer | undefined {
  return offers
    .filter((offer) => offer.status === "Published" && offer.stock > 0)
    .sort((a, b) => a.price - b.price)[0];
}

export function offerById(
  products: { offers?: Offer[] }[],
  id: string,
): Offer | undefined {
  for (const product of products) {
    const offer = offersOf(product).find((candidate) => candidate.id === id);
    if (offer) return offer;
  }
  return undefined;
}
