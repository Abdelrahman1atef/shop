import type { Product } from "@shop/shared/domain/shop";

export const collections = [
  "Home",
  "Shop all",
  "Best sellers",
  "New arrivals",
  "Packages",
  "Offers",
] as const;

export type Collection = (typeof collections)[number];

/** Every scope the storefront grid can show. */
export type CatalogScope =
  Collection | "Wishlist" | "Search results" | Product["category"];

export const sortOrders = [
  "Featured",
  "Price low to high",
  "Price high to low",
  "Newest",
  "Best selling",
] as const;

export type SortOrder = (typeof sortOrders)[number];

/** The order every scope opens in. A filter or sort change starts a new result set. */
export const defaultSort: SortOrder = "Featured";

export function isCollection(value: string): value is Collection {
  return (collections as readonly string[]).includes(value);
}
