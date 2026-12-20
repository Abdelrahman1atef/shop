import type { ShopRepository } from "../../../../../data/repo/shop_repository";
import type { ProductsDataSource } from "../products_data_source";
import type { ProductList, ProductScope } from "../../model/responses/products";

export class ProductsLocalDataSource implements ProductsDataSource {
  constructor(private readonly shop: ShopRepository) {}

  list({
    role,
    owner,
    status,
    query,
    listing = "all",
    supplier,
    limit,
    offset = 0,
  }: ProductScope): ProductList {
    const result = this.shop.read();
    if (result.isErr()) throw new Error(result.error.message);
    const shop = result.value;
    const products = shop.products.filter(
      (product) =>
        role === "admin" ||
        (product.owner === role &&
          // A supplier session sees the products it sells: those whose lead offer is its own.
          (!supplier ||
            (product.offers ?? []).some((offer) => offer.supplier === supplier))),
    );
    const visible = products
      .filter((product) => owner === "all" || owner === product.owner)
      .filter((product) => status === "All" || product.status === status)
      // The packages screen asks for packs, or for offers, instead of filtering a page it has.
      .filter((product) =>
        listing === "packages"
          ? !!product.pack
          : listing === "offers"
            ? !!(product.original || product.pack?.original)
            : true,
      )
      .filter((product) =>
        [
          product.name,
          product.ar,
          product.id,
          product.brand,
          ...shop.categories
            .filter((category) => category.id === product.category)
            .flatMap((category) => [category.name, category.ar]),
        ]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
      );
    // The total is the whole filtered set, so a pager can show honest page counts, and only
    // the requested page is ever built.
    return {
      products: limit ? visible.slice(offset, offset + limit) : visible,
      total: visible.length,
    };
  }
}
