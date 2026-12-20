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

  list({ scope, search, sort, page = 0, pageSize = 24 }: CatalogQuery) {
    const shop = this.snapshot();
    const category = shop.categories.find((c) => c.id === scope);
    const home = scope === "Home";
    const needle = search.trim().toLowerCase();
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
    if (scope === "New arrivals") products = products.slice(0, 8);
    const priceOf = (p: Product) =>
      p.pack && (scope === "Packages" || (scope === "Offers" && !p.original))
        ? p.pack.price
        : p.price;
    if (sort === "Price low to high")
      products.sort((a, b) => priceOf(a) - priceOf(b));
    else if (sort === "Price high to low")
      products.sort((a, b) => priceOf(b) - priceOf(a));
    else if (home || scope === "Best sellers")
      products.sort((a, b) => b.sales - a.sales);
    if (home) products = products.slice(0, 8);
    const total = products.length;
    // Only the page that is asked for is returned; the total stays the whole filtered set.
    const paged = home || scope === "New arrivals"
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
