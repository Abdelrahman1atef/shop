import type { Product, Shop } from "./shop";

/**
 * What this person looked at. The home page builds its rows from what they actually did, so the
 * page a returning visitor sees is theirs; a first-time visitor has nothing here and gets the
 * best sellers instead.
 */
export const RECENT_LIMIT = 12;

export function recentlyViewed(shop: Shop, limit = 0): Product[] {
  const products = (shop.recentlyViewed ?? [])
    .map((id) => shop.products.find((product) => product.id === id))
    .filter((product): product is Product => !!product && product.status === "Published");
  return limit ? products.slice(0, limit) : products;
}

/** The list after a visit: newest first, one entry per product, capped. */
export function afterVisit(ids: string[], id: string): string[] {
  return [id, ...ids.filter((candidate) => candidate !== id)].slice(0, RECENT_LIMIT);
}
