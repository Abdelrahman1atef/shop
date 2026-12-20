import type { Product } from "@shop/shared/domain/shop";
import type { ShopRepository } from "@shop/shared/data/repo/shop_repository";
import type { CatalogDataSource } from "../catalog_data_source";
import type { CatalogQuery } from "../../model/responses/catalog_products";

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
  }: CatalogQuery) {
    const shop = this.snapshot();
    const category = shop.categories.find((c) => c.id === scope);
    const home = scope === "Home";
    const arrivals = scope === "New arrivals";
    const needle = search.trim().toLowerCase();
    // The price the card prints: a product with a pack shows the pack price in every scope,
    // so the filter and the sorts compare what the shopper is looking at.
    const priceOf = (p: Product) => p.pack?.price ?? p.price;
    const addedAt = (p: Product) => {
      const time = p.addedAt ? Date.parse(p.addedAt) : Number.NaN;
      return Number.isNaN(time) ? 0 : time;
    };

    let products = shop.products.filter(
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

    // Filters are extra constraints inside the scope, applied before the total is counted so
    // the count and the pager describe what the shopper is actually looking at.
    const {
      category: categoryFilter,
      brand,
      minPrice,
      maxPrice,
      inStock,
    } = filters ?? {};
    if (categoryFilter)
      products = products.filter((p) => p.category === categoryFilter);
    if (brand) products = products.filter((p) => p.brand === brand);
    if (minPrice !== undefined)
      products = products.filter((p) => priceOf(p) >= minPrice);
    if (maxPrice !== undefined)
      products = products.filter((p) => priceOf(p) <= maxPrice);
    if (inStock) products = products.filter((p) => p.stock > 0);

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
