import type { Product, Shop } from "@shop/shared/domain/shop";
import { arrivesTomorrow } from "@shop/shared/domain/dispatch";
import { optionsFor } from "@shop/shared/domain/options";
import { supplierById } from "@shop/shared/domain/suppliers";
import type { ShopRepository } from "@shop/shared/data/repo/shop_repository";
import type { CatalogDataSource } from "../catalog_data_source";
import type {
  CatalogFacets,
  CatalogFilters,
  CatalogQuery,
} from "../../model/responses/catalog_products";
import type { CatalogScope } from "../../model/enums/collections";

/** The price the card prints: a pack shows the pack price in every scope. */
const priceOf = (p: Product) => p.pack?.price ?? p.price;

const addedAt = (p: Product) => {
  const time = p.addedAt ? Date.parse(p.addedAt) : Number.NaN;
  return Number.isNaN(time) ? 0 : time;
};

/**
 * The size choices a listing offers, each with the option group it came from. The groups are the
 * catalogue's own vocabulary ("Glove size", "Mirror size"), never a list written here.
 */
const sizeEntries = (p: Product) =>
  optionsFor(p)
    .filter((group) => /size/i.test(group.name))
    .flatMap((group) =>
      group.values.map((value) => ({ group: group.name, value })),
    );

/** The key a size filter uses, so two groups sharing a value stay two filters. */
const sizeKey = (group: string, value: string) => `${group}=${value}`;

/** The suppliers a listing can actually be bought from right now. */
const sellersOf = (p: Product) => [
  ...new Set(
    (p.offers ?? [])
      .filter((offer) => offer.status === "Published")
      .map((offer) => offer.supplier),
  ),
];

