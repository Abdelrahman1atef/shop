import type { Offer } from "./offers";
import type { Product, Shop } from "./shop";
import type { Supplier } from "./suppliers";

/**
 * Following a seller: the shopper keeps a supplier they buy from, and the storefront can show what
 * that seller has today. This is a shopper following a seller, not a seller's own list, so it
 * carries no account and no permission: it is one array of supplier ids on the shop.
 */
export function followedSuppliers(shop: Shop): Supplier[] {
  const ids = shop.followedSuppliers ?? [];
  return (shop.suppliers ?? []).filter((supplier) => ids.includes(supplier.id));
}

export function isFollowed(shop: Shop, supplierId: string): boolean {
  return (shop.followedSuppliers ?? []).includes(supplierId);
}

export type SupplierOffer = { offer: Offer; product: Product };

/** What one seller has on sale right now: published offers with stock, cheapest first. */
export function supplierOffers(shop: Shop, supplierId: string): SupplierOffer[] {
  const rows: SupplierOffer[] = [];
  for (const product of shop.products) {
    if (product.status !== "Published") continue;
    for (const offer of product.offers ?? []) {
      if (offer.supplier !== supplierId) continue;
      if (offer.status !== "Published" || offer.stock <= 0) continue;
      rows.push({ offer, product });
    }
  }
  return rows.sort((a, b) => a.offer.price - b.offer.price);
}

/** The offers of every seller this person follows, for the home page row. */
export function followedOffers(shop: Shop, limit = 8): SupplierOffer[] {
  const rows = followedSuppliers(shop).flatMap((supplier) =>
    supplierOffers(shop, supplier.id),
  );
  return limit ? rows.slice(0, limit) : rows;
}
