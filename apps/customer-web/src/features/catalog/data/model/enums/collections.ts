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

/**
 * The sorts a catalogue source honours.
 *
 * The API ranks by newest, price or name and carries no sales figure, so "Best selling" is a
 * label with nothing behind it there, and "Featured" is this shop's own editorial order - the API
 * has no such thing and answers it with newest. Offering either is a control that does not do
 * what it says, which is worse than a shorter list.
 */
export const sortOrdersFor = (source: "api" | "demo"): readonly SortOrder[] =>
  source === "demo"
    ? sortOrders
    : (["Newest", "Price low to high", "Price high to low"] as const);

/** The order a scope opens in, for the source the storefront is reading. */
export const defaultSortFor = (source: "api" | "demo"): SortOrder =>
  source === "demo" ? defaultSort : "Newest";

/** The order every scope opens in. A filter or sort change starts a new result set. */
export const defaultSort: SortOrder = "Featured";

export function isCollection(value: string): value is Collection {
  return (collections as readonly string[]).includes(value);
}