/** One product can answer to several values of a facet, so each of them counts it. */
function countValues(products: Product[], keys: (product: Product) => string[]) {
  const counts = new Map<string, number>();
  for (const product of products) {
    for (const value of new Set(keys(product))) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
  return counts;
}

/**
 * The order every facet list is printed in: the values that have something behind them first, then
 * the dimmed ones, alphabetical inside each part. A row moves only because the answer changed, so
 * a live value never hides behind "show all" while a dimmed one takes a visible row.
 */
const byAvailability = (name: (facet: { value: string; count: number }) => string) =>
  (a: { value: string; count: number }, b: { value: string; count: number }) =>
    Number(b.count > 0) - Number(a.count > 0) || name(a).localeCompare(name(b));

function countBy(products: Product[], key: (product: Product) => string) {
  const counts = new Map<string, number>();
  for (const product of products) {
    const value = key(product);
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}

/** Reads the local demo store; the same filtering the storefront always did. */
export class CatalogLocalDataSource implements CatalogDataSource {
  constructor(private readonly shop: ShopRepository) {}

  private snapshot() {
    const result = this.shop.read();
    if (result.isErr()) throw new Error(result.error.message);
    return result.value;
  }

  list({
    scope,
    search,
    sort,
    filters,
    page = 0,
    pageSize = 24,
    now,
  }: CatalogQuery) {
    const shop = this.snapshot();
    const home = scope === "Home";
    const arrivals = scope === "New arrivals";
    let products = this.narrow(
      this.scoped(shop, scope, search),
      filters ?? {},
      shop,
      now ?? new Date().toISOString(),
    );

    // New arrivals is the newest shelf, so it sorts by the date a product was added unless the
    // shopper asks for something else.
    const order = arrivals && sort === "Featured" ? "Newest" : sort;
    if (order === "Price low to high")
      products.sort((a, b) => priceOf(a) - priceOf(b));
    else if (order === "Price high to low")
      products.sort((a, b) => priceOf(b) - priceOf(a));
    else if (order === "Newest")
      products.sort((a, b) => addedAt(b) - addedAt(a));
    else if (order === "Best selling")
      products.sort((a, b) => b.sales - a.sales);
    else if (home || scope === "Best sellers")
      products.sort((a, b) => b.sales - a.sales);

    // The home rows and New arrivals are fixed shelves, not paged lists.
    if (home || arrivals) products = products.slice(0, 8);
    const total = products.length;
    // Only the page that is asked for is returned; the total stays the whole filtered set.
    const paged =
      home || arrivals
        ? products
        : products.slice(page * pageSize, page * pageSize + pageSize);
    return { products: paged, total };
  }

  /**
   * The counts the filter panel prints beside each option. A count answers "how
   * many would this leave", so every facet is counted with its own constraint
   * lifted and every other one applied: choosing a brand does not hide the
   * brands that are still there, and the price range does not lie about how many
   * products a category holds.
   */
  facets({ scope, search, filters = {}, now }: CatalogQuery): CatalogFacets {
    const shop = this.snapshot();
    const at = now ?? new Date().toISOString();
    const scoped = this.scoped(shop, scope, search);
    /* The values a facet offers are the ones the scope holds, not the ones the current filters
       leave: a value that nothing behind it matches stays in the list, counted zero, so the panel
       says "this exists, just not here" instead of moving under the finger. The count is still
       taken with that facet's own constraint lifted, so a chosen value keeps its own number. */
    const withoutBrand = this.narrow(scoped, { ...filters, brand: undefined }, shop, at);
    const byBrand = countBy(withoutBrand, (product) => product.brand);
    const withoutCategory = this.narrow(scoped, { ...filters, category: undefined }, shop, at);
    const byCategory = countBy(withoutCategory, (product) => product.category);
    const withoutSize = this.narrow(scoped, { ...filters, size: undefined }, shop, at);
    const bySize = countValues(withoutSize, (product) =>
      sizeEntries(product).map((entry) => sizeKey(entry.group, entry.value)),
    );
    const withoutPack = this.narrow(scoped, { ...filters, packSize: undefined }, shop, at);
    const byPack = countBy(
      withoutPack.filter((product) => !!product.pack),
      (product) => String(product.pack!.size),
    );
    const withoutSeller = this.narrow(scoped, { ...filters, seller: undefined }, shop, at);
    const bySeller = countValues(withoutSeller, sellersOf);

    const valuesOf = <T>(products: Product[], key: (product: Product) => T[]) =>
      [...new Set(products.flatMap(key))];

    return {
      total: this.narrow(scoped, filters, shop, at).length,
      brands: valuesOf(scoped, (product) => [product.brand])
        .map((value) => ({ value, count: byBrand.get(value) ?? 0 }))
        .sort(byAvailability((facet) => facet.value)),
      categories: valuesOf(scoped, (product) => [product.category])
        .map((value) => ({ value, count: byCategory.get(value) ?? 0 }))
        .sort(byAvailability((facet) => facet.value)),
      // One entry per group and value, ordered by the group so the panel can print each vocabulary
      // under its own heading.
      sizes: valuesOf(scoped, (product) =>
        sizeEntries(product).map((entry) => sizeKey(entry.group, entry.value)),
      )
        .map((key) => {
          const cut = key.indexOf("=");
          return {
            value: key,
            group: key.slice(0, cut),
            label: key.slice(cut + 1),
            count: bySize.get(key) ?? 0,
          };
        })
        .sort(
          (a, b) =>
            a.group.localeCompare(b.group) ||
            Number(b.count > 0) - Number(a.count > 0) ||
            a.label.localeCompare(b.label),
        ),
      packs: valuesOf(scoped, (product) =>
        product.pack ? [String(product.pack.size)] : [],
      )
        .map((value) => ({ value, count: byPack.get(value) ?? 0 }))
        .sort(
          (a, b) =>
            Number(b.count > 0) - Number(a.count > 0) ||
            Number(a.value) - Number(b.value),
        ),
      sellers: valuesOf(scoped, sellersOf)
        .map((value) => ({
          value,
          count: bySeller.get(value) ?? 0,
          name: supplierById(shop.suppliers ?? [], value)?.name ?? value,
        }))
        .sort(
          byAvailability((facet) => (facet as { name?: string }).name ?? facet.value),
        ),
    };
  }

  /** Everything the scope and the search let through, before any filter. */
  private scoped(shop: Shop, scope: CatalogScope, search: string) {
    const category = shop.categories.find((c) => c.id === scope);
    const needle = search.trim().toLowerCase();
    return shop.products.filter(
      (p) =>
        p.status === "Published" &&
        (scope === "Wishlist"
          ? shop.saved.includes(p.id)
          : scope === "Packages"
            ? !!p.pack
            : scope === "Offers"
              ? !!p.original || !!p.pack?.original
              : scope === "Search results"
                ? [
                    p.name,
                    p.ar,
                    p.brand,
                    ...shop.categories
                      .filter((c) => c.id === p.category)
                      .flatMap((c) => [c.name, c.ar]),
                    p.id,
                  ]
                    .join(" ")
                    .toLowerCase()
                    .includes(needle)
                : category
                  ? p.category === scope
                  : true),
    );
  }

  /** The extra constraints inside the scope, applied before anything is counted. */
  private narrow(
    products: Product[],
    filters: CatalogFilters,
    shop: Shop,
    now: string,
  ) {
    const {
      category,
      brand,
      minPrice,
      maxPrice,
      inStock,
      nextDay,
      size,
      packSize,
      seller,
    } = filters;
    let narrowed = products;
    if (category) narrowed = narrowed.filter((p) => p.category === category);
    if (brand) narrowed = narrowed.filter((p) => p.brand === brand);
    if (minPrice !== undefined)
      narrowed = narrowed.filter((p) => priceOf(p) >= minPrice);
    if (maxPrice !== undefined)
      narrowed = narrowed.filter((p) => priceOf(p) <= maxPrice);
    if (inStock) narrowed = narrowed.filter((p) => p.stock > 0);
    // A size the listing offers in one of its own size groups.
    if (size)
      narrowed = narrowed.filter((p) =>
        sizeEntries(p).some((entry) => sizeKey(entry.group, entry.value) === size),
      );
    if (packSize !== undefined)
      narrowed = narrowed.filter((p) => p.pack?.size === packSize);
    if (seller)
      narrowed = narrowed.filter((p) => sellersOf(p).includes(seller));
    // A product qualifies for "arrives tomorrow" when one of its sellers can still get it on the
    // road today, which is the same promise the product page counts down to.
    if (nextDay) {
      const suppliers = shop.suppliers ?? [];
      narrowed = narrowed.filter((p) =>
        (p.offers ?? []).some(
          (offer) =>
            offer.status === "Published" &&
            offer.stock > 0 &&
            arrivesTomorrow(now, supplierById(suppliers, offer.supplier)),
        ),
      );
    }
    return narrowed;
  }

  product(id: string) {
    return this.snapshot().products.find(
      (p) => p.id === id && p.status === "Published",
    );
  }

  related(product: Product, limit: number) {
    return this.snapshot()
      .products.filter(
        (other) => other.status === "Published" && other.id !== product.id,
      )
      .sort(
        (a, b) =>
          Number(b.category === product.category) -
            Number(a.category === product.category) || b.sales - a.sales,
      )
      .slice(0, limit);
  }
}
